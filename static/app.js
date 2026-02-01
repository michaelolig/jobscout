// JobScout Application JavaScript

let allJobs = [];
let resumeUpdatedAt = null;
let activePanelJobId = null;
let activeFilters = new Set(['New', 'Applied', 'Interviewing', 'Offer']);
let currentSort = {
    column: 'created_at',
    direction: 'desc'
};
let isChatOpen = false;
let chatMessages = [];
let conversationHistory = [];

// Toast notification system
function showToast(message, type = 'success', duration = 3000) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');

    const colors = {
        success: 'bg-green-500',
        error: 'bg-red-500',
        info: 'bg-blue-500',
        warning: 'bg-yellow-500'
    };

    toast.className = `${colors[type]} text-white px-6 py-4 rounded-lg shadow-lg toast-enter flex items-center gap-3 min-w-[300px]`;
    toast.innerHTML = `
        <svg class="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
        </svg>
        <span class="font-medium">${message}</span>
    `;

    container.appendChild(toast);

    // Store timeout ID so it can be cleared if needed
    const timeoutId = setTimeout(() => {
        toast.classList.remove('toast-enter');
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, duration);

    // Store timeout ID on the element
    toast._timeoutId = timeoutId;

    return toast;
}

// Toggle add job form
function toggleAddForm() {
    const form = document.getElementById('addJobSection');
    form.classList.toggle('hidden');
    if (!form.classList.contains('hidden')) {
        document.getElementById('company').focus();
    }
}

// Settings Modal
function openSettingsModal() {
    document.getElementById('settingsModal').classList.remove('hidden');
    loadExistingResumeInModal();
    checkAPIKeyStatus();
}

function closeSettingsModal(event) {
    if (event && event.target !== event.currentTarget) return;
    document.getElementById('settingsModal').classList.add('hidden');
}

// Check API Key Status
async function checkAPIKeyStatus() {
    const statusDiv = document.getElementById('apiKeyStatus');
    try {
        const response = await fetch('/api/health');
        const data = await response.json();

        if (data.anthropic_api_configured) {
            statusDiv.innerHTML = `
                <div class="flex items-center gap-3">
                    <svg class="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                    <div>
                        <p class="font-semibold text-green-900">ANTHROPIC_API_KEY Found</p>
                        <p class="text-sm text-green-700">AI analysis is enabled</p>
                    </div>
                </div>
            `;
            statusDiv.className = 'p-4 rounded-lg border bg-green-50 border-green-200';
        } else {
            statusDiv.innerHTML = `
                <div class="flex items-start gap-3">
                    <svg class="w-5 h-5 text-red-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                    </svg>
                    <div>
                        <p class="font-semibold text-red-900">ANTHROPIC_API_KEY Not Found</p>
                        <p class="text-sm text-red-700">Please add your API key to the .env file:</p>
                        <code class="block mt-2 p-2 bg-gray-100 rounded text-xs">ANTHROPIC_API_KEY=your_key_here</code>
                    </div>
                </div>
            `;
            statusDiv.className = 'p-4 rounded-lg border bg-red-50 border-red-200';
        }
    } catch (error) {
        statusDiv.innerHTML = `
            <div class="flex items-center gap-3">
                <svg class="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
                <span class="text-red-700">Error checking API key status</span>
            </div>
        `;
        statusDiv.className = 'p-4 rounded-lg border bg-red-50 border-red-200';
    }
}

// Load existing resume in modal
async function loadExistingResumeInModal() {
    try {
        const response = await fetch('/api/resume');
        const data = await response.json();
        const resumeBtn = document.getElementById('resumeSubmitBtnModal');

        if (data.content) {
            document.getElementById('resumeContentModal').value = data.content;
            resumeBtn.textContent = 'Update Resume';
        } else {
            resumeBtn.textContent = 'Save Resume';
        }
    } catch (error) {
        console.error('Error loading resume:', error);
    }
}

// Handle add job form submission
document.getElementById('addJobForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = document.getElementById('submitBtn');
    const loadingMsg = document.getElementById('loadingMessage');

    submitBtn.disabled = true;
    loadingMsg.classList.remove('hidden');

    try {
        const response = await fetch('/api/jobs', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                company: document.getElementById('company').value,
                position: document.getElementById('position').value,
                description: document.getElementById('description').value,
                url: document.getElementById('url').value || null,
            })
        });

        if (!response.ok) throw new Error('Failed to add job');

        const result = await response.json();

        showToast('Job added and analyzed successfully!', 'success');

        document.getElementById('addJobForm').reset();
        toggleAddForm();
        await loadJobs();

    } catch (error) {
        showToast('Error adding job: ' + error.message, 'error');
    } finally {
        submitBtn.disabled = false;
        loadingMsg.classList.add('hidden');
    }
});

// Handle resume form submission in modal
document.getElementById('resumeFormModal').addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = document.getElementById('resumeSubmitBtnModal');
    submitBtn.disabled = true;

    try {
        const response = await fetch('/api/resume', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                content: document.getElementById('resumeContentModal').value
            })
        });

        if (!response.ok) throw new Error('Failed to save resume');

        showToast('Resume saved successfully!', 'success');

        // Update button text to "Update Resume" after successful save
        submitBtn.textContent = 'Update Resume';

        // Refresh jobs to show stale match indicators
        await loadJobs();

        document.getElementById('resumeStatusInModal').classList.remove('hidden');
        setTimeout(() => {
            document.getElementById('resumeStatusInModal').classList.add('hidden');
        }, 5000);

    } catch (error) {
        showToast('Error saving resume: ' + error.message, 'error');
    } finally {
        submitBtn.disabled = false;
    }
});

// Fetch resume timestamp
async function fetchResumeTimestamp() {
    try {
        const response = await fetch('/api/resume');
        if (response.ok) {
            const data = await response.json();
            resumeUpdatedAt = data.updated_at;
        }
    } catch (error) {
        console.error('Error fetching resume timestamp:', error);
    }
}

// Check if a match score is stale
function isMatchStale(job) {
    // No match score exists, so nothing to be stale
    if (!job.match_score) {
        return false;
    }

    // Old record without resume_analyzed_at timestamp (pre-migration)
    // These should be refreshed to track resume version
    if (!job.resume_analyzed_at) {
        return true;
    }

    // No resume update time available, can't determine staleness
    if (!resumeUpdatedAt) {
        return false;
    }

    // Compare resume update time with match analysis time
    return new Date(resumeUpdatedAt) > new Date(job.resume_analyzed_at);
}

// Load jobs
async function loadJobs() {
    const tableContainer = document.getElementById('jobsTableContainer');
    const mobileContainer = document.getElementById('mobileJobsContainer');
    const emptyState = document.getElementById('emptyState');
    const skeleton = document.getElementById('loadingSkeleton');

    // Show loading skeleton
    tableContainer.classList.add('hidden');
    mobileContainer.classList.add('hidden');
    emptyState.classList.add('hidden');
    skeleton.classList.remove('hidden');

    try {
        // Fetch resume timestamp first
        await fetchResumeTimestamp();

        const response = await fetch('/api/jobs');
        if (!response.ok) throw new Error('Failed to load jobs');

        allJobs = await response.json();

        skeleton.classList.add('hidden');

        // Update sort icons
        updateSortIcons();

        // Filter and display based on active filters
        filterAndDisplayJobs();

    } catch (error) {
        skeleton.classList.add('hidden');
        showToast('Error loading jobs: ' + error.message, 'error');
    }
}

// Toggle row expansion
function toggleRow(jobId) {
    const detailsRow = document.getElementById(`details-row-${jobId}`);
    const mainRow = document.getElementById(`main-row-${jobId}`);
    const detailsCell = detailsRow.querySelector('.row-details');
    const chevron = document.getElementById(`chevron-${jobId}`);

    if (detailsCell.classList.contains('expanded')) {
        detailsCell.classList.remove('expanded');
        mainRow.classList.remove('row-expanded');
        chevron.classList.remove('expanded');
    } else {
        detailsCell.classList.add('expanded');
        mainRow.classList.add('row-expanded');
        chevron.classList.add('expanded');
    }
}

// Analyze match
async function analyzeMatch(jobId, event) {
    event.stopPropagation();

    const btn = event.target.closest('button');
    const originalText = btn.innerHTML;

    btn.disabled = true;
    btn.innerHTML = `
        <svg class="animate-spin h-4 w-4 inline" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        Analyzing...
    `;

    // Show immediate feedback that operation started (longer duration so it's visible)
    const progressToast = showToast('Analyzing resume match...', 'info', 10000);

    try {
        const response = await fetch(`/api/jobs/${jobId}/match`, {
            method: 'POST'
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Failed to analyze match');
        }

        // Dismiss the progress toast immediately
        if (progressToast && progressToast._timeoutId) {
            clearTimeout(progressToast._timeoutId);
            progressToast.classList.add('toast-exit');
            setTimeout(() => progressToast.remove(), 300);
        }

        showToast('Match analysis completed!', 'success');
        await loadJobs();

    } catch (error) {
        // Dismiss the progress toast if it still exists
        if (progressToast && progressToast._timeoutId) {
            clearTimeout(progressToast._timeoutId);
            progressToast.classList.add('toast-exit');
            setTimeout(() => progressToast.remove(), 300);
        }

        showToast(error.message, 'error');
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

// Render job table row
function renderJobRow(job) {
    const requiredSkills = job.required_skills || [];
    const niceToHaveSkills = job.nice_to_have_skills || [];
    const responsibilities = job.key_responsibilities || [];
    const redFlags = job.red_flags || [];
    const matchingSkills = job.matching_skills || [];
    const missingSkills = job.missing_skills || [];

    const statusClass = `status-${job.status.toLowerCase()}`;

    let matchScoreColor = 'text-gray-600';
    let matchScoreBarColor = 'bg-gray-400';
    if (job.match_score >= 70) {
        // Strong to Exceptional match (70-100)
        matchScoreColor = 'text-green-600';
        matchScoreBarColor = 'bg-green-500';
    } else if (job.match_score >= 55) {
        // Good match (55-69)
        matchScoreColor = 'text-yellow-600';
        matchScoreBarColor = 'bg-yellow-500';
    } else if (job.match_score !== null) {
        // Moderate to Weak match (below 55)
        matchScoreColor = 'text-red-600';
        matchScoreBarColor = 'bg-red-500';
    }

    const dateAdded = new Date(job.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

    // Main row
    const mainRow = `
        <tr id="main-row-${job.id}" onclick="openDetailPanel(${job.id})">
            <td class="text-center">
                <svg id="chevron-${job.id}" class="chevron-icon w-4 h-4 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
                </svg>
            </td>
            <td data-label="Status" onclick="event.stopPropagation()">
                <select onchange="updateStatus(${job.id}, this.value)" class="status-select badge ${statusClass}">
                    <option value="New" ${job.status === 'New' ? 'selected' : ''}>New</option>
                    <option value="Applied" ${job.status === 'Applied' ? 'selected' : ''}>Applied</option>
                    <option value="Interviewing" ${job.status === 'Interviewing' ? 'selected' : ''}>Interviewing</option>
                    <option value="Offer" ${job.status === 'Offer' ? 'selected' : ''}>Offer</option>
                    <option value="Rejected" ${job.status === 'Rejected' ? 'selected' : ''}>Rejected</option>
                    <option value="Withdrawn" ${job.status === 'Withdrawn' ? 'selected' : ''}>Withdrawn</option>
                </select>
            </td>
            <td data-label="Company">
                <span class="font-semibold text-gray-900">${job.company}</span>
            </td>
            <td data-label="Position">
                <span class="text-gray-700">${job.position}</span>
            </td>
            <td data-label="Match Score">
                ${job.match_score !== null && job.match_score !== undefined ?
                    (isMatchStale(job) ?
                        `<div class="flex items-center gap-2">
                            <div class="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden opacity-50">
                                <div class="h-full ${matchScoreBarColor}" style="width: ${job.match_score}%"></div>
                            </div>
                            <span class="font-bold ${matchScoreColor} text-sm opacity-50">${job.match_score}%</span>
                            <button onclick="analyzeMatch(${job.id}, event)"
                                    title="Resume updated - click to refresh match score"
                                    class="p-1 text-orange-600 hover:text-orange-700 hover:bg-orange-50 rounded transition">
                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                                </svg>
                            </button>
                        </div>` :
                        `<div class="flex items-center gap-2">
                            <div class="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                <div class="h-full ${matchScoreBarColor}" style="width: ${job.match_score}%"></div>
                            </div>
                            <span class="font-bold ${matchScoreColor} text-sm">${job.match_score}%</span>
                        </div>`) :
                    `<button onclick="analyzeMatch(${job.id}, event)" id="match-btn-${job.id}"
                        class="text-xs px-3 py-1 bg-purple-100 text-purple-700 rounded-full hover:bg-purple-200 transition">
                        Analyze
                    </button>`
                }
            </td>
            <td data-label="Date Added">
                <span class="text-gray-600 text-xs">${dateAdded}</span>
            </td>
        </tr>
    `;

    // Details row
    const detailsRow = `
        <tr id="details-row-${job.id}">
            <td colspan="6" class="p-0">
                <div class="row-details">
                    <div class="p-6 bg-gray-50">
                        ${job.url ? `
                            <div class="mb-4">
                                <a href="${job.url}" target="_blank" class="text-blue-600 hover:text-blue-800 text-sm font-medium inline-flex items-center gap-1">
                                    View Job Posting
                                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                                    </svg>
                                </a>
                            </div>
                        ` : ''}

                        ${job.analysis_summary ? `
                            <div class="mb-4 p-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-100">
                                <p class="text-sm text-gray-700"><span class="font-semibold">Summary:</span> ${job.analysis_summary}</p>
                            </div>
                        ` : ''}

                        ${job.match_score !== null && job.match_score !== undefined ? `
                            ${isMatchStale(job) ? `
                                <div class="mb-3 p-3 bg-orange-50 rounded-lg border border-orange-200 flex items-start gap-3">
                                    <svg class="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                                    </svg>
                                    <div class="flex-1">
                                        <p class="text-sm font-semibold text-orange-900">Outdated Match Score</p>
                                        <p class="text-xs text-orange-700 mt-1">Your resume has been updated since this match was analyzed.</p>
                                    </div>
                                    <button onclick="analyzeMatch(${job.id}, event)" id="match-btn-${job.id}"
                                        class="text-xs px-3 py-1.5 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition whitespace-nowrap">
                                        Refresh Match
                                    </button>
                                </div>
                            ` : ''}
                            <div class="mb-4 p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg border border-purple-200 ${isMatchStale(job) ? 'opacity-60' : ''}">
                                <div class="flex items-center justify-between mb-2">
                                    <span class="text-sm font-bold text-purple-900">Resume Match Score</span>
                                    <span class="text-2xl font-bold ${matchScoreColor}">${job.match_score}%</span>
                                </div>
                                <div class="match-progress mb-2">
                                    <div class="match-progress-bar ${matchScoreBarColor}" style="width: ${job.match_score}%"></div>
                                </div>
                                ${job.match_summary ? `<p class="text-xs text-gray-700 mt-2">${job.match_summary}</p>` : ''}
                            </div>
                        ` : ''}

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            ${requiredSkills.length > 0 ? `
                                <div class="bg-green-50 p-4 rounded-lg border border-green-100">
                                    <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                                        <svg class="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                                        </svg>
                                        Required Skills
                                    </h4>
                                    <div class="flex flex-wrap gap-2">
                                        ${requiredSkills.map(skill => `<span class="px-2 py-1 bg-green-200 text-green-900 text-xs font-semibold rounded-full">${skill}</span>`).join('')}
                                    </div>
                                </div>
                            ` : ''}

                            ${niceToHaveSkills.length > 0 ? `
                                <div class="bg-blue-50 p-4 rounded-lg border border-blue-100">
                                    <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                                        <svg class="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                                        </svg>
                                        Nice to Have
                                    </h4>
                                    <div class="flex flex-wrap gap-2">
                                        ${niceToHaveSkills.map(skill => `<span class="px-2 py-1 bg-blue-200 text-blue-900 text-xs font-semibold rounded-full">${skill}</span>`).join('')}
                                    </div>
                                </div>
                            ` : ''}

                            ${matchingSkills.length > 0 ? `
                                <div class="bg-purple-50 p-4 rounded-lg border border-purple-100">
                                    <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                                        <svg class="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                                        </svg>
                                        Your Matching Skills
                                    </h4>
                                    <div class="flex flex-wrap gap-2">
                                        ${matchingSkills.map(skill => `<span class="px-2 py-1 bg-purple-200 text-purple-900 text-xs font-semibold rounded-full">${skill}</span>`).join('')}
                                    </div>
                                </div>
                            ` : ''}

                            ${missingSkills.length > 0 ? `
                                <div class="bg-orange-50 p-4 rounded-lg border border-orange-100">
                                    <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                                        <svg class="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                                        </svg>
                                        Skills to Develop
                                    </h4>
                                    <div class="flex flex-wrap gap-2">
                                        ${missingSkills.map(skill => `<span class="px-2 py-1 bg-orange-200 text-orange-900 text-xs font-semibold rounded-full">${skill}</span>`).join('')}
                                    </div>
                                </div>
                            ` : ''}
                        </div>

                        ${responsibilities.length > 0 ? `
                            <div class="mb-4 bg-white p-4 rounded-lg border border-gray-200">
                                <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                                    <svg class="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"></path>
                                    </svg>
                                    Key Responsibilities
                                </h4>
                                <ul class="list-disc list-inside text-sm text-gray-700 space-y-1">
                                    ${responsibilities.map(resp => `<li>${resp}</li>`).join('')}
                                </ul>
                            </div>
                        ` : ''}

                        ${redFlags.length > 0 ? `
                            <div class="mb-4 p-4 bg-red-50 rounded-lg border border-red-200">
                                <h4 class="font-bold text-red-900 mb-3 flex items-center gap-2 text-sm">
                                    <svg class="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                                    </svg>
                                    Potential Red Flags
                                </h4>
                                <ul class="list-disc list-inside text-sm text-red-700 space-y-1">
                                    ${redFlags.map(flag => `<li>${flag}</li>`).join('')}
                                </ul>
                            </div>
                        ` : ''}

                        <!-- Delete Button -->
                        <div class="mt-6 pt-4 border-t border-gray-200">
                            <button onclick="deleteJob(${job.id}, '${job.company.replace(/'/g, "\\'")}', '${job.position.replace(/'/g, "\\'")}'); event.stopPropagation();"
                                class="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-medium flex items-center gap-2">
                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                </svg>
                                Delete Job Application
                            </button>
                        </div>
                    </div>
                </div>
            </td>
        </tr>
    `;

    return mainRow + detailsRow;
}

// Update job status
async function updateStatus(jobId, status) {
    try {
        const response = await fetch(`/api/jobs/${jobId}/status`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ status })
        });

        if (!response.ok) throw new Error('Failed to update status');

        showToast('Status updated successfully', 'success');
        await loadJobs();
    } catch (error) {
        showToast('Error updating status: ' + error.message, 'error');
    }
}

// Variable to store job ID pending deletion
let pendingDeleteJobId = null;

// Show delete confirmation modal
function showDeleteConfirmModal(jobId, company, position) {
    pendingDeleteJobId = jobId;
    const modal = document.getElementById('deleteConfirmModal');
    const companyElement = document.getElementById('deleteJobCompany');
    companyElement.textContent = `${company} - ${position}`;
    modal.classList.remove('hidden');
}

// Close delete confirmation modal
function closeDeleteConfirmModal(event) {
    if (event && event.target !== event.currentTarget) {
        return;
    }
    const modal = document.getElementById('deleteConfirmModal');
    modal.classList.add('hidden');
    pendingDeleteJobId = null;
}

// Confirm and execute deletion
async function confirmDelete() {
    if (!pendingDeleteJobId) return;

    const jobId = pendingDeleteJobId;
    closeDeleteConfirmModal();

    try {
        const response = await fetch(`/api/jobs/${jobId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error('Failed to delete job');

        showToast('Job deleted successfully', 'success');
        await loadJobs();
    } catch (error) {
        showToast('Error deleting job: ' + error.message, 'error');
    }
}

// Delete job (kept for backward compatibility, but now shows confirmation)
async function deleteJob(jobId, company = '', position = '') {
    // Get job details if not provided
    if (!company) {
        const job = allJobs.find(j => j.id === jobId);
        if (job) {
            company = job.company;
            position = job.position;
        }
    }
    showDeleteConfirmModal(jobId, company, position);
}

// Render mobile job card
function renderMobileCard(job) {
    const requiredSkills = job.required_skills || [];
    const niceToHaveSkills = job.nice_to_have_skills || [];
    const responsibilities = job.key_responsibilities || [];
    const redFlags = job.red_flags || [];
    const matchingSkills = job.matching_skills || [];
    const missingSkills = job.missing_skills || [];

    const statusClass = `status-${job.status.toLowerCase()}`;
    const dateAdded = new Date(job.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

    let matchScoreColor = 'text-gray-600';
    let matchScoreBarColor = 'bg-gray-400';
    if (job.match_score >= 70) {
        matchScoreColor = 'text-green-600';
        matchScoreBarColor = 'bg-green-500';
    } else if (job.match_score >= 55) {
        matchScoreColor = 'text-yellow-600';
        matchScoreBarColor = 'bg-yellow-500';
    } else if (job.match_score !== null) {
        matchScoreColor = 'text-red-600';
        matchScoreBarColor = 'bg-red-500';
    }

    const isStale = isMatchStale(job);

    return `
        <div class="mobile-job-card ${isStale ? 'mobile-job-card-expanded' : ''}" id="mobile-card-${job.id}">
            <div class="mobile-job-card-header" onclick="toggleMobileCard(${job.id})">
                <div class="flex items-start justify-between mb-2">
                    <div class="flex-1">
                        <div class="flex items-center gap-2 mb-1">
                            <select class="status-select ${statusClass}" onchange="updateJobStatus(${job.id}, this.value)" onclick="event.stopPropagation()">
                                <option value="New" ${job.status === 'New' ? 'selected' : ''}>New</option>
                                <option value="Applied" ${job.status === 'Applied' ? 'selected' : ''}>Applied</option>
                                <option value="Interviewing" ${job.status === 'Interviewing' ? 'selected' : ''}>Interviewing</option>
                                <option value="Offer" ${job.status === 'Offer' ? 'selected' : ''}>Offer</option>
                                <option value="Rejected" ${job.status === 'Rejected' ? 'selected' : ''}>Rejected</option>
                                <option value="Withdrawn" ${job.status === 'Withdrawn' ? 'selected' : ''}>Withdrawn</option>
                            </select>
                        </div>
                        <h3 class="font-bold text-gray-900 text-lg mb-1">${job.company}</h3>
                        <p class="text-sm text-gray-600 mb-2">${job.position}</p>
                        <p class="text-xs text-gray-500">${dateAdded}</p>
                    </div>
                    <div class="flex flex-col items-end gap-2">
                        ${job.match_score !== null ? `
                            <div class="mobile-match-score" style="background-color: ${job.match_score >= 70 ? '#dcfce7' : job.match_score >= 55 ? '#fef3c7' : '#fee2e2'}; color: ${job.match_score >= 70 ? '#166534' : job.match_score >= 55 ? '#92400e' : '#991b1b'};">
                                ${job.match_score}%
                            </div>
                        ` : ''}
                        <svg class="chevron-icon w-5 h-5" id="mobile-chevron-${job.id}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
                        </svg>
                    </div>
                </div>
            </div>
            <div class="mobile-job-card-content hidden" id="mobile-content-${job.id}">
                ${job.match_score !== null ? `
                    ${isStale ? `
                        <div class="mb-3 p-3 bg-orange-50 rounded-lg border border-orange-200 flex items-start gap-2">
                            <svg class="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                            </svg>
                            <div class="flex-1">
                                <p class="text-sm font-semibold text-orange-900 mb-1">Resume Updated</p>
                                <p class="text-xs text-orange-700">Your resume has been updated since this match was analyzed.</p>
                                <button onclick="analyzeMatch(${job.id}, event)" class="mt-2 text-xs px-3 py-1.5 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition">
                                    Refresh Match
                                </button>
                            </div>
                        </div>
                    ` : ''}
                    <div class="mobile-detail-section">
                        <div class="mobile-detail-label">Match Score</div>
                        <div class="flex items-center gap-3">
                            <div class="flex-1">
                                <div class="match-progress">
                                    <div class="match-progress-bar ${matchScoreBarColor}" style="width: ${job.match_score}%"></div>
                                </div>
                            </div>
                            <span class="text-2xl font-bold ${matchScoreColor}">${job.match_score}%</span>
                        </div>
                        ${job.match_summary ? `<p class="text-sm text-gray-700 mt-2">${job.match_summary}</p>` : ''}
                    </div>
                ` : `
                    <div class="mobile-detail-section">
                        <button onclick="analyzeMatch(${job.id}, event)" id="match-btn-${job.id}" class="w-full px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition font-medium">
                            Analyze Match with Resume
                        </button>
                    </div>
                `}

                ${job.url ? `
                    <div class="mobile-detail-section">
                        <div class="mobile-detail-label">Job URL</div>
                        <a href="${job.url}" target="_blank" class="text-blue-600 hover:text-blue-800 text-sm break-all" onclick="event.stopPropagation()">
                            ${job.url}
                        </a>
                    </div>
                ` : ''}

                ${requiredSkills.length > 0 ? `
                    <div class="mobile-detail-section">
                        <div class="mobile-detail-label">Required Skills</div>
                        <div class="flex flex-wrap gap-1.5">
                            ${requiredSkills.map(skill => `<span class="px-2 py-1 bg-red-100 text-red-800 rounded text-xs">${skill}</span>`).join('')}
                        </div>
                    </div>
                ` : ''}

                ${niceToHaveSkills.length > 0 ? `
                    <div class="mobile-detail-section">
                        <div class="mobile-detail-label">Nice-to-Have Skills</div>
                        <div class="flex flex-wrap gap-1.5">
                            ${niceToHaveSkills.map(skill => `<span class="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">${skill}</span>`).join('')}
                        </div>
                    </div>
                ` : ''}

                ${responsibilities.length > 0 ? `
                    <div class="mobile-detail-section">
                        <div class="mobile-detail-label">Key Responsibilities</div>
                        <ul class="text-sm text-gray-700 space-y-1">
                            ${responsibilities.map(resp => `<li class="flex gap-2"><span class="text-blue-500 flex-shrink-0">•</span><span>${resp}</span></li>`).join('')}
                        </ul>
                    </div>
                ` : ''}

                ${redFlags.length > 0 ? `
                    <div class="mobile-detail-section">
                        <div class="mobile-detail-label">⚠️ Red Flags</div>
                        <ul class="text-sm text-red-700 space-y-1">
                            ${redFlags.map(flag => `<li class="flex gap-2"><span class="flex-shrink-0">⚠️</span><span>${flag}</span></li>`).join('')}
                        </ul>
                    </div>
                ` : ''}

                <div class="mobile-card-actions pt-3 border-t border-gray-200">
                    <button onclick="deleteJob(${job.id}, '${job.company.replace(/'/g, "\\'")}', '${job.position.replace(/'/g, "\\'")}')" class="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-medium">
                        Delete Job
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Toggle mobile card expansion
function toggleMobileCard(jobId) {
    const card = document.getElementById(`mobile-card-${jobId}`);
    const content = document.getElementById(`mobile-content-${jobId}`);
    const chevron = document.getElementById(`mobile-chevron-${jobId}`);

    if (content.classList.contains('hidden')) {
        content.classList.remove('hidden');
        card.classList.add('mobile-job-card-expanded');
        chevron.style.transform = 'rotate(90deg)';
    } else {
        content.classList.add('hidden');
        card.classList.remove('mobile-job-card-expanded');
        chevron.style.transform = 'rotate(0deg)';
    }
}

// ================================================================
// Detail Panel (desktop)
// ================================================================

// Open detail panel for a job (or toggle closed if same job)
function openDetailPanel(jobId) {
    // Toggle: clicking the same row closes the panel
    if (activePanelJobId === jobId) {
        closeDetailPanel();
        return;
    }

    const job = allJobs.find(j => j.id === jobId);
    if (!job) return;

    // Remove highlight from previous row
    if (activePanelJobId !== null) {
        const prevRow = document.getElementById(`main-row-${activePanelJobId}`);
        if (prevRow) prevRow.classList.remove('row-expanded');
    }

    // Highlight the new row
    const mainRow = document.getElementById(`main-row-${jobId}`);
    if (mainRow) mainRow.classList.add('row-expanded');

    // Populate panel content
    document.getElementById('detailPanelBody').innerHTML = renderPanelContent(job);
    document.getElementById('detailPanelFooter').innerHTML = renderPanelFooter(job);

    // Show panel
    document.getElementById('detailPanel').classList.add('open');
    document.getElementById('detailPanelOverlay').classList.add('visible');
    document.body.classList.add('panel-open');

    activePanelJobId = jobId;
}

// Close the detail panel
function closeDetailPanel() {
    if (activePanelJobId !== null) {
        const row = document.getElementById(`main-row-${activePanelJobId}`);
        if (row) row.classList.remove('row-expanded');
    }

    document.getElementById('detailPanel').classList.remove('open');
    document.getElementById('detailPanelOverlay').classList.remove('visible');
    document.body.classList.remove('panel-open');

    activePanelJobId = null;
}

// Refresh the panel content after data reload (e.g. status change)
function refreshDetailPanel() {
    const job = allJobs.find(j => j.id === activePanelJobId);
    if (job && activeFilters.has(job.status)) {
        // Re-highlight the row (DOM was re-rendered)
        const row = document.getElementById(`main-row-${activePanelJobId}`);
        if (row) row.classList.add('row-expanded');
        // Update panel with fresh data
        document.getElementById('detailPanelBody').innerHTML = renderPanelContent(job);
        document.getElementById('detailPanelFooter').innerHTML = renderPanelFooter(job);
    } else {
        // Job was deleted or filtered out
        closeDetailPanel();
    }
}

// Render the panel body content for a job
function renderPanelContent(job) {
    const requiredSkills = job.required_skills || [];
    const niceToHaveSkills = job.nice_to_have_skills || [];
    const responsibilities = job.key_responsibilities || [];
    const redFlags = job.red_flags || [];
    const matchingSkills = job.matching_skills || [];
    const missingSkills = job.missing_skills || [];
    const statusClass = `status-${job.status.toLowerCase()}`;
    const dateAdded = new Date(job.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

    let matchScoreColor = 'text-gray-600';
    let matchScoreBarColor = 'bg-gray-400';
    if (job.match_score >= 70) {
        matchScoreColor = 'text-green-600';
        matchScoreBarColor = 'bg-green-500';
    } else if (job.match_score >= 55) {
        matchScoreColor = 'text-yellow-600';
        matchScoreBarColor = 'bg-yellow-500';
    } else if (job.match_score !== null) {
        matchScoreColor = 'text-red-600';
        matchScoreBarColor = 'bg-red-500';
    }

    const isStale = isMatchStale(job);

    return `
        <!-- Header -->
        <div class="mb-6 pb-4 border-b border-gray-200">
            <div class="flex items-start justify-between mb-3">
                <div>
                    <h2 class="text-xl font-bold text-gray-900">${job.company}</h2>
                    <p class="text-gray-600 mt-1">${job.position}</p>
                    <p class="text-xs text-gray-400 mt-1">Added ${dateAdded}</p>
                </div>
                <select onchange="updateStatus(${job.id}, this.value)" class="status-select badge ${statusClass}">
                    <option value="New" ${job.status === 'New' ? 'selected' : ''}>New</option>
                    <option value="Applied" ${job.status === 'Applied' ? 'selected' : ''}>Applied</option>
                    <option value="Interviewing" ${job.status === 'Interviewing' ? 'selected' : ''}>Interviewing</option>
                    <option value="Offer" ${job.status === 'Offer' ? 'selected' : ''}>Offer</option>
                    <option value="Rejected" ${job.status === 'Rejected' ? 'selected' : ''}>Rejected</option>
                    <option value="Withdrawn" ${job.status === 'Withdrawn' ? 'selected' : ''}>Withdrawn</option>
                </select>
            </div>
            ${job.url ? `
                <a href="${job.url}" target="_blank" class="text-blue-600 hover:text-blue-800 text-sm font-medium inline-flex items-center gap-1">
                    View Job Posting
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                    </svg>
                </a>
            ` : ''}
        </div>

        ${job.analysis_summary ? `
            <div class="mb-5 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-100">
                <p class="text-sm text-gray-700"><span class="font-semibold">Summary:</span> ${job.analysis_summary}</p>
            </div>
        ` : ''}

        ${job.match_score !== null && job.match_score !== undefined ? `
            ${isStale ? `
                <div class="mb-4 p-3 bg-orange-50 rounded-lg border border-orange-200 flex items-start gap-3">
                    <svg class="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    <div class="flex-1">
                        <p class="text-sm font-semibold text-orange-900">Outdated Match Score</p>
                        <p class="text-xs text-orange-700 mt-1">Your resume has been updated since this match was analyzed.</p>
                    </div>
                    <button onclick="analyzeMatch(${job.id}, event)"
                        class="text-xs px-3 py-1.5 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition whitespace-nowrap">
                        Refresh Match
                    </button>
                </div>
            ` : ''}
            <div class="mb-5 p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg border border-purple-200 ${isStale ? 'opacity-60' : ''}">
                <div class="flex items-center justify-between mb-2">
                    <span class="text-sm font-bold text-purple-900">Resume Match Score</span>
                    <span class="text-2xl font-bold ${matchScoreColor}">${job.match_score}%</span>
                </div>
                <div class="match-progress mb-2">
                    <div class="match-progress-bar ${matchScoreBarColor}" style="width: ${job.match_score}%"></div>
                </div>
                ${job.match_summary ? `<p class="text-xs text-gray-700 mt-2">${job.match_summary}</p>` : ''}
            </div>
        ` : `
            <div class="mb-5">
                <button onclick="analyzeMatch(${job.id}, event)"
                    class="w-full text-sm px-4 py-2.5 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition font-medium">
                    Analyze Match with Resume
                </button>
            </div>
        `}

        <div class="grid grid-cols-1 gap-4 mb-5" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
            ${requiredSkills.length > 0 ? `
                <div class="bg-green-50 p-4 rounded-lg border border-green-100">
                    <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                        <svg class="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                        Required Skills
                    </h4>
                    <div class="flex flex-wrap gap-2">
                        ${requiredSkills.map(skill => `<span class="px-2 py-1 bg-green-200 text-green-900 text-xs font-semibold rounded-full">${skill}</span>`).join('')}
                    </div>
                </div>
            ` : ''}

            ${niceToHaveSkills.length > 0 ? `
                <div class="bg-blue-50 p-4 rounded-lg border border-blue-100">
                    <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                        <svg class="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                        </svg>
                        Nice to Have
                    </h4>
                    <div class="flex flex-wrap gap-2">
                        ${niceToHaveSkills.map(skill => `<span class="px-2 py-1 bg-blue-200 text-blue-900 text-xs font-semibold rounded-full">${skill}</span>`).join('')}
                    </div>
                </div>
            ` : ''}

            ${matchingSkills.length > 0 ? `
                <div class="bg-purple-50 p-4 rounded-lg border border-purple-100">
                    <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                        <svg class="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                        </svg>
                        Your Matching Skills
                    </h4>
                    <div class="flex flex-wrap gap-2">
                        ${matchingSkills.map(skill => `<span class="px-2 py-1 bg-purple-200 text-purple-900 text-xs font-semibold rounded-full">${skill}</span>`).join('')}
                    </div>
                </div>
            ` : ''}

            ${missingSkills.length > 0 ? `
                <div class="bg-orange-50 p-4 rounded-lg border border-orange-100">
                    <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                        <svg class="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                        </svg>
                        Skills to Develop
                    </h4>
                    <div class="flex flex-wrap gap-2">
                        ${missingSkills.map(skill => `<span class="px-2 py-1 bg-orange-200 text-orange-900 text-xs font-semibold rounded-full">${skill}</span>`).join('')}
                    </div>
                </div>
            ` : ''}
        </div>

        ${responsibilities.length > 0 ? `
            <div class="mb-5 bg-white p-4 rounded-lg border border-gray-200">
                <h4 class="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm">
                    <svg class="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"></path>
                    </svg>
                    Key Responsibilities
                </h4>
                <ul class="list-disc list-inside text-sm text-gray-700 space-y-1">
                    ${responsibilities.map(resp => `<li>${resp}</li>`).join('')}
                </ul>
            </div>
        ` : ''}

        ${redFlags.length > 0 ? `
            <div class="mb-5 p-4 bg-red-50 rounded-lg border border-red-200">
                <h4 class="font-bold text-red-900 mb-3 flex items-center gap-2 text-sm">
                    <svg class="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    Potential Red Flags
                </h4>
                <ul class="list-disc list-inside text-sm text-red-700 space-y-1">
                    ${redFlags.map(flag => `<li>${flag}</li>`).join('')}
                </ul>
            </div>
        ` : ''}

        ${job.description ? `
            <div class="mb-5">
                <button onclick="togglePanelDescription()" class="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2 hover:text-gray-900 transition">
                    <svg id="descChevron" class="w-4 h-4 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
                    </svg>
                    Full Job Description
                </button>
                <div id="panelDescription" class="hidden">
                    <div class="p-4 bg-gray-50 rounded-lg border border-gray-200 text-sm text-gray-700 whitespace-pre-wrap max-h-96 overflow-y-auto">${job.description}</div>
                </div>
            </div>
        ` : ''}
    `;
}

// Render panel footer with delete button
function renderPanelFooter(job) {
    return `
        <button onclick="deleteJob(${job.id}, '${job.company.replace(/'/g, "\\'")}', '${job.position.replace(/'/g, "\\'")}')"
            class="w-full px-4 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-medium flex items-center justify-center gap-2">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
            </svg>
            Delete Job Application
        </button>
    `;
}

// Toggle job description visibility in the panel
function togglePanelDescription() {
    const desc = document.getElementById('panelDescription');
    const chevron = document.getElementById('descChevron');
    if (desc.classList.contains('hidden')) {
        desc.classList.remove('hidden');
        chevron.style.transform = 'rotate(90deg)';
    } else {
        desc.classList.add('hidden');
        chevron.style.transform = 'rotate(0deg)';
    }
}

// ================================================================
// Chat Panel
// ================================================================

function toggleChatPanel() {
    if (isChatOpen) {
        closeChatPanel();
    } else {
        openChatPanel();
    }
}

function openChatPanel() {
    const panel = document.getElementById('chatPanel');
    const toggleBtn = document.getElementById('chatToggleBtn');

    panel.classList.add('open');
    toggleBtn.classList.add('active');
    document.body.classList.add('chat-open');
    isChatOpen = true;

    // Add welcome message on first open
    if (chatMessages.length === 0) {
        addChatMessage('assistant', "Hi! I'm your JobScout AI assistant. I can help you search for jobs, analyze your applications, and provide career advice. What would you like to do?");
    }

    // Focus the input after animation
    setTimeout(() => {
        document.getElementById('chatInput').focus();
    }, 300);

    scrollChatToBottom();
}

function closeChatPanel() {
    const panel = document.getElementById('chatPanel');
    const toggleBtn = document.getElementById('chatToggleBtn');

    panel.classList.remove('open');
    toggleBtn.classList.remove('active');
    document.body.classList.remove('chat-open');
    isChatOpen = false;
}

async function sendChatMessage(event) {
    event.preventDefault();

    const input = document.getElementById('chatInput');
    const sendBtn = document.querySelector('.chat-send-btn');
    const message = input.value.trim();

    if (!message) return;

    // Add user message to UI
    addChatMessage('user', message);
    input.value = '';

    // Disable input while processing
    input.disabled = true;
    sendBtn.disabled = true;

    showTypingIndicator();

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000);

        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: message,
                conversation_history: conversationHistory,
            }),
            signal: controller.signal,
        });

        clearTimeout(timeoutId);
        hideTypingIndicator();

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Chat request failed');
        }

        const data = await response.json();

        // Show tool call indicators
        if (data.tool_calls && data.tool_calls.length > 0) {
            for (const tc of data.tool_calls) {
                addToolCallMessage(tc.tool);
            }
        }

        // Add assistant response
        addChatMessage('assistant', data.response);

        // Track conversation history for context
        conversationHistory.push({ role: 'user', content: message });
        conversationHistory.push({ role: 'assistant', content: data.response });

        // Refresh job list if tools modified data
        if (data.tool_calls && data.tool_calls.length > 0) {
            await loadJobs();
        }

    } catch (error) {
        hideTypingIndicator();
        if (error.name === 'AbortError') {
            addChatMessage('assistant', 'Request timed out. Please try again.');
        } else {
            addChatMessage('assistant', `Sorry, I encountered an error: ${error.message}`);
        }
    } finally {
        input.disabled = false;
        sendBtn.disabled = false;
        input.focus();
    }
}

function addChatMessage(role, content) {
    chatMessages.push({ role, content });

    const messagesContainer = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message chat-message-${role}`;
    messageDiv.innerHTML = formatChatContent(content);
    messagesContainer.appendChild(messageDiv);

    scrollChatToBottom();
}

function formatChatContent(text) {
    // Safely escape HTML using DOM
    const div = document.createElement('div');
    div.textContent = text;
    let escaped = div.innerHTML;

    // Apply basic markdown formatting on the escaped string
    escaped = escaped.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    escaped = escaped.replace(/`(.*?)`/g, '<code>$1</code>');
    escaped = escaped.replace(/\n/g, '<br>');

    return escaped;
}

function addToolCallMessage(toolName) {
    const toolLabels = {
        'search_jobs': 'Searched for jobs',
        'add_job_application': 'Added job application',
        'analyze_job_match': 'Analyzed job match',
        'list_jobs': 'Retrieved job list',
        'update_job_status': 'Updated job status',
    };

    const label = toolLabels[toolName] || `Used ${toolName}`;

    const messagesContainer = document.getElementById('chatMessages');
    const toolDiv = document.createElement('div');
    toolDiv.className = 'chat-tool-call';
    toolDiv.textContent = label;
    messagesContainer.appendChild(toolDiv);
    scrollChatToBottom();
}

function showTypingIndicator() {
    const messagesContainer = document.getElementById('chatMessages');
    const typingDiv = document.createElement('div');
    typingDiv.id = 'chatTypingIndicator';
    typingDiv.className = 'chat-message chat-message-assistant';
    typingDiv.innerHTML = '<span class="chat-typing-dots"><span></span><span></span><span></span></span>';
    messagesContainer.appendChild(typingDiv);
    scrollChatToBottom();
}

function hideTypingIndicator() {
    const indicator = document.getElementById('chatTypingIndicator');
    if (indicator) indicator.remove();
}

function scrollChatToBottom() {
    const messagesContainer = document.getElementById('chatMessages');
    if (messagesContainer) {
        requestAnimationFrame(() => {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        });
    }
}

// Toggle filter on/off
function toggleFilter(status) {
    const btn = document.getElementById(`filter-${status}`);

    if (activeFilters.has(status)) {
        // Deactivate filter
        activeFilters.delete(status);
        btn.classList.remove('filter-active');
        btn.classList.add('filter-inactive');
    } else {
        // Activate filter
        activeFilters.add(status);
        btn.classList.add('filter-active');
        btn.classList.remove('filter-inactive');
    }

    // Reload jobs with current filters
    filterAndDisplayJobs();
}

// Sort table by column
function sortTable(column) {
    // Determine new sort direction
    if (currentSort.column === column) {
        if (currentSort.direction === 'asc') {
            currentSort.direction = 'desc';
        } else if (currentSort.direction === 'desc') {
            // Third click: return to default
            currentSort.column = 'created_at';
            currentSort.direction = 'desc';
        } else {
            currentSort.direction = 'asc';
        }
    } else {
        currentSort.column = column;
        currentSort.direction = 'asc';
    }

    // Update sort icon indicators
    updateSortIcons();

    // Re-render with new sort
    filterAndDisplayJobs();
}

// Update sort icon visual indicators
function updateSortIcons() {
    // Reset all icons to inactive
    document.querySelectorAll('.sort-icon').forEach(icon => {
        icon.classList.remove('active');
    });

    // Activate the current sort icon
    const activeIcon = document.getElementById(`sort-${currentSort.column}-${currentSort.direction}`);
    if (activeIcon) {
        activeIcon.classList.add('active');
    }
}

// Sort jobs array based on current sort settings
function sortJobs(jobs) {
    const sorted = [...jobs];
    const { column, direction } = currentSort;
    const multiplier = direction === 'asc' ? 1 : -1;

    sorted.sort((a, b) => {
        let aVal, bVal;

        if (column === 'match_score') {
            // Handle null values - put them at the end
            aVal = a[column] !== null && a[column] !== undefined ? a[column] : -1;
            bVal = b[column] !== null && b[column] !== undefined ? b[column] : -1;
            return (aVal - bVal) * multiplier;
        } else if (column === 'created_at') {
            // Date comparison
            aVal = new Date(a[column]);
            bVal = new Date(b[column]);
            return (aVal - bVal) * multiplier;
        } else {
            // String comparison (status, company, position)
            aVal = (a[column] || '').toLowerCase();
            bVal = (b[column] || '').toLowerCase();
            if (aVal < bVal) return -1 * multiplier;
            if (aVal > bVal) return 1 * multiplier;
            return 0;
        }
    });

    return sorted;
}

// Filter and display jobs based on active filters
function filterAndDisplayJobs() {
    const tableBody = document.getElementById('jobsTableBody');
    const tableContainer = document.getElementById('jobsTableContainer');
    const mobileContainer = document.getElementById('mobileJobsContainer');
    const emptyState = document.getElementById('emptyState');

    // Filter jobs based on active filters
    let filteredJobs = allJobs.filter(job => activeFilters.has(job.status));

    // Apply sorting
    filteredJobs = sortJobs(filteredJobs);

    if (filteredJobs.length === 0) {
        tableContainer.classList.add('hidden');
        mobileContainer.classList.add('hidden');
        emptyState.classList.remove('hidden');

        // Update empty state content based on whether jobs exist
        updateEmptyState(allJobs.length === 0);
    } else {
        emptyState.classList.add('hidden');
        tableContainer.classList.remove('hidden');

        // Render desktop table view
        tableBody.innerHTML = filteredJobs.map(job => renderJobRow(job)).join('');

        // Render mobile card view
        mobileContainer.classList.remove('hidden');
        mobileContainer.innerHTML = filteredJobs.map(job => renderMobileCard(job)).join('');
    }

    // Refresh detail panel if one is open
    if (activePanelJobId !== null) {
        refreshDetailPanel();
    }
}

// Update empty state message based on context
function updateEmptyState(noJobsExist) {
    const emptyState = document.getElementById('emptyState');

    if (noJobsExist) {
        // Scenario 1: No jobs in database at all
        emptyState.innerHTML = `
            <div class="bg-white rounded-xl shadow-lg p-12 text-center border border-gray-200">
                <svg class="w-24 h-24 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                </svg>
                <h3 class="text-2xl font-bold text-gray-900 mb-2">No Jobs Yet</h3>
                <p class="text-gray-600 mb-6">Start tracking your job applications by adding your first job.</p>
                <button onclick="toggleAddForm()" class="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-8 py-3 rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all shadow-md hover:shadow-lg font-medium">
                    Add Your First Job
                </button>
            </div>
        `;
    } else {
        // Scenario 2: Jobs exist but all are filtered out
        const activeFilterNames = Array.from(activeFilters).join(', ');
        emptyState.innerHTML = `
            <div class="bg-white rounded-xl shadow-lg p-12 text-center border border-gray-200">
                <svg class="w-24 h-24 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"></path>
                </svg>
                <h3 class="text-2xl font-bold text-gray-900 mb-2">No Jobs Match Current Filters</h3>
                <p class="text-gray-600 mb-4">All jobs are currently filtered out. Adjust your filters to see more jobs.</p>
                <div class="text-sm text-gray-500 mb-6">
                    <span class="font-semibold">Active filters:</span> ${activeFilterNames}
                </div>
                <button onclick="resetAllFilters()" class="bg-gradient-to-r from-gray-600 to-gray-700 text-white px-6 py-2 rounded-lg hover:from-gray-700 hover:to-gray-800 transition-all shadow-md hover:shadow-lg font-medium">
                    Show All Jobs
                </button>
            </div>
        `;
    }
}

// Reset all filters to show all jobs
function resetAllFilters() {
    activeFilters = new Set(['New', 'Applied', 'Interviewing', 'Offer', 'Rejected', 'Withdrawn']);

    // Update filter button states
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.add('filter-active');
        btn.classList.remove('filter-inactive');
    });

    // Re-display jobs
    filterAndDisplayJobs();
}

// Backup/Restore Functions

// Download backup
async function downloadBackup() {
    try {
        const response = await fetch('/api/backup');
        if (!response.ok) throw new Error('Failed to create backup');

        const data = await response.json();

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `jobscout_backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);

        showToast('Backup downloaded successfully', 'success');
    } catch (error) {
        showToast('Error creating backup: ' + error.message, 'error');
    }
}

// Restore from backup file
document.getElementById('restoreFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
        const text = await file.text();
        const data = JSON.parse(text);

        if (!confirm('This will replace ALL existing data. Are you sure?')) {
            e.target.value = ''; // Reset file input
            return;
        }

        const response = await fetch('/api/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Restore failed');
        }

        showToast('Data restored! Check Settings to verify your API key is configured.', 'success');
        await loadJobs();
        // Refresh API key status
        await checkAPIKeyStatus();
    } catch (error) {
        showToast('Error restoring backup: ' + error.message, 'error');
    }

    e.target.value = ''; // Reset file input
});

// Clear all data with humorous confirmation
function confirmClearData() {
    const modal = document.createElement('div');
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
        <div class="modal-content max-w-md" onclick="event.stopPropagation()">
            <div class="p-6">
                <h3 class="text-xl font-bold text-red-900 mb-4">⚠️ Nuclear Option</h3>
                <p class="text-gray-700 mb-4">
                    This will permanently delete ALL your job applications and resume data.
                    Like, really gone. Forever. Poof. 💨
                </p>
                <p class="text-gray-700 mb-4 font-semibold">
                    Type exactly: <code class="bg-gray-100 px-2 py-1 rounded">Kill it with fire!</code>
                </p>
                <input type="text" id="clearConfirmation"
                    class="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4"
                    placeholder="Type the phrase above...">
                <div class="flex gap-3">
                    <button onclick="this.closest('.modal-backdrop').remove()"
                        class="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300">
                        Cancel (Wise Choice)
                    </button>
                    <button onclick="executeClearData()"
                        class="flex-1 bg-red-600 text-white py-2 rounded-lg hover:bg-red-700">
                        🔥 Do It
                    </button>
                </div>
            </div>
        </div>
    `;
    modal.onclick = () => modal.remove();
    document.body.appendChild(modal);
}

async function executeClearData() {
    const input = document.getElementById('clearConfirmation').value;
    const requiredPhrase = 'Kill it with fire!';

    if (input !== requiredPhrase) {
        showToast('Incorrect confirmation phrase. Check your spelling and punctuation!', 'error');
        return;
    }

    try {
        const response = await fetch('/api/clear', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ confirmation: requiredPhrase })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Clear failed');
        }

        document.querySelector('.modal-backdrop').remove();
        showToast('All data has been cleared 🔥', 'success');

        // Reset resume state
        resumeUpdatedAt = null;
        await fetchResumeTimestamp();

        // Reset chat state
        chatMessages = [];
        conversationHistory = [];
        document.getElementById('chatMessages').innerHTML = '';

        await loadJobs();
    } catch (error) {
        showToast('Error clearing data: ' + error.message, 'error');
    }
}

// Close panels on ESC key (chat first, then detail)
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (isChatOpen) {
            closeChatPanel();
        } else if (activePanelJobId !== null) {
            closeDetailPanel();
        }
    }
});

// Close detail panel when clicking outside it
document.addEventListener('click', (e) => {
    if (activePanelJobId !== null) {
        const panel = document.getElementById('detailPanel');
        if (panel.contains(e.target)) return;
        if (e.target.closest('tr[id^="main-row-"]')) return;
        if (e.target.closest('.modal-backdrop')) return;
        if (e.target.closest('.modal-content')) return;
        if (e.target.closest('#chatPanel')) return;
        if (e.target.closest('#chatToggleBtn')) return;
        closeDetailPanel();
    }
});

// Load jobs on page load
loadJobs();
