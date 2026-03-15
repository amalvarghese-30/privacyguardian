// Dashboard functionality

// Initialize dashboard
document.addEventListener('DOMContentLoaded', async () => {
    if (!window.location.pathname.includes('dashboard')) return;

    try {
        await loadDashboardStats();
        await loadDataLocations();
        await loadRecentActivity();
        await loadPendingRequests();
        await loadEnhancedComplianceScore();
    } catch (error) {
        console.error('Error loading dashboard:', error);
        showError('Failed to load dashboard data');
    }
});

// Load stats cards
async function loadDashboardStats() {
    const statsContainer = document.getElementById('stats-container');
    if (!statsContainer) return;

    try {
        const stats = await api.getStats();

        statsContainer.innerHTML = `
            <div class="stat-card">
                <div class="stat-content">
                    <h3>Total Users</h3>
                    <div class="stat-value">${stats.totalUsers}</div>
                </div>
                <div class="stat-icon">👥</div>
            </div>
            <div class="stat-card">
                <div class="stat-content">
                    <h3>Pending Requests</h3>
                    <div class="stat-value">${stats.pendingRequests}</div>
                </div>
                <div class="stat-icon">⏳</div>
            </div>
            <div class="stat-card">
                <div class="stat-content">
                    <h3>Data Locations</h3>
                    <div class="stat-value">${stats.dataLocations}</div>
                </div>
                <div class="stat-icon">📍</div>
            </div>
            <div class="stat-card">
                <div class="stat-content">
                    <h3>Compliance Score</h3>
                    <div class="stat-value">${stats.complianceScore}%</div>
                </div>
                <div class="stat-icon">✓</div>
            </div>
        `;

        // Update sidebar compliance score
        const sidebarScore = document.getElementById('sidebar-score');
        if (sidebarScore) {
            sidebarScore.textContent = `${stats.complianceScore}%`;
        }

    } catch (error) {
        statsContainer.innerHTML = `
            <div class="card">
                <p class="text-danger">Error loading stats: ${error.message}</p>
            </div>
        `;
    }
}

// Load data locations
async function loadDataLocations() {
    const locationsCard = document.getElementById('locations-card');
    if (!locationsCard) return;

    try {
        const locations = await api.getDataLocations();

        let html = '<h3>📍 Data Locations</h3><div style="margin-top: 1rem;">';

        locations.forEach(loc => {
            html += `
                <div style="display: flex; justify-content: space-between; padding: 0.75rem 0; border-bottom: 1px solid var(--border-color);">
                    <div>
                        <strong>${loc.system}</strong>
                        <div style="font-size: 0.875rem; color: var(--text-secondary);">${loc.type}</div>
                    </div>
                    <div>
                        <span class="badge badge-${loc.status === 'active' ? 'success' : 'danger'}">${loc.status}</span>
                        <span style="margin-left: 1rem;">${loc.records} records</span>
                    </div>
                </div>
            `;
        });

        html += '</div>';
        locationsCard.innerHTML = html;
    } catch (error) {
        locationsCard.innerHTML = `
            <h3>📍 Data Locations</h3>
            <p class="text-danger">Error loading locations: ${error.message}</p>
        `;
    }
}

// Load recent activity
async function loadRecentActivity() {
    const activityCard = document.getElementById('activity-card');
    if (!activityCard) return;

    try {
        const activities = await api.getRecentActivity();

        let html = '<h3>🔄 Recent Activity</h3><div style="margin-top: 1rem;">';

        activities.slice(0, 5).forEach(act => {
            const date = new Date(act.timestamp);
            const timeStr = date.toLocaleTimeString();

            let statusClass = 'badge-info';
            if (act.status === 'completed') statusClass = 'badge-success';
            if (act.status === 'pending') statusClass = 'badge-warning';

            html += `
                <div style="display: flex; justify-content: space-between; padding: 0.75rem 0; border-bottom: 1px solid var(--border-color);">
                    <div>
                        <div style="font-weight: 500;">${act.userEmail}</div>
                        <div style="font-size: 0.875rem; color: var(--text-secondary);">
                            Action: ${act.requestType}
                        </div>
                    </div>
                    <div style="text-align: right;">
                        <span class="badge ${statusClass}">${act.status}</span>
                        <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.25rem;">
                            ${timeStr}
                        </div>
                    </div>
                </div>
            `;
        });

        html += '</div>';
        activityCard.innerHTML = html;
    } catch (error) {
        activityCard.innerHTML = `
            <h3>🔄 Recent Activity</h3>
            <p class="text-danger">Error loading activity: ${error.message}</p>
        `;
    }
}

// Load pending requests
async function loadPendingRequests() {
    const pendingCard = document.getElementById('pending-card');
    if (!pendingCard) return;

    try {
        const data = await api.getPendingDeletions();
        const requests = data.requests || [];

        let html = '<h3>⏳ Pending Requests</h3><div style="margin-top: 1rem;">';

        if (requests.length === 0) {
            html += '<p class="text-secondary">No pending requests</p>';
        } else {
            requests.slice(0, 3).forEach(req => {
                html += `
                    <div style="padding: 0.75rem 0; border-bottom: 1px solid var(--border-color);">
                        <div style="display: flex; justify-content: space-between;">
                            <span style="font-weight: 500;">${req.user_name || req.userEmail || 'Unknown'}</span>
                            <span class="badge badge-warning">${req.request_type || 'unknown'}</span>
                        </div>
                        <div style="font-size: 0.875rem; color: var(--text-secondary); margin-top: 0.25rem;">
                            Submitted: ${new Date(req.created_at || req.submitted).toLocaleString()}
                        </div>
                    </div>
                `;
            });

            if (requests.length > 3) {
                html += `
                    <div style="margin-top: 1rem;">
                        <a href="/admin" class="btn btn-outline btn-sm">View all (${requests.length})</a>
                    </div>
                `;
            }
        }

        html += '</div>';
        pendingCard.innerHTML = html;
    } catch (error) {
        pendingCard.innerHTML = `
            <h3>⏳ Pending Requests</h3>
            <p class="text-danger">Error loading requests: ${error.message}</p>
        `;
    }
}

// Enhanced compliance score with animation
async function loadEnhancedComplianceScore() {
    const card = document.getElementById('compliance-card');
    if (!card) return;

    const user = auth.getCurrentUser();
    if (!user) return;

    try {
        const response = await fetch(`/api/compliance-score/${user.id}`);
        const data = await response.json();

        // Animate the score change
        animateScoreTo(data.score, data.breakdown, data.next_milestone);

    } catch (error) {
        console.error('Error loading enhanced score:', error);
        // Fallback to basic compliance card
        renderBasicComplianceCard();
    }
}

function animateScoreTo(targetScore, breakdown, milestone) {
    const scoreElement = document.getElementById('sidebar-score');
    if (!scoreElement) return;

    const currentScore = parseInt(scoreElement.textContent) || 0;
    const step = targetScore > currentScore ? 1 : -1;

    // Clear any existing animation
    if (window.scoreInterval) clearInterval(window.scoreInterval);

    let displayScore = currentScore;

    window.scoreInterval = setInterval(() => {
        if (displayScore === targetScore) {
            clearInterval(window.scoreInterval);

            // Show milestone notification
            if (milestone) {
                showMilestoneNotification(milestone);
            }
            return;
        }

        displayScore += step;
        scoreElement.textContent = displayScore + '%';

        // Update color based on score
        updateScoreColor(displayScore);

    }, 30);

    // Render the detailed breakdown
    renderScoreBreakdown(breakdown, targetScore);
}

function updateScoreColor(score) {
    const badge = document.querySelector('.compliance-badge');
    if (!badge) return;

    if (score >= 80) {
        badge.style.background = 'linear-gradient(135deg, #10b981, #059669)';
    } else if (score >= 60) {
        badge.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
    } else {
        badge.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
    }
}

function renderScoreBreakdown(breakdown, score) {
    const card = document.getElementById('compliance-card');
    if (!card) return;

    let breakdownHtml = '';
    if (breakdown && breakdown.length > 0) {
        breakdown.forEach(item => {
            const statusText = item.status === 'protected' ? '✓ Protected' : '⚠️ Present';
            const statusColor = item.color || (item.status === 'protected' ? '#10b981' : '#ef4444');

            breakdownHtml += `
                <div style="display: flex; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid #e5e7eb;">
                    <span>${item.field.charAt(0).toUpperCase() + item.field.slice(1)}</span>
                    <span style="color: ${statusColor};">${statusText}</span>
                </div>
            `;
        });
    }

    card.innerHTML = `
        <h3>Compliance Score</h3>
        <div style="font-size: 2.5rem; font-weight: bold; color: ${getScoreColor(score)}; text-align: center; margin: 1rem 0;">
            ${score}%
        </div>
        <div class="progress-container">
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${score}%"></div>
            </div>
        </div>
        ${breakdownHtml ? `
            <div style="margin-top: 1.5rem;">
                <h4 style="margin-bottom: 0.5rem; font-size: 0.875rem;">Risk Breakdown</h4>
                ${breakdownHtml}
            </div>
        ` : ''}
    `;
}

function renderBasicComplianceCard() {
    const card = document.getElementById('compliance-card');
    if (!card) return;

    const score = document.getElementById('sidebar-score')?.textContent || '85';

    card.innerHTML = `
        <h3>Compliance Score</h3>
        <div style="font-size: 2.5rem; font-weight: bold; color: ${getScoreColor(parseInt(score))}; text-align: center; margin: 1rem 0;">
            ${score}%
        </div>
        <div class="progress-container">
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${score}%"></div>
            </div>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 1rem;">
            <div style="text-align: center;">
                <div style="font-size: 1.5rem; font-weight: bold;">${score}%</div>
                <div style="font-size: 0.875rem; color: #6b7280;">Consent Rate</div>
            </div>
            <div style="text-align: center;">
                <div style="font-size: 1.5rem; font-weight: bold;">5</div>
                <div style="font-size: 0.875rem; color: #6b7280;">Active Systems</div>
            </div>
        </div>
    `;
}

function getScoreColor(score) {
    if (score >= 80) return '#059669';
    if (score >= 60) return '#d97706';
    return '#dc2626';
}

function showMilestoneNotification(milestone) {
    const notification = document.createElement('div');
    notification.style.position = 'fixed';
    notification.style.bottom = '20px';
    notification.style.right = '20px';
    notification.style.background = 'linear-gradient(135deg, #2563eb, #1d4ed8)';
    notification.style.color = 'white';
    notification.style.padding = '1rem';
    notification.style.borderRadius = '0.5rem';
    notification.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.1)';
    notification.style.zIndex = '1000';
    notification.style.animation = 'slideIn 0.3s ease-out';
    notification.innerHTML = `
        <strong>🎯 Next Milestone</strong>
        <p style="margin-top: 0.5rem; font-size: 0.875rem;">${milestone.message || 'Keep going!'}</p>
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => notification.remove(), 300);
    }, 5000);
}

// Show error message
function showError(message) {
    console.error(message);
    const container = document.getElementById('messageContainer');
    if (container) {
        container.innerHTML = `
            <div style="background: #fee2e2; color: #dc2626; padding: 1rem; border-radius: 0.5rem; margin-bottom: 1rem;">
                Error: ${message}
            </div>
        `;
    }
}

// Refresh dashboard data
async function refreshDashboard() {
    await loadDashboardStats();
    await loadDataLocations();
    await loadRecentActivity();
    await loadPendingRequests();
    await loadEnhancedComplianceScore();
}

// Auto-refresh every 30 seconds
setInterval(refreshDashboard, 30000);

// Add CSS for notifications
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);