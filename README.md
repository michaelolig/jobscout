# JobScout - AI-Powered Job Application Tracker

A modern job application tracker with AI-powered analysis using Claude API. Track applications, analyze job descriptions, compare positions against your resume, chat with an AI assistant about your job search, and manage your entire application pipeline efficiently.

## ✨ What's New in v1.2.0

- **🔗 URL-Based Job Adding**: Paste a job posting URL and JobScout automatically extracts the company, position, and description
- **💬 AI Chat Assistant**: Natural conversation interface for managing your job search - add jobs, check status, get career guidance
- **🧠 Resume-Aware Chat**: The assistant automatically knows your background and provides personalized recommendations
- **🎯 Smarter Match Scoring**: Upgraded to Claude Opus for more accurate match analysis that properly values experience and transferable skills

## ✨ Core Features

### AI-Powered Job Analysis
Automatically extract and analyze job requirements:
- Required and nice-to-have skills
- Key responsibilities
- Potential red flags (unrealistic expectations, toxic language, etc.)
- Concise role summary

### Smart Resume Matching
Upload your resume once and get intelligent match analysis:
- Match score (0-100) with realistic calibration for experienced professionals
- Skills you have that match (including transferable skills recognition)
- Skills you're missing
- Personalized match summary explaining the score
- Automatic detection when resume is updated (stale scores highlighted)

### Conversational Job Search Assistant
Chat naturally with an AI assistant that:
- Knows your resume and background automatically
- Helps you add jobs by URL or description
- Provides personalized career guidance
- Updates application statuses conversationally
- Suggests relevant job search strategies

### Application Tracking
Manage your entire job search pipeline:
- Multiple status categories (New, Applied, Interviewing, Offer, Rejected, Withdrawn)
- Sortable columns (Status, Company, Position, Match Score, Date Added)
- Toggle filters to show/hide job categories
- Expandable job details with full AI analysis
- Quick status updates via dropdown

### Data Management
- Export all data as JSON for backup
- Restore data from backup files
- Demo data included for trying out the app
- Clear all data with confirmation protection

### Professional Interface
- Mobile-responsive design that works on desktop, tablet, and mobile
- Clean Tailwind CSS styling
- RESTful FastAPI backend with automatic Swagger documentation

## 🚀 Quick Start

### Try the Demo

Want to see JobScout in action? Load the demo data:

1. Install and start the application (see setup below)
2. Open Settings (gear icon in top-right)
3. Under "Restore Data", upload `demo_backup.json`
4. Explore the sample jobs (including "Über for Cats" and "Definitely Not Skynet")
5. Try the chat assistant (chat icon in top-left)
6. When ready to use for real, click "Clear All Data" in Settings

### Setup Instructions

**Prerequisites:**
- Python 3.8 or higher
- Anthropic API Key ([Get one free at console.anthropic.com](https://console.anthropic.com/))

**Installation:**

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/jobscout.git
cd jobscout

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure your API key
cp .env.example .env
# Edit .env and add: ANTHROPIC_API_KEY=your_key_here

# 4. Start the application
python app.py
```

Open http://localhost:8000 in your browser.

## 📖 Usage Guide

### First Time Setup

1. Click the **Settings** icon (⚙️) in the top-right
2. Under "Resume Management", paste your resume text
3. Click "Update Resume"
4. Your resume is now stored and will be used for all match analysis

### Adding Jobs

**Method 1: Via URL (Easiest)**
1. Find a job posting online (LinkedIn, company career page, Indeed, etc.)
2. Copy the URL
3. Click **"+ Add Job"**
4. Paste the URL in the "Job URL" field
5. Click **"Add Job & Analyze with AI"**
6. JobScout automatically extracts company, position, and description

**Method 2: Via Chat**
1. Click the **chat icon** (💬) in the top-left
2. Say something like: "I found a great Solutions Engineer role at Acme Corp. Here's the URL: [paste URL]"
3. The assistant will add and analyze the job automatically

**Method 3: Manual Entry**
1. Click **"+ Add Job"**
2. Fill in company name, position title, and full job description
3. Optionally add the job URL
4. Click **"Add Job & Analyze with AI"**

After analysis completes, click **"Analyze Match with Resume"** to get your match score.

### Using the Chat Assistant

The AI assistant can help with your entire job search:

**Adding jobs:**
- "I found this job: [URL]"
- "Can you add this position? [paste job description]"

**Checking status:**
- "What jobs am I interviewing for?"
- "Show me my applications at tech companies"

**Updating applications:**
- "I just applied to the Zendesk role"
- "Update the CrowdStrike position to interviewing"

**Getting guidance:**
- "What should I search for on LinkedIn?"
- "Which of my applications are the best matches?"
- "What skills should I highlight for Solutions Engineer roles?"

The assistant automatically knows your resume and provides personalized advice.

### Managing Your Applications

- **Change Status**: Click the status badge dropdown on any job
- **Filter Jobs**: Use filter buttons in header (Rejected/Withdrawn hidden by default)
- **Sort**: Click column headers to sort (click again to reverse)
- **View Details**: Click anywhere on a job row to expand full analysis
- **Delete**: Expand a job and click the delete button (confirmation required)
- **Refresh Match**: If you update your resume, stale matches show a refresh button

### Understanding Match Scores

The AI evaluates your fit based on experience, domain expertise, and transferable skills:

- **85-100%** 🟢 Exceptional - Rare perfect alignment, apply immediately
- **70-84%** 🟢 Strong fit - Extensive relevant experience, great candidate
- **55-69%** 🟡 Good fit - Solid relevant background, worth applying
- **40-54%** 🟡 Moderate fit - Some relevant experience, significant gaps
- **Below 40%** 🔴 Weak fit - Fundamental role type or domain mismatch

**For experienced professionals (7+ years):**
The scoring baseline is calibrated higher to reflect proven capabilities:
- Same or very similar role → typically scores 70-85%
- Adjacent role in same domain → typically scores 60-75%
- Different role but relevant domain → typically scores 50-65%
- Fundamentally different role/domain → typically scores 35-50%

**Transferable skills recognition:**
- Enterprise software experience applies across industries
- Cloud platforms (AWS/Azure/GCP) are interchangeable
- Similar role titles (Solutions Engineer = Sales Engineer = Technical Consultant)
- Customer-facing technical roles share 70-80% of core competencies
- Senior experience indicates ability to learn new tools quickly

## 🏗️ Tech Stack

**Backend:**
- FastAPI (Python) with async/await throughout
- SQLite with aiosqlite for async database operations
- Anthropic Claude API with model optimization

**AI Models:**
- **Claude Haiku 4.5** - Fast job description analysis and URL extraction
- **Claude Opus 4.5** - Nuanced resume comparison with superior transferable skills reasoning
- **Claude Sonnet 4.5** - Conversational AI assistant with tool access

**Frontend:**
- HTML5, JavaScript (vanilla)
- Tailwind CSS for styling
- Responsive design (works on mobile)

## 💰 Cost Information

Optimized model selection for best quality at reasonable cost:

| Operation | Model | Cost per Request | Notes |
|-----------|-------|------------------|-------|
| Job Analysis | Haiku 4.5 | ~$0.001-0.002 | Fast structured extraction |
| URL Extraction | Haiku 4.5 | ~$0.002-0.005 | Parse HTML for job details |
| Resume Matching | Opus 4.5 | ~$0.015-0.030 | Superior reasoning about fit and transferable skills |
| Chat Assistant | Sonnet 4.5 | ~$0.003-0.010 | Natural conversation with tool access |

**Typical usage for 100 jobs:**
- Analyze 100 jobs: ~$0.10-0.20
- Match 100 jobs to resume: ~$1.50-3.00
- Chat interactions: ~$0.50-1.00
- **Total: ~$2.10-4.20**

**Why Opus for matching?** After testing, Opus provides significantly more realistic match scores that properly value experience and transferable skills. The upgrade from Sonnet (~$0.003-0.008) to Opus (~$0.015-0.030) is worth the marginal cost for accurate scoring.

## 🗂️ Project Structure

```
jobscout/
├── app.py                 # FastAPI routes, chat endpoint, URL extraction
├── database.py            # SQLite operations (async)
├── analyzer.py            # Claude API integration for job & resume analysis
├── models.py              # Pydantic validation models
├── requirements.txt       # Python dependencies
├── demo_backup.json       # Sample data for demo
├── LICENSE                # MIT License
├── .env.example          # Environment variable template
├── .gitignore            # Git ignore rules
├── templates/
│   └── index.html        # Main web interface with chat panel
└── static/
    ├── app.js            # Frontend JavaScript with chat functionality
    ├── styles.css        # Custom styles including chat UI
    └── images/
        └── logo.png      # Application logo
```

## 🔧 Configuration

### Environment Variables

Create a `.env` file with:

```bash
ANTHROPIC_API_KEY=your_key_here  # Required - get from console.anthropic.com
```

**Security:** Never commit `.env` files. Already in `.gitignore`.

### Settings Menu

Access via gear icon (⚙️) in top-right:

- **API Key Status**: Verify your key is configured
- **Resume Management**: Upload/update your resume
- **Refresh All Outdated Matches**: Update all stale match scores after resume change
- **Backup & Restore**: Export/import your data
- **Clear All Data**: Nuclear option (requires typing "I UNDERSTAND THE CONSEQUENCES")

## 📊 API Documentation

Full interactive API docs available at:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

### Key Endpoints

**Health:**
- `GET /api/health` - Check API status and configuration

**Jobs:**
- `POST /api/jobs` - Add job with AI analysis (supports URL or manual entry)
- `GET /api/jobs` - List all jobs (optional status filter)
- `GET /api/jobs/{id}` - Get specific job
- `PATCH /api/jobs/{id}/status` - Update status
- `DELETE /api/jobs/{id}` - Delete job
- `POST /api/jobs/{id}/match` - Analyze resume match

**Chat:**
- `POST /api/chat` - Chat with AI assistant (includes tool access)

**Resume:**
- `POST /api/resume` - Upload/update resume
- `GET /api/resume` - Retrieve resume

**Data Management:**
- `GET /api/backup` - Export all data as JSON
- `POST /api/restore` - Import from JSON backup
- `DELETE /api/clear` - Delete all data (requires confirmation)

## 🐛 Troubleshooting

### API Key Issues

**Problem:** "ANTHROPIC_API_KEY not found"
- Check Settings (⚙️) → API Key Status
- Verify `.env` file exists with correct key format: `ANTHROPIC_API_KEY=sk-ant-...`
- Restart the application after adding key

### No Match Scores

**Problem:** Jobs show no match score
- Did you upload your resume? (Settings → Resume Management)
- Click "Analyze Match with Resume" button on each job
- Check Settings to verify API key is working

### Stale Match Scores

**Problem:** Match scores don't reflect updated resume
- Look for "⚠️ Based on previous resume" indicator
- Click "Refresh Match" button on affected jobs
- Or use Settings → "Refresh All Outdated Matches" for bulk update

### URL Extraction Issues

**Problem:** URL-based job adding fails or extracts wrong data
- Make sure the URL is to an actual job posting, not a search results page
- Some sites may block automated extraction - try manual entry instead
- LinkedIn URLs work best when you're logged in and copying from the job page

### Chat Assistant Issues

**Problem:** Chat doesn't respond or gives errors
- Verify API key is configured (Settings → API Key Status)
- Check terminal logs for specific error messages
- Try asking simpler questions first
- Reload the page if chat seems stuck

### Demo Data Issues

**Problem:** Demo data won't load
- Use Settings → Restore Data (not the API endpoint directly)
- Make sure you're uploading `demo_backup.json` from the project root
- After loading, verify your API key is still configured in `.env`

### Database Locked Error

**Problem:** "Database is locked"
- Close any other instances of the application
- Check for orphaned Python processes: `ps aux | grep app.py`
- Last resort: Delete `jobscout.db` and restart (you'll lose data - backup first!)

## 🤝 Contributing

This is a portfolio project, but suggestions and improvements are welcome! 

Before contributing:
1. Test your changes locally
2. Ensure code follows existing patterns (async/await, type hints, Pydantic models)
3. Update documentation if needed

## 📝 License

MIT License - See [LICENSE](LICENSE) file

## 🎯 Portfolio Highlights

This project demonstrates:

✅ **Clean Architecture** - Separation of concerns, modular design  
✅ **Async Python** - Proper async/await patterns throughout  
✅ **Modern API Design** - RESTful endpoints, proper HTTP methods  
✅ **AI Integration** - Effective Claude API usage with optimized model selection  
✅ **Conversational AI** - Natural language interface with tool access  
✅ **Data Validation** - Pydantic models for type safety  
✅ **Database Design** - Efficient SQLite schema with async operations  
✅ **Frontend Development** - Responsive UI, mobile-friendly, chat interface  
✅ **Error Handling** - Comprehensive error handling with user feedback  
✅ **Security Practices** - Environment variables, confirmation dialogs  
✅ **Documentation** - Clear README, inline comments, API docs  
✅ **Production Features** - Health checks, backups, data management, URL parsing

## 🔮 Roadmap

**Planned for future versions:**

**v1.3:**
- Job board API integration
- Conversation history persistence
- Improved chat UI with tool execution indicators

**v2.0:**
- Dashboard-first interface redesign
- Temporal awareness (job ages, upcoming deadlines)
- Enhanced conversation memory
- Skills tracking and career analytics

**Potential future enhancements:**
- Model selection in settings (switch between Claude models)
- Interview question prep based on job requirements
- Application event timeline (applied date, interview dates, follow-ups)
- Skills gap dashboard with aggregate analytics
- Team features (for career coaches, outplacement firms)
- Browser extension for quick job saving from any site

## 📞 Support

Having issues? Check:
1. [Troubleshooting section](#-troubleshooting) above
2. [GitHub Issues](https://github.com/yourusername/jobscout/issues)
3. API logs in your terminal for error messages
4. Try the chat assistant - ask it "I'm having trouble with X"

## 🙏 Acknowledgments

- Built with [FastAPI](https://fastapi.tiangolo.com/)
- Powered by [Anthropic Claude](https://www.anthropic.com/)
- Styled with [Tailwind CSS](https://tailwindcss.com/)

---

**Made with ☕ by a job searcher, for job searchers.**