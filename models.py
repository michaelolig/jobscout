from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum


class JobStatus(str, Enum):
    """Job application status options."""
    NEW = "New"
    APPLIED = "Applied"
    INTERVIEWING = "Interviewing"
    OFFER = "Offer"
    REJECTED = "Rejected"
    WITHDRAWN = "Withdrawn"


class JobCreate(BaseModel):
    """Schema for creating a new job application."""
    company: str = Field(..., min_length=1, max_length=200)
    position: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1)
    url: Optional[str] = None


class JobAnalysis(BaseModel):
    """Schema for job description analysis results."""
    required_skills: List[str] = Field(default_factory=list)
    nice_to_have_skills: List[str] = Field(default_factory=list)
    key_responsibilities: List[str] = Field(default_factory=list)
    red_flags: List[str] = Field(default_factory=list)
    summary: Optional[str] = None


class JobResponse(BaseModel):
    """Schema for job application response."""
    id: int
    company: str
    position: str
    description: str
    url: Optional[str] = None
    status: str
    required_skills: Optional[str] = None
    nice_to_have_skills: Optional[str] = None
    key_responsibilities: Optional[str] = None
    red_flags: Optional[str] = None
    analysis_summary: Optional[str] = None
    match_score: Optional[int] = None
    matching_skills: Optional[str] = None
    missing_skills: Optional[str] = None
    match_summary: Optional[str] = None
    created_at: str
    updated_at: str


class StatusUpdate(BaseModel):
    """Schema for updating job application status."""
    status: JobStatus


class AnalysisRequest(BaseModel):
    """Schema for requesting job description analysis."""
    description: str = Field(..., min_length=1)


class ResumeCreate(BaseModel):
    """Schema for creating/updating resume."""
    content: str = Field(..., min_length=1)


class ResumeResponse(BaseModel):
    """Schema for resume response."""
    content: str
    updated_at: Optional[str] = None


class MatchAnalysis(BaseModel):
    """Schema for resume-job match analysis."""
    match_score: int = Field(..., ge=0, le=100)
    matching_skills: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    summary: str
