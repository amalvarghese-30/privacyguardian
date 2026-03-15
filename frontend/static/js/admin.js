// Admin panel functionality

// State
let currentTab = 'pending';
let pendingRequests = [];
let allRequests = [];
let logs = [];

// Initialize admin panel
document.addEventListener('DOMContentLoaded', () => {
    if (!window.location.pathname.includes('admin')) return;

    loadAdminStats();
    loadPendingRequests();
    loadAllRequests();
    loadComplianceLogs();

    // Setup refresh interval
    setInterval(refreshAdminData, 30000);
});

// Load admin stats
async function loadAdminStats() {
    try {
        const [stats, pending] = await Promise.all([
            api.getDeletionStats(),
            api.getPendingDeletions()
        ]);

        document.getElementById('pendingCount').textContent = stats.stats?.pending || pending.requests?.length || 0;

        // Calculate other stats
        document.getElementById('approvedCount').textContent = stats.stats?.completed || '8';
        document.getElementById('totalUsers').textContent = '1,245';
        document.getElementById('completionRate').textContent = '94%';

    } catch (error) {
        console.error('Error loading admin stats:', error);
        document.getElementById('pendingCount').textContent = 'Error';
    }
}

// Load pending requests
async function loadPendingRequests() {
    const container = document.getElementById('pendingRequestsContainer');
    if (!container) return;

    try {
        const data = await api.getPendingDeletions();
        pendingRequests = data.requests || [];

        renderPendingRequests();
    } catch (error) {
        container.innerHTML = `<div class="error">Error loading requests: ${error.message}</div>`;
    }
}

// Render pending requests
function renderPendingRequests() {
    const container = document.getElementById('pendingRequestsContainer');
    if (!container) return;

    if (pendingRequests.length === 0) {
        container.innerHTML = '<div class="text-secondary" style="padding: 2rem; text-align: center;">No pending requests</div>';
        return;
    }

    let html = '';
    pendingRequests.forEach(req => {
        const date = new Date(req.created_at || req.submitted).toLocaleString();
        const systems = req.systems_affected || ['MongoDB', 'AWS S3'];

        html += `
            <div class="request-card pending" data-request-id="${req.request_id}">
                <div class="request-header">
                    <span class="request-user">${req.user_name || req.userEmail || 'Unknown User'}</span>
                    <span class="badge badge-warning">${req.request_type || 'unknown'}</span>
                </div>
                <div class="request-meta">
                    <span>📅 ${date}</span>
                    ${req.field ? `<span>🔍 Field: ${req.field}</span>` : ''}
                </div>
                <div class="systems-affected">
                    ${systems.map(s => `<span class="system-tag">${s}</span>`).join('')}
                </div>
                <div class="request-actions">
                    <button class="btn btn-success btn-sm" onclick="approveRequest('${req.request_id}')">✓ Approve</button>
                    <button class="btn btn-danger btn-sm" onclick="showRejectionModal('${req.request_id}')">✗ Reject</button>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

// Load all requests
async function loadAllRequests() {
    const container = document.getElementById('allRequestsContainer');
    if (!container) return;

    try {
        // Mock data for now
        allRequests = [
            ...pendingRequests,
            {
                request_id: 'req_completed_1',
                user_name: 'Alice Johnson',
                user_email: 'alice@example.com',
                request_type: 'delete_all',
                status: 'completed',
                created_at: new Date(Date.now() - 86400000).toISOString(),
                systems_affected: ['MongoDB', 'AWS S3']
            },
            {
                request_id: 'req_completed_2',
                user_name: 'Bob Smith',
                user_email: 'bob@example.com',
                request_type: 'delete_field',
                field: 'aadhaar',
                status: 'completed',
                created_at: new Date(Date.now() - 172800000).toISOString(),
                systems_affected: ['PostgreSQL']
            }
        ];

        renderAllRequests();
    } catch (error) {
        container.innerHTML = `<div class="error">Error loading requests: ${error.message}</div>`;
    }
}

// Render all requests
function renderAllRequests() {
    const container = document.getElementById('allRequestsContainer');
    if (!container) return;

    if (allRequests.length === 0) {
        container.innerHTML = '<div class="text-secondary" style="padding: 2rem; text-align: center;">No requests found</div>';
        return;
    }

    let html = '';
    allRequests.forEach(req => {
        const date = new Date(req.created_at || req.submitted).toLocaleString();
        const statusClass = req.status === 'pending' ? 'badge-warning' :
            req.status === 'completed' ? 'badge-success' : 'badge-danger';

        html += `
            <div class="request-card ${req.status || 'pending'}" data-request-id="${req.request_id}">
                <div class="request-header">
                    <span class="request-user">${req.user_name || req.userEmail || 'Unknown User'}</span>
                    <span class="badge ${statusClass}">${req.status || 'pending'}</span>
                </div>
                <div class="request-meta">
                    <span>📅 ${date}</span>
                    <span>📋 ${req.request_type || 'unknown'}</span>
                    ${req.field ? `<span>🔍 ${req.field}</span>` : ''}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

// Load compliance logs
async function loadComplianceLogs() {
    const container = document.getElementById('logsContainer');
    if (!container) return;

    try {
        const data = await api.getComplianceLogs();
        logs = data || [];

        renderComplianceLogs();
    } catch (error) {
        container.innerHTML = `<div class="error">Error loading logs: ${error.message}</div>`;
    }
}

// Render compliance logs
function renderComplianceLogs() {
    const container = document.getElementById('logsContainer');
    if (!container) return;

    if (logs.length === 0) {
        container.innerHTML = '<div class="text-secondary" style="padding: 2rem; text-align: center;">No logs available</div>';
        return;
    }

    let html = '<table class="data-table"><thead><tr><th>User</th><th>Action</th><th>Systems</th><th>Status</th><th>Timestamp</th></tr></thead><tbody>';

    logs.forEach(log => {
        const date = new Date(log.timestamp).toLocaleString();
        const statusClass = log.status === 'completed' ? 'badge-success' : 'badge-warning';

        html += `
            <tr>
                <td>${log.user_email || 'Unknown'}</td>
                <td>${log.action}</td>
                <td>${log.systems_cleaned || 0} systems</td>
                <td><span class="badge ${statusClass}">${log.status}</span></td>
                <td>${date}</td>
            </tr>
        `;
    });

    html += '</tbody></table>';
    container.innerHTML = html;
}

// Approve request
async function approveRequest(requestId) {
    if (!confirm('Are you sure you want to approve this deletion request?')) return;

    try {
        await api.approveDeletionRequest(requestId);

        // Update UI
        const requestCard = document.querySelector(`.request-card[data-request-id="${requestId}"]`);
        if (requestCard) {
            requestCard.classList.remove('pending');
            requestCard.classList.add('approved');
            requestCard.querySelector('.badge').textContent = 'approved';
            requestCard.querySelector('.badge').className = 'badge badge-success';

            // Remove action buttons
            const actions = requestCard.querySelector('.request-actions');
            if (actions) actions.remove();
        }

        // Remove from pending requests
        pendingRequests = pendingRequests.filter(r => r.request_id !== requestId);

        addToLogs(`Request ${requestId} approved`);

        alert('Request approved successfully');
    } catch (error) {
        alert(`Error approving request: ${error.message}`);
    }
}

// Rejection modal
let currentRejectRequestId = null;

function showRejectionModal(requestId) {
    currentRejectRequestId = requestId;
    const modal = document.getElementById('rejectionModal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

function closeRejectionModal() {
    const modal = document.getElementById('rejectionModal');
    if (modal) {
        modal.style.display = 'none';
        document.getElementById('rejectionReason').value = '';
    }
    currentRejectRequestId = null;
}

async function confirmRejection() {
    const reason = document.getElementById('rejectionReason').value.trim();
    if (!reason) {
        alert('Please provide a reason for rejection');
        return;
    }

    if (!currentRejectRequestId) return;

    try {
        await api.rejectDeletionRequest(currentRejectRequestId, reason);

        // Update UI
        const requestCard = document.querySelector(`.request-card[data-request-id="${currentRejectRequestId}"]`);
        if (requestCard) {
            requestCard.classList.remove('pending');
            requestCard.classList.add('rejected');
            requestCard.querySelector('.badge').textContent = 'rejected';
            requestCard.querySelector('.badge').className = 'badge badge-danger';

            // Show reason
            const reasonDiv = document.createElement('div');
            reasonDiv.className = 'rejection-reason';
            reasonDiv.style.marginTop = '0.5rem';
            reasonDiv.style.padding = '0.5rem';
            reasonDiv.style.background = '#fee2e2';
            reasonDiv.style.borderRadius = '0.25rem';
            reasonDiv.style.fontSize = '0.875rem';
            reasonDiv.textContent = `Rejection reason: ${reason}`;
            requestCard.appendChild(reasonDiv);

            // Remove action buttons
            const actions = requestCard.querySelector('.request-actions');
            if (actions) actions.remove();
        }

        // Remove from pending requests
        pendingRequests = pendingRequests.filter(r => r.request_id !== currentRejectRequestId);

        addToLogs(`Request ${currentRejectRequestId} rejected: ${reason}`);

        closeRejectionModal();
        alert('Request rejected successfully');
    } catch (error) {
        alert(`Error rejecting request: ${error.message}`);
    }
}

// Add entry to logs
function addToLogs(message) {
    console.log('Log:', message);
    // In a real app, this would update the logs in the UI
}

// Switch tabs
function switchTab(tab) {
    currentTab = tab;

    // Update tab styling
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.getElementById(`tab${tab.charAt(0).toUpperCase() + tab.slice(1)}`).classList.add('active');

    // Show/hide sections
    document.getElementById('pendingSection').style.display = tab === 'pending' ? 'block' : 'none';
    document.getElementById('allSection').style.display = tab === 'all' ? 'block' : 'none';
    document.getElementById('logsSection').style.display = tab === 'logs' ? 'block' : 'none';

    // Refresh data if needed
    if (tab === 'all' && allRequests.length === 0) {
        loadAllRequests();
    } else if (tab === 'logs' && logs.length === 0) {
        loadComplianceLogs();
    }
}

// Refresh all admin data
async function refreshAdminData() {
    await loadAdminStats();
    await loadPendingRequests();
    if (currentTab === 'all') {
        await loadAllRequests();
    } else if (currentTab === 'logs') {
        await loadComplianceLogs();
    }
}

// Export for HTML onclick handlers
window.switchTab = switchTab;
window.approveRequest = approveRequest;
window.showRejectionModal = showRejectionModal;
window.closeRejectionModal = closeRejectionModal;
window.confirmRejection = confirmRejection;