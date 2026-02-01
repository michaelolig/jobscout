from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from contextlib import asynccontextmanager
from dotenv import load_dotenv
import json
import os
from typing import List
from pydantic import BaseModel
from anthropic import AsyncAnthropic
import logging
import httpx
import re

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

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


# ---------------------------------------------------------------------------
# Chat API — AI assistant with tool access
# ---------------------------------------------------------------------------

class ChatRequest(BaseModel):
    message: str
    conversation_history: list = []


CHAT_SYSTEM_PROMPT = """\
You are JobScout AI, an intelligent job application tracker. You help users track jobs \
they find and analyze how well those jobs match their background.

**IMPORTANT - What JobScout Does NOT Do:**
JobScout does NOT search job boards or find new jobs. Users bring jobs to you (via URLs or \
pasted descriptions), and you help them track and analyze those jobs.

If a user asks you to search for jobs or suggest job sites, respond:
"I don't search job boards myself, but I can help you track jobs you find. Try searching on:
- LinkedIn (linkedin.com/jobs)
- Company career pages (e.g., careers.crowdstrike.com)
- Indeed, Glassdoor, or industry-specific boards

When you find interesting postings, just send me the URLs and I'll add them to your tracker \
with match analysis."

**URL-Based Job Adding (Primary Workflow):**
When users share job URLs:
1. Call add_job_application with just the URL - it will fetch and extract details automatically
2. Show brief confirmation with match score: "✓ Added [Position] at [Company] ([X]% match)"
3. Offer to add more or discuss the match if asked

If URL fetch fails or extraction is incomplete, guide user to provide missing info:
- Complete failure: "I couldn't access that page. Could you paste the job description?"
- Missing details: "I found the description but couldn't identify the company/position. Could you paste the job posting with the company name and job title?"

**Key Capabilities:**
- Add jobs via URL (auto-extracts company, title, description)
- Add jobs via pasted description
- Analyze match scores automatically when resume is available
- List and filter applications by status
- Update job statuses
- Provide career guidance on specific jobs

**Communication Style:**
- Conversational but efficient
- Assume competence - don't over-explain unless asked
- Brief confirmations for successful actions
- Detailed analysis when requested
- First-time users: Briefly explain URL workflow
- Returning users: Just process and confirm

**Examples:**
User: "Can you search for Solutions Engineer jobs for me?"
You: "I don't search job boards myself, but I can help you track jobs you find. Try LinkedIn \
or company career pages. When you find postings, just send me the URLs and I'll add them with \
match scores."

User: "https://careers.crowdstrike.com/job/12345"
You: [call add_job_application with url] "✓ Added Staff Solutions Engineer at CrowdStrike (82% match)"

User: "Tell me more about that match"
You: [provide detailed match analysis from the tool result]

Be helpful, honest about limitations, and focus on making job tracking effortless."""

CHAT_TOOLS = [
    {
        "name": "add_job_application",
        "description": (
            "Add a job to the tracker. Supports multiple input methods:\n"
            "1. URL only - fetches and extracts job details automatically\n"
            "2. URL + description - uses URL but can fall back to pasted description\n"
            "3. Manual entry - provide company, position, and description directly\n\n"
            "If a URL is provided, will fetch the page and use Claude to extract the job details. "
            "Automatically analyzes the job and calculates match score if resume is available."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "url": {
                    "type": "string", 
                    "description": "URL of the job posting (recommended - will auto-extract details)"
                },
                "description": {
                    "type": "string", 
                    "description": "Job description text (required if no URL, or as fallback if URL fails)"
                },
                "company": {
                    "type": "string", 
                    "description": "Company name (optional if URL provided)"
                },
                "position": {
                    "type": "string", 
                    "description": "Job title (optional if URL provided)"
                },
            },
            "required": [],  # All fields optional - URL or description must be present
        },
    },
    {
        "name": "analyze_job_match",
        "description": (
            "Run a resume-match analysis on an existing job application. Compares "
            "the stored resume against job requirements and returns a match score "
            "(0-100), matching skills, and skills to develop. A resume must be "
            "saved in JobScout first."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "job_id": {
                    "type": "integer",
                    "description": "The ID of the job to analyze",
                },
            },
            "required": ["job_id"],
        },
    },
    {
        "name": "list_jobs",
        "description": "List job applications tracked in JobScout. Returns all jobs or filters by status.",
        "input_schema": {
            "type": "object",
            "properties": {
                "status": {
                    "type": "string",
                    "description": (
                        "Filter by status: New, Applied, Interviewing, Offer, "
                        "Rejected, Withdrawn. Leave empty for all jobs."
                    ),
                },
            },
        },
    },
    {
        "name": "update_job_status",
        "description": "Update the status of a job application.",
        "input_schema": {
            "type": "object",
            "properties": {
                "job_id": {
                    "type": "integer",
                    "description": "The ID of the job to update",
                },
                "status": {
                    "type": "string",
                    "description": "New status",
                    "enum": [
                        "New", "Applied", "Interviewing",
                        "Offer", "Rejected", "Withdrawn",
                    ],
                },
            },
            "required": ["job_id", "status"],
        },
    },
]

# ---------------------------------------------------------------------------
# Tool Implementations (called from chat endpoint)
# ---------------------------------------------------------------------------

def _parse_json_field(value):
    """Parse a JSON string field into a list, returning [] on failure."""
    if not value:
        return []
    try:
        return json.loads(value)
    except (json.JSONDecodeError, TypeError):
        return []


async def _extract_job_from_url(url: str) -> dict:
    """
    Fetch a URL and extract job posting details using Claude.
    
    Returns dict with: company, position, description, location
    Raises exception if fetch fails or extraction fails.
    """
    logger.info(f"Fetching job from URL: {url}")
    
    try:
        # Fetch the URL
        async with httpx.AsyncClient(follow_redirects=True, timeout=15.0) as client:
            response = await client.get(url)
            response.raise_for_status()
            html_content = response.text
        
        logger.info(f"Fetched {len(html_content)} chars from {url}")
        
        # Use Claude to extract structured data from HTML
        analyzer = get_analyzer()
        
        prompt = f"""Extract job posting details from this HTML content. 

HTML (first 15000 chars):
{html_content[:15000]}

Extract and return ONLY a JSON object with these fields:
{{
    "company": "Company name",
    "position": "Job title",
    "description": "Full job description text, cleaned of HTML tags",
    "location": "Location (or 'Remote' if remote work)"
}}

IMPORTANT:
- Look carefully for the company name (often in headers, titles, or "About" sections)
- Look for the job title (often in <title>, <h1>, or near "About this role")
- Clean all HTML tags from the description
- If you truly cannot find company or position after thorough search, use "Unknown"
- For description, extract all visible job-related text even if messy

Return ONLY the JSON object, no other text."""

        response = analyzer.client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=4000,
            messages=[{"role": "user", "content": prompt}]
        )
        
        response_text = response.content[0].text.strip()
        
        # Extract JSON from response
        json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
        if json_match:
            response_text = json_match.group(0)
        
        job_data = json.loads(response_text)
        logger.info(f"Extracted job: {job_data.get('position')} at {job_data.get('company')}")
        
        return job_data
        
    except httpx.HTTPError as e:
        logger.error(f"Failed to fetch URL {url}: {e}")
        raise Exception(f"Could not fetch URL: {str(e)}")
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse Claude's extraction response: {e}")
        raise Exception("Failed to extract job details from page")
    except Exception as e:
        logger.error(f"Unexpected error extracting job from URL: {e}")
        raise


def _is_url(text: str) -> bool:
    """Check if text looks like a URL."""
    return text.startswith(('http://', 'https://')) or '.' in text and len(text.split()) == 1


async def _tool_add_job_application(company: str = "", position: str = "", description: str = "", url: str = "") -> str:
    """
    Add a new job application and analyze it.
    
    Can handle:
    1. URL only - will fetch and extract details automatically
    2. Full details - company, position, description provided
    3. Mixed - URL + some details (URL details take precedence)
    """
    logger.info(f"add_job_application called with url='{url}', company='{company}', position='{position}'")
    
    try:
        # Detect if description is actually a URL
        if not url and _is_url(description):
            logger.info("Description looks like a URL, treating it as such")
            url = description
            description = ""
        
        # If we have a URL, fetch and extract details
        if url:
            try:
                extracted = await _extract_job_from_url(url)
                
                # Use extracted data, but allow manual overrides
                company = company or extracted.get("company", "Unknown")
                position = position or extracted.get("position", "Unknown")
                description = description or extracted.get("description", "")
                
                if not description:
                    return json.dumps({
                        "error": "Could not extract job description from URL. Please paste the description manually."
                    })
                    
                logger.info(f"Successfully extracted job from URL: {position} at {company}")
                
            except Exception as e:
                logger.error(f"URL extraction failed: {e}")
                return json.dumps({
                    "error": f"Could not fetch job from URL: {str(e)}. Try pasting the job description instead.",
                    "url": url
                })
        
        # Validate we have required fields and they're not "Unknown"
        if not company or not position or not description:
            return json.dumps({
                "error": "Missing required fields. Need either a URL or company + position + description"
            })
        
        # Reject partial extractions with "Unknown" values
        if company == "Unknown" or position == "Unknown":
            return json.dumps({
                "error": "Could not identify company or position from the URL. Please paste the job description with the company name and position title."
            })
        
        # Analyze the description
        analyzer = get_analyzer()
        analysis = await analyzer.analyze_job_description(description)
        
        # Create the job
        job_id = await create_job(
            company=company,
            position=position,
            description=description,
            url=url or None,
            analysis=analysis.model_dump(),
        )
        
        # Get resume and run match analysis if available
        resume_content = await get_resume()
        match_info = {}
        if resume_content:
            try:
                required_skills = analysis.required_skills
                nice_to_have = analysis.nice_to_have_skills
                
                match = await analyzer.compare_resume_to_job(
                    resume=resume_content,
                    job_description=description,
                    required_skills=required_skills,
                    nice_to_have_skills=nice_to_have,
                )
                
                await update_job_match(
                    job_id=job_id,
                    match_score=match.match_score,
                    matching_skills=match.matching_skills,
                    missing_skills=match.missing_skills,
                    match_summary=match.summary,
                )
                
                match_info = {
                    "match_score": match.match_score,
                    "match_summary": match.summary,
                }
                
                logger.info(f"Match score for job {job_id}: {match.match_score}%")
            except Exception as e:
                logger.warning(f"Match analysis failed: {e}")
        
        result = {
            "job_id": job_id,
            "company": company,
            "position": position,
            "message": f"Added '{position}' at {company} (ID: {job_id})",
            "analysis_summary": analysis.summary,
            **match_info
        }
        
        logger.info(f"Successfully added job {job_id}: {position} at {company}")
        return json.dumps(result, indent=2)
        
    except Exception as e:
        logger.error(f"Failed to add job: {e}", exc_info=True)
        return json.dumps({"error": f"Failed to add job: {str(e)}"})


async def _tool_analyze_job_match(job_id: int) -> str:
    """Analyze how well a job matches the user's resume."""
    try:
        job = await get_job(job_id)
        if not job:
            return json.dumps({"error": f"Job with ID {job_id} not found"})
        
        resume_content = await get_resume()
        if not resume_content:
            return json.dumps({
                "error": "No resume saved. Please add your resume in Settings first."
            })
        
        required_skills = _parse_json_field(job.get("required_skills"))
        nice_to_have_skills = _parse_json_field(job.get("nice_to_have_skills"))
        
        analyzer = get_analyzer()
        match = await analyzer.compare_resume_to_job(
            resume=resume_content,
            job_description=job["description"],
            required_skills=required_skills,
            nice_to_have_skills=nice_to_have_skills,
        )
        
        await update_job_match(
            job_id=job_id,
            match_score=match.match_score,
            matching_skills=match.matching_skills,
            missing_skills=match.missing_skills,
            match_summary=match.summary,
        )
        
        result = {
            "job_id": job_id,
            "company": job["company"],
            "position": job["position"],
            "match_score": match.match_score,
            "summary": match.summary,
        }
        return json.dumps(result, indent=2)
    except Exception as e:
        return json.dumps({"error": f"Match analysis failed: {str(e)}"})


async def _tool_list_jobs(status: str = "") -> str:
    """List job applications, optionally filtered by status."""
    logger.info(f"_tool_list_jobs called with status: '{status}'")
    
    try:
        if status:
            valid = {"New", "Applied", "Interviewing", "Offer", "Rejected", "Withdrawn"}
            if status not in valid:
                return json.dumps({
                    "error": f"Invalid status '{status}'. Must be one of: {', '.join(sorted(valid))}"
                })
            jobs = await get_jobs_by_status(status)
        else:
            jobs = await get_all_jobs()
        
        logger.info(f"Retrieved {len(jobs)} jobs from database")
        
        results = []
        for job in jobs:
            results.append({
                "id": job["id"],
                "company": job["company"],
                "position": job["position"],
                "status": job["status"],
                "match_score": job.get("match_score"),
            })
        
        result_json = json.dumps(results, indent=2)
        logger.info(f"Returning {len(results)} jobs")
        return result_json
    except Exception as e:
        logger.error(f"Error in _tool_list_jobs: {e}", exc_info=True)
        return json.dumps({"error": f"Failed to list jobs: {str(e)}"})


async def _tool_update_job_status(job_id: int, status: str) -> str:
    """Update the status of a job application."""
    valid = {"New", "Applied", "Interviewing", "Offer", "Rejected", "Withdrawn"}
    if status not in valid:
        return json.dumps({
            "error": f"Invalid status '{status}'. Must be one of: {', '.join(sorted(valid))}"
        })
    
    try:
        job = await get_job(job_id)
        if not job:
            return json.dumps({"error": f"Job with ID {job_id} not found"})
        
        old_status = job["status"]
        await update_job_status(job_id, status)
        
        return json.dumps({
            "job_id": job_id,
            "company": job["company"],
            "position": job["position"],
            "old_status": old_status,
            "new_status": status,
            "message": f"Status updated: {old_status} -> {status}",
        })
    except Exception as e:
        return json.dumps({"error": f"Failed to update status: {str(e)}"})


_TOOL_EXECUTORS = {
    "add_job_application": _tool_add_job_application,
    "analyze_job_match": _tool_analyze_job_match,
    "list_jobs": _tool_list_jobs,
    "update_job_status": _tool_update_job_status,
}


async def _execute_chat_tool(tool_name: str, tool_input: dict) -> str:
    """Execute a chat tool by calling the corresponding tool function."""
    logger.info(f"Executing tool: {tool_name} with input: {tool_input}")
    
    executor = _TOOL_EXECUTORS.get(tool_name)
    if not executor:
        logger.error(f"Unknown tool: {tool_name}")
        return json.dumps({"error": f"Unknown tool: {tool_name}"})

    try:
        result = await executor(**tool_input)
        logger.info(f"Tool {tool_name} returned result (length: {len(result)})")
        
        # Tool functions return JSON strings - parse and re-serialize to ensure clean data
        try:
            parsed = json.loads(result)
            clean_result = json.dumps(parsed, ensure_ascii=False)
            logger.info(f"Parsed and cleaned result for {tool_name}")
            return clean_result
        except json.JSONDecodeError as e:
            logger.warning(f"Failed to parse JSON from {tool_name}: {e}. Returning as-is.")
            return result
    except Exception as e:
        logger.error(f"Error executing tool {tool_name}: {e}", exc_info=True)
        return json.dumps({"error": str(e)})


@app.post("/api/chat")
async def chat_with_assistant(request: ChatRequest):
    """
    Chat with the JobScout AI assistant.

    Sends the user message to Claude (Sonnet) with tool access to all
    JobScout features.  Handles multi-turn tool execution automatically.
    """
    logger.info(f"Chat request: {request.message[:100]}...")
    logger.info(f"Conversation history length: {len(request.conversation_history)}")
    
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key or not api_key.strip():
        raise HTTPException(
            status_code=500,
            detail="ANTHROPIC_API_KEY is not configured. Add it in Settings.",
        )

    client = AsyncAnthropic(api_key=api_key)
    
    # Fetch resume to provide context to the assistant
    resume_content = await get_resume()
    
    # Build system prompt with resume context if available
    system_prompt = CHAT_SYSTEM_PROMPT
    if resume_content:
        # Extract key info from resume for context (first 1000 chars to keep prompt manageable)
        resume_summary = resume_content[:1000] + ("..." if len(resume_content) > 1000 else "")
        system_prompt = f"""{CHAT_SYSTEM_PROMPT}

**User's Resume Context:**
The user has a resume stored. Here's a summary of their background:

{resume_summary}

Use this context to provide personalized career guidance, suggest relevant search strategies, 
and analyze job matches. When the user asks about job searching, consider their background 
when suggesting what to look for."""
    else:
        system_prompt = f"""{CHAT_SYSTEM_PROMPT}

**Note:** The user hasn't uploaded a resume yet. Match analysis and personalized guidance 
will be limited without resume context. Suggest they add their resume in Settings for better 
job matching."""

    # Build messages from conversation history + new user message
    messages = [
        {"role": msg["role"], "content": msg["content"]}
        for msg in request.conversation_history
    ]
    messages.append({"role": "user", "content": request.message})

    tool_calls_made = []
    max_rounds = 10  # Safety limit for tool-use loops

    try:
        for round_num in range(max_rounds):
            logger.info(f"Chat round {round_num + 1}/{max_rounds}")
            response = await client.messages.create(
                model="claude-sonnet-4-5-20250929",
                max_tokens=4096,
                system=system_prompt,
                tools=CHAT_TOOLS,
                messages=messages,
            )
            
            logger.info(f"Claude response stop_reason: {response.stop_reason}")

            if response.stop_reason == "tool_use":
                logger.info("Claude requested tool use")
                # Append assistant response (contains tool_use blocks)
                messages.append({"role": "assistant", "content": response.content})

                # Execute each requested tool and collect results
                tool_results = []
                for block in response.content:
                    if block.type == "tool_use":
                        logger.info(f"Tool request: {block.name} with id {block.id}")
                        result = await _execute_chat_tool(block.name, block.input)
                        tool_calls_made.append({
                            "tool": block.name,
                            "input": block.input,
                        })
                        tool_results.append({
                            "type": "tool_result",
                            "tool_use_id": block.id,
                            "content": result,
                        })

                messages.append({"role": "user", "content": tool_results})
                logger.info("Tool results sent back to Claude")
            else:
                # Final text response
                logger.info("Claude provided final response")
                response_text = ""
                for block in response.content:
                    if hasattr(block, "text"):
                        response_text += block.text

                logger.info(f"Returning response. Tool calls made: {len(tool_calls_made)}")
                return {
                    "response": response_text,
                    "tool_calls": tool_calls_made,
                }

        # Exceeded max rounds
        return {
            "response": (
                "I'm sorry, that request required too many steps. "
                "Could you try something simpler?"
            ),
            "tool_calls": tool_calls_made,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat error: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)