// Consent management functionality

let consents = [];
let currentWithdrawId = null;

// Initialize consent page
document.addEventListener('DOMContentLoaded', () => {
    if (!window.location.pathname.includes('consent')) return;

    loadConsents();
    loadConsentHistory();
});

// Load consents
async function loadConsents() {
    const container = document.getElementById('consentsContainer');
    if (!container) return;

    try {
        const user = auth.getCurrentUser();
        if (!user) return;

        const data = await api.getConsents(user.id);
        consents = data || getMockConsents();

        renderConsents();
        updateStats();
    } catch (error) {
        console.error('Error loading consents:', error);
        // Use mock data as fallback
        consents = getMockConsents();
        renderConsents();
        updateStats();
    }
}

// Get mock consents
function getMockConsents() {
    return [
        {
            id: 'consent_001',
            title: 'Marketing Communications',
            description: 'Allow us to send you marketing emails about new features and promotions. You can unsubscribe at any time.',
            status: 'active',
            grantedDate: '2024-03-01T10:30:00Z',
            expiryDate: '2025-03-01T10:30:00Z',
            purposes: ['marketing', 'newsletters'],
            dataUsed: ['email', 'name'],
            thirdPartySharing: false
        },
        {
            id: 'consent_002',
            title: 'Analytics & Improvements',
            description: 'Help us improve our services by allowing us to collect anonymous usage data and analytics.',
            status: 'active',
            grantedDate: '2024-03-01T10:30:00Z',
            expiryDate: null,
            purposes: ['analytics', 'improvements'],
            dataUsed: ['usage data', 'device info'],
            thirdPartySharing: true
        },
        {
            id: 'consent_003',
            title: 'Third-Party Data Sharing',
            description: 'Allow us to share your data with trusted partners for personalized services.',
            status: 'inactive',
            grantedDate: '2024-02-15T10:30:00Z',
            expiryDate: '2024-03-15T10:30:00Z',
            purposes: ['personalization', 'partners'],
            dataUsed: ['preferences', 'behavior'],
            thirdPartySharing: true
        },
        {
            id: 'consent_004',
            title: 'Location Services',
            description: 'Allow us to use your location to provide location-based features and recommendations.',
            status: 'pending',
            grantedDate: null,
            expiryDate: null,
            purposes: ['location-based services'],
            dataUsed: ['location'],
            thirdPartySharing: false
        }
    ];
}

// Render consents
function renderConsents() {
    const container = document.getElementById('consentsContainer');
    if (!container) return;

    if (consents.length === 0) {
        container.innerHTML = '<div class="text-secondary" style="padding: 2rem; text-align: center;">No consents found</div>';
        return;
    }

    let html = '';
    consents.forEach(consent => {
        const statusClass = consent.status === 'active' ? 'status-active' :
            consent.status === 'inactive' ? 'status-inactive' : 'status-pending';

        const grantedDate = consent.grantedDate ? new Date(consent.grantedDate).toLocaleDateString() : 'Not granted';
        const expiryDate = consent.expiryDate ? new Date(consent.expiryDate).toLocaleDateString() : 'No expiry';

        html += `
            <div class="consent-card" data-consent-id="${consent.id}">
                <div class="consent-header">
                    <span class="consent-title">${consent.title}</span>
                    <span class="consent-status ${statusClass}">${consent.status}</span>
                </div>
                <div class="consent-description">${consent.description}</div>
                <div class="consent-meta">
                    <span>📅 Granted: ${grantedDate}</span>
                    <span>⏰ Expires: ${expiryDate}</span>
                    <span>🔒 ${consent.thirdPartySharing ? 'Third-party sharing' : 'No third-party sharing'}</span>
                </div>
                <div style="margin-bottom: 15px;">
                    <strong>Purposes:</strong>
                    ${consent.purposes.map(p => `<span class="purpose-tag">${p}</span>`).join('')}
                </div>
                <div style="margin-bottom: 15px;">
                    <strong>Data used:</strong>
                    ${consent.dataUsed.map(d => `<span class="purpose-tag">${d}</span>`).join('')}
                </div>
                <div class="consent-actions">
                    ${renderConsentActions(consent)}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

// Render consent-specific actions
function renderConsentActions(consent) {
    if (consent.status === 'pending') {
        return `
            <button class="btn btn-success" onclick="handleConsent('${consent.id}', 'approve')">✓ Approve</button>
            <button class="btn btn-danger" onclick="handleConsent('${consent.id}', 'reject')">✗ Reject</button>
        `;
    } else if (consent.status === 'active') {
        return `
            <label class="toggle-switch">
                <input type="checkbox" checked onchange="toggleConsent('${consent.id}', this.checked)">
                <span class="toggle-slider"></span>
            </label>
            <button class="btn btn-danger btn-sm" onclick="showWithdrawalModal('${consent.id}')">Withdraw</button>
        `;
    } else {
        return `
            <label class="toggle-switch">
                <input type="checkbox" onchange="toggleConsent('${consent.id}', this.checked)">
                <span class="toggle-slider"></span>
            </label>
            <button class="btn btn-primary btn-sm" onclick="reactivateConsent('${consent.id}')">Reactivate</button>
        `;
    }
}

// Update stats
function updateStats() {
    const active = consents.filter(c => c.status === 'active').length;
    const pending = consents.filter(c => c.status === 'pending').length;

    document.getElementById('activeConsents').textContent = active;
    document.getElementById('pendingWithdrawals').textContent = pending;
    document.getElementById('totalConsents').textContent = consents.length;
}

// Load consent history
async function loadConsentHistory() {
    const container = document.getElementById('consentHistoryContainer');
    if (!container) return;

    // Mock history data
    const history = [
        {
            action: 'Consent Granted',
            consent: 'Marketing Communications',
            date: new Date(Date.now() - 86400000 * 2),
            ip: '192.168.1.1'
        },
        {
            action: 'Consent Withdrawn',
            consent: 'Third-Party Sharing',
            date: new Date(Date.now() - 86400000 * 5),
            ip: '192.168.1.1'
        },
        {
            action: 'Consent Updated',
            consent: 'Analytics',
            date: new Date(Date.now() - 86400000 * 10),
            ip: '192.168.1.1'
        }
    ];

    let html = '';
    history.forEach(item => {
        html += `
            <div class="history-item">
                <div>
                    <span style="font-weight: 500;">${item.action}</span> - ${item.consent}
                </div>
                <div style="color: #94a3b8;">
                    ${item.date.toLocaleDateString()} ${item.date.toLocaleTimeString()}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

// Handle consent approval/rejection
async function handleConsent(consentId, action) {
    const consent = consents.find(c => c.id === consentId);
    if (!consent) return;

    try {
        if (action === 'approve') {
            consent.status = 'active';
            consent.grantedDate = new Date().toISOString();
            showMessage('Consent approved successfully', 'success');
        } else {
            consent.status = 'inactive';
            showMessage('Consent rejected', 'info');
        }

        renderConsents();
        updateStats();
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    }
}

// Toggle consent
async function toggleConsent(consentId, checked) {
    const consent = consents.find(c => c.id === consentId);
    if (!consent) return;

    try {
        consent.status = checked ? 'active' : 'inactive';
        showMessage(`Consent ${checked ? 'activated' : 'deactivated'}`, 'success');

        renderConsents();
        updateStats();
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    }
}

// Withdrawal modal
function showWithdrawalModal(consentId) {
    currentWithdrawId = consentId;
    const modal = document.getElementById('withdrawalModal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

function closeWithdrawalModal() {
    const modal = document.getElementById('withdrawalModal');
    if (modal) {
        modal.style.display = 'none';
        document.getElementById('withdrawalReason').value = '';
    }
    currentWithdrawId = null;
}

async function confirmWithdrawal() {
    if (!currentWithdrawId) return;

    const reason = document.getElementById('withdrawalReason').value.trim();
    const user = auth.getCurrentUser();

    try {
        // Call API to withdraw consent
        if (user) {
            await api.withdrawConsent(currentWithdrawId, user.id, reason);
        }

        const consent = consents.find(c => c.id === currentWithdrawId);
        if (consent) {
            consent.status = 'inactive';
            showMessage('Consent withdrawn successfully', 'warning');

            renderConsents();
            updateStats();
        }

        closeWithdrawalModal();
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    }
}

// Reactivate consent
async function reactivateConsent(consentId) {
    const consent = consents.find(c => c.id === consentId);
    if (!consent) return;

    try {
        consent.status = 'active';
        consent.grantedDate = new Date().toISOString();
        showMessage('Consent reactivated', 'success');

        renderConsents();
        updateStats();
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    }
}

// Show message
function showMessage(message, type = 'info') {
    const messageDiv = document.getElementById('messageContainer');
    if (!messageDiv) return;

    const typeColors = {
        info: 'var(--primary-color)',
        success: 'var(--success-color)',
        error: 'var(--danger-color)',
        warning: 'var(--warning-color)'
    };

    messageDiv.innerHTML = `
        <div style="padding: 1rem; background: ${typeColors[type]}10; border-left: 4px solid ${typeColors[type]}; border-radius: 0.5rem; margin-bottom: 1rem;">
            ${message}
        </div>
    `;

    setTimeout(() => {
        messageDiv.innerHTML = '';
    }, 3000);
}

// Export for HTML onclick handlers
window.handleConsent = handleConsent;
window.toggleConsent = toggleConsent;
window.showWithdrawalModal = showWithdrawalModal;
window.closeWithdrawalModal = closeWithdrawalModal;
window.confirmWithdrawal = confirmWithdrawal;
window.reactivateConsent = reactivateConsent;