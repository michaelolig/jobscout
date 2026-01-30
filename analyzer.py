import os
from anthropic import Anthropic
from typing import Dict, Any, Optional
import json
import re
from models import JobAnalysis, MatchAnalysis


class JobDescriptionAnalyzer:
    """Analyzes job descriptions using Claude API."""

    def __init__(self, api_key: Optional[str] = None):
        """Initialize the analyzer with API key."""
        self.api_key = api_key or os.getenv("ANTHROPIC_API_KEY")
        if not self.api_key:
            raise ValueError("ANTHROPIC_API_KEY not found in environment variables")
        self.client = Anthropic(api_key=self.api_key)

    async def analyze_job_description(self, description: str) -> JobAnalysis:
        """
        Analyze a job description and extract key information.

        Args:
            description: The job description text to analyze

        Returns:
            JobAnalysis object with extracted information
        """
        prompt = f"""Analyze the following job description and extract key information.
Please provide your response in JSON format with the following structure:

{{
    "required_skills": ["skill1", "skill2", ...],
    "nice_to_have_skills": ["skill1", "skill2", ...],
    "key_responsibilities": ["responsibility1", "responsibility2", ...],
    "red_flags": ["flag1", "flag2", ...],
    "summary": "A brief 2-3 sentence summary of the role"
}}

Guidelines:
- Required skills: Skills explicitly marked as required, must-have, or essential
- Nice-to-have skills: Skills mentioned as preferred, bonus, or nice-to-have
- Key responsibilities: Main duties and responsibilities of the role
- Red flags: Any concerning aspects like unrealistic expectations, toxic language, vague requirements, or excessive responsibilities
- Summary: A concise overview of what the role entails

Job Description:
{description}

Respond ONLY with valid JSON, no additional text."""

        try:
            message = self.client.messages.create(
                model="claude-haiku-4-5-20251001",
                max_tokens=2000,
                messages=[
                    {"role": "user", "content": prompt}
                ]
            )

            response_text = message.content[0].text.strip()

            # Try to extract JSON if there's extra text
            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
            if json_match:
                response_text = json_match.group(0)

            analysis_data = json.loads(response_text)

            return JobAnalysis(**analysis_data)

        except json.JSONDecodeError as e:
            raise ValueError(f"Failed to parse Claude API response: {e}")
        except Exception as e:
            raise RuntimeError(f"Error analyzing job description: {e}")

    async def compare_resume_to_job(
        self, resume: str, job_description: str, required_skills: list, nice_to_have_skills: list
    ) -> MatchAnalysis:
        """
        Compare a resume against a job description and provide match analysis.

        Args:
            resume: The user's resume text
            job_description: The job description text
            required_skills: List of required skills from job analysis
            nice_to_have_skills: List of nice-to-have skills from job analysis

        Returns:
            MatchAnalysis object with match score and details
        """
        prompt = f"""Compare this resume against the job requirements and provide a realistic match analysis.

CRITICAL CALIBRATION: You are scoring 15-20 points too low. Recruiters contact this candidate for roles you score at 55-65%. Adjust your scoring upward.

SCORING GUIDELINES:
- 85-100: Exceptional - meets all required + most nice-to-haves
- 70-84: Strong - meets most required, transferable skills cover gaps  
- 55-69: Good - meets core requirements, some learnable gaps
- 40-54: Moderate - relevant background, significant gaps
- Below 40: Weak - fundamental mismatch

KEY PRINCIPLE: Experience in similar roles/domains counts heavily. Someone with 10+ years enterprise software experience can learn new tools quickly.

TRANSFERABLE SKILLS (count as matches):
- Solutions Engineering = Sales Engineering = Technical Consulting = Pre-sales
- All cloud platforms (AWS/Azure/GCP) are interchangeable
- Enterprise software experience transfers across industries
- Customer-facing technical roles share 80% of skills
- Leadership/management transfers across domains

SCORING HEURISTICS:
- 10+ years relevant experience: Start at 70, adjust from there
- Enterprise software background: Applies to ANY enterprise role
- Customer-facing technical: Applies to ANY customer-facing role
- Only penalize for fundamental mismatches (IC vs leadership, technical vs non-technical)

Resume:
{resume}

Job Description:
{job_description}

Required Skills: {', '.join(required_skills)}
Nice-to-Have Skills: {', '.join(nice_to_have_skills)}

Provide your response in JSON format with the following structure:
{{
    "match_score": 75,
    "matching_skills": ["skill1", "skill2", ...],
    "missing_skills": ["skill1", "skill2", ...],
    "summary": "A brief 2-3 sentence summary of how well this resume matches the job"
}}

Guidelines:
- match_score: 0-100 score - BE GENEROUS with transferable experience
- matching_skills: Include related/transferable skills, not just exact matches
- missing_skills: Only list genuinely missing capabilities (not just unfamiliar tools)
- summary: Focus on transferable experience and realistic fit

Respond ONLY with valid JSON, no additional text."""

        try:
            message = self.client.messages.create(
                model="claude-haiku-4-5-20251001",
                max_tokens=1500,
                messages=[
                    {"role": "user", "content": prompt}
                ]
            )

            response_text = message.content[0].text.strip()

            # Try to extract JSON if there's extra text
            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
            if json_match:
                response_text = json_match.group(0)

            match_data = json.loads(response_text)

            return MatchAnalysis(**match_data)

        except json.JSONDecodeError as e:
            raise ValueError(f"Failed to parse Claude API response: {e}")
        except Exception as e:
            raise RuntimeError(f"Error comparing resume to job: {e}")


# Create a global instance
_analyzer_instance = None


def get_analyzer() -> JobDescriptionAnalyzer:
    """Get or create the analyzer instance."""
    global _analyzer_instance
    if _analyzer_instance is None:
        _analyzer_instance = JobDescriptionAnalyzer()
    return _analyzer_instance