# JobScout - AI-Powered Job Application Tracker

A modern job application tracker with AI-powered analysis using Claude API. Track applications, analyze job descriptions, compare positions against your resume, and manage your job search efficiently.

![JobScout Interface](docs/screenshots/main-interface.png)

## ✨ Features

- **AI-Powered Job Analysis**: Automatically extract and analyze job requirements
  - Required and nice-to-have skills
  - Key responsibilities
  - Potential red flags (unrealistic expectations, toxic language, etc.)
  - Concise role summary
  
- **Smart Resume Matching**: Upload your resume once and get intelligent match analysis
  - Match score (0-100) with realistic calibration
  - Skills you have that match (including transferable skills)
  - Skills you're missing
  - Personalized match summary
  - Automatic detection when resume is updated (stale scores highlighted)
  
- **Application Tracking**: Manage your entire job search pipeline
  - Multiple status categories (New, Applied, Interviewing, Offer, Rejected, Withdrawn)
  - Sortable columns (Status, Company, Position, Match Score, Date Added)
  - Toggle filters to show/hide job categories
  - Expandable job details with full analysis
  
- **Data Management**:
  - Export all data as JSON for backup
  - Restore data from backup files
  - Demo data included for trying out the app
  - Clear all data with humorous confirmation protection
  
- **Mobile-Responsive**: Clean interface that works on desktop, tablet, and mobile
- **RESTful API**: Full-featured FastAPI backend with automatic Swagger documentation

## 🚀 Quick Start

### Try the Demo

Want to see what JobScout looks like with data? Load the demo:

1. Install and start the application (see setup below)
2. Open Settings (gear icon in top-right)
3. Under "Restore Data", upload `demo_backup.json`
4. Explore the sample jobs (including "Über for Cats" and "Definitely Not Skynet")
5. When ready to use for real, click "Clear All Data" in Settings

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
4. Close Settings and click **"+ Add Job"**

### Adding Jobs

1. Click **"+ Add Job"**
2. Fill in:
   - Company name
   - Position title
   - Full job description (paste from job posting)
   - Job URL (optional)
3. Click **"Add Job & Analyze with AI"**
4. After analysis completes, click **"Analyze Match with Resume"** on the job card

### Managing Your Applications

- **Change Status**: Click the status badge dropdown on any job
- **Filter Jobs**: Use filter buttons in header (Rejected/Withdrawn hidden by default)
- **Sort**: Click column headers to sort (click again to reverse)
- **View Details**: Click anywhere on a job row to expand full analysis
- **Delete**: Expand a job and click the delete button (confirmation required)
- **Refresh Match**: If you update your resume, stale matches show a refresh button

### Understanding Match Scores

The AI considers both direct matches AND transferable skills:

- **85-100%** 🟢 Exceptional - Apply immediately
- **70-84%** 🟢 Strong match - Great candidate
- **55-69%** 🟡 Good match - Worth applying
- **40-54%** 🟡 Moderate - Significant learning curve
- **Below 40%** 🔴 Weak - Major misalignment

**What "transferable skills" means:**
- Enterprise software experience applies across industries
- Cloud platforms (AWS/Azure/GCP) are interchangeable
- Solutions Engineering = Sales Engineering = Technical Consulting
- Leadership skills transfer across domains
- Similar technologies are recognized (React → Vue, Python → Ruby)

## 🏗️ Tech Stack

**Backend:**
- FastAPI (Python) with async/await
- SQLite with aiosqlite
- Anthropic Claude API (hybrid model approach)

**AI Models:**
- **Claude Haiku 4.5** - Fast job description parsing
- **Claude Sonnet 4.5** - Nuanced resume matching with transferable skills reasoning

**Frontend:**
- HTML5, JavaScript (vanilla)
- Tailwind CSS
- Responsive design (works on mobile)

## 💰 Cost Information

Using a hybrid model approach for optimal balance:

| Operation | Model | Cost per Request | Notes |
|-----------|-------|------------------|-------|
| Job Analysis | Haiku 4.5 | ~$0.001-0.002 | Fast structured extraction |
| Resume Match | Sonnet 4.5 | ~$0.003-0.008 | Better reasoning about transferable skills |

**Typical usage:** Analyzing 100 jobs with matches ≈ $0.60-1.00

The Sonnet upgrade for matching provides significantly more realistic scores (recognizes transferable experience) and is worth the marginal cost increase.

## 🗂️ Project Structure

```
jobscout/
├── app.py                 # FastAPI routes and application setup
├── database.py            # SQLite operations (async)
├── analyzer.py            # Claude API integration
├── models.py              # Pydantic validation models
├── requirements.txt       # Python dependencies
├── demo_backup.json       # Sample data for demo
├── LICENSE                # MIT License
├── .env.example          # Environment variable template
├── .gitignore            # Git ignore rules
├── templates/
│   └── index.html        # Main web interface
└── static/
    ├── app.js            # Frontend JavaScript
    ├── styles.css        # Custom styles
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
- **Backup & Restore**: Export/import your data
- **Clear All Data**: Nuclear option (requires typing "Kill it with fire!")

## 📊 API Documentation

Full interactive API docs available at:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

### Key Endpoints

**Health:**
- `GET /api/health` - Check API status and configuration

**Jobs:**
- `POST /api/jobs` - Add job with AI analysis
- `GET /api/jobs` - List all jobs (optional status filter)
- `GET /api/jobs/{id}` - Get specific job
- `PATCH /api/jobs/{id}/status` - Update status
- `DELETE /api/jobs/{id}` - Delete job
- `POST /api/jobs/{id}/match` - Analyze resume match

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
- Verify `.env` file exists with correct key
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
- Or go to Settings and use "Refresh All Outdated Matches"

### Demo Data Issues

**Problem:** Demo data won't load
- Use Settings → Restore Data (not the API endpoint directly)
- Make sure you're uploading `demo_backup.json`
- After loading, you may need to add your API key in `.env`

### Database Locked Error

**Problem:** "Database is locked"
- Close any other instances of the application
- Delete `jobscout.db` and restart (you'll lose data - backup first!)

## 🤝 Contributing

This is a portfolio project, but suggestions and improvements are welcome! 

Before contributing:
1. Test your changes locally
2. Ensure code follows existing patterns
3. Update documentation if needed

## 📝 License

MIT License - See [LICENSE](LICENSE) file

## 🎯 Portfolio Highlights

This project demonstrates:

✅ **Clean Architecture** - Separation of concerns, modular design  
✅ **Async Python** - Proper async/await patterns throughout  
✅ **Modern API Design** - RESTful endpoints, proper HTTP methods  
✅ **AI Integration** - Effective Claude API usage with prompt engineering  
✅ **Data Validation** - Pydantic models for type safety  
✅ **Database Design** - Efficient SQLite schema with migrations  
✅ **Frontend Development** - Responsive UI, mobile-friendly  
✅ **Error Handling** - Comprehensive error handling with user feedback  
✅ **Security Practices** - Environment variables, confirmation dialogs  
✅ **Documentation** - Clear README, inline comments, API docs  
✅ **Production Features** - Health checks, backups, data management

## 🔮 Future Ideas

Potential enhancements (not currently planned):
- Installation script for one-command setup
- Model selection in settings (switch between Claude models)
- URL-based job adding (paste URL, auto-extract description)
- Cover letter generation
- Interview question prep based on job requirements
- Application event timeline (applied date, interview dates, etc.)
- Email reminders for follow-ups
- Skills gap dashboard with aggregate analytics
- Browser extension for quick job saving

## 📞 Support

Having issues? Check:
1. [Troubleshooting section](#-troubleshooting) above
2. [GitHub Issues](https://github.com/yourusername/jobscout/issues)
3. API logs in your terminal for error messages

## 🙏 Acknowledgments

- Built with [FastAPI](https://fastapi.tiangolo.com/)
- Powered by [Anthropic Claude](https://www.anthropic.com/)
- Styled with [Tailwind CSS](https://tailwindcss.com/)

---

**Made with ☕ by a job searcher, for job searchers.**
