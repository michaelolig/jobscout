from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from contextlib import asynccontextmanager
from dotenv import load_dotenv
import json
import os
from typing import List

# Load environment variables
load_dotenv()

from models import JobCreate, JobResponse, StatusUpdate, JobAnalysis, ResumeCreate, ResumeResponse, MatchAnalysis
from database import (
    init_db,
    create_job,
    get_all_jobs,
    get_job,
    update_job_status,
    delete_job,
    get_jobs_by_status,
    save_resume,
    get_resume,
    get_resume_updated_at,
    update_job_match,
    export_all_data,
    import_data,
    clear_all_data,
)
from analyzer import get_analyzer


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database on startup."""
    await init_db()
    yield


app = FastAPI(
    title="JobScout - Job Application Tracker",
    description="Track job applications with AI-powered job description analysis",
    version="1.0.0",
    lifespan=lifespan,
)

# Mount static files and templates
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")


@app.get("/", response_class=HTMLResponse)
async def read_root(request: Request):
    """Serve the main application page."""
    return templates.TemplateResponse("index.html", {"request": request})


@app.get("/api/health")
async def health_check():
    """
    Check the health status of the application and API key configuration.

    Returns information about whether the ANTHROPIC_API_KEY is configured.
    """
    anthropic_api_key = os.getenv("ANTHROPIC_API_KEY")

    return {
        "status": "healthy",
        "anthropic_api_configured": bool(anthropic_api_key and anthropic_api_key.strip())
    }


@app.post("/api/jobs", response_model=dict)
async def add_job(job: JobCreate):
    """
    Add a new job application and analyze the description.

    The job description will be automatically analyzed using Claude API
    to extract required skills, nice-to-have skills, key responsibilities,
    and potential red flags.
    """
    try:
        analyzer = get_analyzer()
        analysis = await analyzer.analyze_job_description(job.description)

        job_id = await create_job(
            company=job.company,
            position=job.position,
            description=job.description,
            url=job.url,
            analysis=analysis.model_dump(),
        )

        return {
            "id": job_id,
            "message": "Job application added successfully",
            "analysis": analysis.model_dump(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error adding job: {str(e)}")


@app.get("/api/jobs", response_model=List[dict])
async def list_jobs(status: str = None):
    """
    Get all job applications, optionally filtered by status.

    Query parameters:
    - status: Filter by job status (New, Applied, Interviewing, Offer, Rejected, Withdrawn)
    """
    try:
        if status:
            jobs = await get_jobs_by_status(status)
        else:
            jobs = await get_all_jobs()

        for job in jobs:
            for field in ["required_skills", "nice_to_have_skills", "key_responsibilities", "red_flags", "matching_skills", "missing_skills"]:
                if job.get(field):
                    try:
                        job[field] = json.loads(job[field])
                    except (json.JSONDecodeError, TypeError):
                        job[field] = []

        return jobs
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving jobs: {str(e)}")


@app.get("/api/jobs/{job_id}", response_model=dict)
async def get_job_details(job_id: int):
    """Get details of a specific job application."""
    job = await get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    for field in ["required_skills", "nice_to_have_skills", "key_responsibilities", "red_flags"]:
        if job.get(field):
            try:
                job[field] = json.loads(job[field])
            except (json.JSONDecodeError, TypeError):
                job[field] = []

    return job


@app.patch("/api/jobs/{job_id}/status")
async def update_status(job_id: int, status_update: StatusUpdate):
    """Update the status of a job application."""
    job = await get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    await update_job_status(job_id, status_update.status.value)
    return {"message": "Status updated successfully", "status": status_update.status.value}


@app.delete("/api/jobs/{job_id}")
async def remove_job(job_id: int):
    """Delete a job application."""
    job = await get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    await delete_job(job_id)
    return {"message": "Job deleted successfully"}


@app.post("/api/analyze", response_model=JobAnalysis)
async def analyze_description(description: str):
    """
    Analyze a job description without saving it.

    This endpoint allows you to preview the AI analysis before adding the job.
    """
    try:
        analyzer = get_analyzer()
        analysis = await analyzer.analyze_job_description(description)
        return analysis
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error analyzing description: {str(e)}")


@app.post("/api/resume")
async def upload_resume(resume: ResumeCreate):
    """
    Save or update the user's resume.

    The resume will be stored and used to compare against job applications.
    """
    try:
        await save_resume(resume.content)
        return {"message": "Resume saved successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error saving resume: {str(e)}")


@app.get("/api/resume", response_model=dict)
async def get_user_resume():
    """Get the user's current resume."""
    try:
        content = await get_resume()
        updated_at = await get_resume_updated_at()
        if content is None:
            return {"content": None, "updated_at": None}
        return {"content": content, "updated_at": updated_at}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving resume: {str(e)}")


@app.post("/api/jobs/{job_id}/match", response_model=dict)
async def analyze_job_match(job_id: int):
    """
    Analyze how well the user's resume matches a specific job.

    This compares the stored resume against the job requirements
    and provides a match score, matching skills, and missing skills.
    """
    try:
        # Get the job
        job = await get_job(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        # Get the resume
        resume_content = await get_resume()
        if not resume_content:
            raise HTTPException(status_code=400, detail="No resume uploaded. Please upload your resume first.")

        # Parse stored skills
        required_skills = json.loads(job.get("required_skills", "[]")) if job.get("required_skills") else []
        nice_to_have_skills = json.loads(job.get("nice_to_have_skills", "[]")) if job.get("nice_to_have_skills") else []

        # Get match analysis
        analyzer = get_analyzer()
        match_analysis = await analyzer.compare_resume_to_job(
            resume=resume_content,
            job_description=job["description"],
            required_skills=required_skills,
            nice_to_have_skills=nice_to_have_skills
        )

        # Update the job with match data
        await update_job_match(
            job_id=job_id,
            match_score=match_analysis.match_score,
            matching_skills=match_analysis.matching_skills,
            missing_skills=match_analysis.missing_skills,
            match_summary=match_analysis.summary
        )

        return {
            "message": "Match analysis completed",
            "match": match_analysis.model_dump()
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error analyzing match: {str(e)}")


@app.get("/api/backup")
async def backup_data():
    """
    Export all data as JSON for backup.

    Returns jobs, resume, and metadata (version, export_date).
    NOTE: Does NOT include API key - users must configure separately after restore.
    """
    try:
        data = await export_all_data()
        return data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error creating backup: {str(e)}")


@app.post("/api/restore")
async def restore_data(backup_data: dict):
    """
    Restore data from backup JSON.

    Validates the backup structure, then replaces all existing data
    with the data from the backup file.
    """
    try:
        # Basic validation
        if not isinstance(backup_data, dict):
            raise HTTPException(status_code=400, detail="Invalid backup format")

        if "jobs" not in backup_data and "resume" not in backup_data:
            raise HTTPException(status_code=400, detail="Backup file must contain 'jobs' or 'resume' data")

        # Import the data
        await import_data(backup_data)

        return {
            "message": "Data restored successfully",
            "reminder": "Please verify your ANTHROPIC_API_KEY is configured in the .env file"
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error restoring data: {str(e)}")


@app.delete("/api/clear")
async def clear_all_data_endpoint(request: dict):
    """
    Delete ALL data from the database.

    Requires exact confirmation phrase: "Kill it with fire!"
    This operation cannot be undone.
    """
    try:
        confirmation = request.get("confirmation", "")
        required_phrase = "Kill it with fire!"

        if confirmation != required_phrase:
            raise HTTPException(
                status_code=400,
                detail="Incorrect confirmation phrase. Must be exactly: 'Kill it with fire!'"
            )

        await clear_all_data()

        return {
            "message": "All data has been permanently deleted",
            "status": "burned_with_fire"
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error clearing data: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
