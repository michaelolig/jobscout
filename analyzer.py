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

SCORING CALIBRATION:
When evaluating experienced professionals (7+ years in their field), recognize that:
- Domain expertise and senior experience are highly valuable and transferable
- Years in similar roles indicate proven capability and ability to learn new tools quickly
- Focus on role type fit and domain alignment, not specific tool mismatches
- Most technical skills within the same category are interchangeable (AWS vs Azure, React vs Vue, etc.)

SCORING BANDS:
- 85-100: Exceptional fit - direct experience in nearly identical role, minimal to no gaps
- 70-84: Strong fit - extensive relevant experience, any gaps are minor or learnable
- 55-69: Good fit - solid relevant background, some skill/experience gaps but qualified to apply
- 40-54: Moderate fit - some relevant experience but significant gaps in key areas
- Below 40: Weak fit - fundamentally different role type or domain

BASELINE GUIDANCE:
Experienced professionals (7+ years) with directly relevant domain experience typically score:
- Same or very similar role: 70-85% (they've done this before)
- Adjacent role in same domain: 60-75% (transferable experience applies)
- Different role but relevant domain: 50-65% (domain knowledge helps)
- Fundamentally different role or domain: 35-50% (major pivot required)

IMPORTANT: A senior professional with 10+ years in their domain who is applying to a role they've 
done before (or very similar) should score 70-80+, not 50-60. The baseline for "good match" starts 
higher for experienced candidates.

TRANSFERABLE EXPERIENCE:
Count these as strong matches (not gaps):
- Similar role titles (e.g., "Technical Consultant" matches "Solutions Architect")
- Same category technologies (cloud platforms, programming languages, databases)
- Domain expertise (enterprise software, healthcare, finance, etc.)
- Customer-facing vs internal-facing technical roles
- Senior IC vs management (both demonstrate leadership)

Resume:
{resume}

Job Description:
{job_description}

Required Skills: {', '.join(required_skills)}
Nice-to-Have Skills: {', '.join(nice_to_have_skills)}

IMPORTANT: Read the job description carefully. Look for the actual requirements and day-to-day 
responsibilities, not just buzzwords or introductory statements. Focus on what the role actually 
entails.

Provide your response in JSON format:
{{
    "match_score": 75,
    "matching_skills": ["skill1", "skill2", ...],
    "missing_skills": ["skill1", "skill2", ...],
    "summary": "A brief 2-3 sentence summary of how well this resume matches the job"
}}

Guidelines:
- match_score: Use the baseline guidance above to calibrate appropriately
- matching_skills: Include direct matches AND closely related/transferable skills
- missing_skills: Only list genuinely different capabilities, not tools in same category
- summary: Justify the score with years of experience, domain fit, and key strengths/gaps

Respond ONLY with valid JSON, no additional text."""

        try:
            message = self.client.messages.create(
                model="claude-opus-4-5-20251101",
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