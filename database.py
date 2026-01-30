import aiosqlite
from datetime import datetime
from typing import List, Optional, Dict, Any
import json

DATABASE_PATH = "jobscout.db"


async def migrate_database():
    """
    Run database migrations to ensure schema is up to date.
    Safe to run multiple times (idempotent).
    """
    async with aiosqlite.connect(DATABASE_PATH) as db:
        # Get current table schema
        cursor = await db.execute("PRAGMA table_info(jobs)")
        columns = await cursor.fetchall()
        column_names = [col[1] for col in columns]

        # Migration: Add resume_analyzed_at column if missing
        if 'resume_analyzed_at' not in column_names:
            await db.execute("ALTER TABLE jobs ADD COLUMN resume_analyzed_at TIMESTAMP")
            await db.commit()
            print("✓ Migration: Added resume_analyzed_at column to jobs table")

        # Add future migrations here as needed


async def init_db():
    """Initialize the database and create tables if they don't exist."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS jobs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company TEXT NOT NULL,
                position TEXT NOT NULL,
                description TEXT NOT NULL,
                url TEXT,
                status TEXT NOT NULL DEFAULT 'New',
                required_skills TEXT,
                nice_to_have_skills TEXT,
                key_responsibilities TEXT,
                red_flags TEXT,
                analysis_summary TEXT,
                match_score INTEGER,
                matching_skills TEXT,
                missing_skills TEXT,
                match_summary TEXT,
                resume_analyzed_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS resume (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        await db.commit()

    # Run migrations after tables are created
    await migrate_database()


async def create_job(
    company: str,
    position: str,
    description: str,
    url: Optional[str] = None,
    analysis: Optional[Dict[str, Any]] = None
) -> int:
    """Create a new job application entry."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        cursor = await db.execute(
            """
            INSERT INTO jobs (
                company, position, description, url,
                required_skills, nice_to_have_skills,
                key_responsibilities, red_flags, analysis_summary
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                company,
                position,
                description,
                url,
                json.dumps(analysis.get("required_skills", [])) if analysis else None,
                json.dumps(analysis.get("nice_to_have_skills", [])) if analysis else None,
                json.dumps(analysis.get("key_responsibilities", [])) if analysis else None,
                json.dumps(analysis.get("red_flags", [])) if analysis else None,
                analysis.get("summary") if analysis else None,
            ),
        )
        await db.commit()
        return cursor.lastrowid


async def get_all_jobs() -> List[Dict[str, Any]]:
    """Retrieve all job applications."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM jobs ORDER BY created_at DESC"
        ) as cursor:
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]


async def get_job(job_id: int) -> Optional[Dict[str, Any]]:
    """Retrieve a single job application by ID."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM jobs WHERE id = ?", (job_id,)
        ) as cursor:
            row = await cursor.fetchone()
            return dict(row) if row else None


async def update_job_status(job_id: int, status: str) -> bool:
    """Update the status of a job application."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.execute(
            """
            UPDATE jobs
            SET status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (status, job_id),
        )
        await db.commit()
        return True


async def delete_job(job_id: int) -> bool:
    """Delete a job application."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.execute("DELETE FROM jobs WHERE id = ?", (job_id,))
        await db.commit()
        return True


async def get_jobs_by_status(status: str) -> List[Dict[str, Any]]:
    """Retrieve jobs filtered by status."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM jobs WHERE status = ? ORDER BY created_at DESC",
            (status,)
        ) as cursor:
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]


async def save_resume(content: str) -> bool:
    """Save or update the user's resume."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.execute(
            """
            INSERT INTO resume (id, content, updated_at)
            VALUES (1, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(id) DO UPDATE SET
                content = excluded.content,
                updated_at = CURRENT_TIMESTAMP
            """,
            (content,)
        )
        await db.commit()
        return True


async def get_resume() -> Optional[str]:
    """Retrieve the user's resume."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        async with db.execute(
            "SELECT content FROM resume WHERE id = 1"
        ) as cursor:
            row = await cursor.fetchone()
            return row[0] if row else None


async def get_resume_updated_at() -> Optional[str]:
    """Retrieve when the resume was last updated."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        async with db.execute(
            "SELECT updated_at FROM resume WHERE id = 1"
        ) as cursor:
            row = await cursor.fetchone()
            return row[0] if row else None


async def update_job_match(
    job_id: int,
    match_score: int,
    matching_skills: List[str],
    missing_skills: List[str],
    match_summary: str
) -> bool:
    """Update job match analysis."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.execute(
            """
            UPDATE jobs
            SET match_score = ?,
                matching_skills = ?,
                missing_skills = ?,
                match_summary = ?,
                resume_analyzed_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (
                match_score,
                json.dumps(matching_skills),
                json.dumps(missing_skills),
                match_summary,
                job_id
            ),
        )
        await db.commit()
        return True


async def export_all_data() -> Dict[str, Any]:
    """Export all data for backup."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        db.row_factory = aiosqlite.Row

        # Get all jobs
        async with db.execute("SELECT * FROM jobs ORDER BY id") as cursor:
            jobs = [dict(row) for row in await cursor.fetchall()]

        # Get resume
        async with db.execute("SELECT * FROM resume WHERE id = 1") as cursor:
            resume_row = await cursor.fetchone()
            resume = dict(resume_row) if resume_row else None

        return {
            "version": "1.0",
            "export_date": datetime.now().isoformat(),
            "jobs": jobs,
            "resume": resume
        }


async def import_data(data: Dict[str, Any]) -> bool:
    """Import data from backup."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        # Clear existing data
        await db.execute("DELETE FROM jobs")
        await db.execute("DELETE FROM resume")

        # Import jobs
        if data.get("jobs"):
            for job in data["jobs"]:
                # Use INSERT with all fields from backup
                await db.execute(
                    """
                    INSERT INTO jobs (
                        id, company, position, description, url, status,
                        required_skills, nice_to_have_skills, key_responsibilities,
                        red_flags, analysis_summary, match_score, matching_skills,
                        missing_skills, match_summary, resume_analyzed_at,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        job.get("id"),
                        job.get("company"),
                        job.get("position"),
                        job.get("description"),
                        job.get("url"),
                        job.get("status", "New"),
                        job.get("required_skills"),
                        job.get("nice_to_have_skills"),
                        job.get("key_responsibilities"),
                        job.get("red_flags"),
                        job.get("analysis_summary"),
                        job.get("match_score"),
                        job.get("matching_skills"),
                        job.get("missing_skills"),
                        job.get("match_summary"),
                        job.get("resume_analyzed_at"),
                        job.get("created_at"),
                        job.get("updated_at"),
                    ),
                )

        # Import resume
        if data.get("resume"):
            resume = data["resume"]
            await db.execute(
                """
                INSERT INTO resume (id, content, created_at, updated_at)
                VALUES (?, ?, ?, ?)
                """,
                (
                    resume.get("id", 1),
                    resume.get("content"),
                    resume.get("created_at"),
                    resume.get("updated_at"),
                ),
            )

        await db.commit()
        return True


async def clear_all_data() -> bool:
    """Delete all data from database."""
    async with aiosqlite.connect(DATABASE_PATH) as db:
        await db.execute("DELETE FROM jobs")
        await db.execute("DELETE FROM resume")
        await db.commit()
        return True
