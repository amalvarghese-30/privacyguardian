// user-data.js - Enhanced with update functionality

let currentUserId = null;
let currentUserData = null;

// Load user data
async function loadUserData() {
    const user = auth.getCurrentUser();
    if (!user) return;

    currentUserId = user.id;

    try {
        const userData = await api.getUserData(currentUserId);
        currentUserData = userData;
        displayUserData(userData);
        updateFormFields(userData);
        loadUserRequests();
    } catch (error) {
        showMessage('Error loading user data: ' + error.message, 'error');
    }
}

// Display user data in the info cards
function displayUserData(userData) {
    const fields = [
        'name', 'email', 'phone', 'aadhaar', 'pan', 'address'
    ];

    fields.forEach(field => {
        const element = document.getElementById(`display${field.charAt(0).toUpperCase() + field.slice(1)}`);
        if (element) {
            let value = userData[field] || 'Not provided';
            // Mask sensitive data
            if (field === 'aadhaar' && value !== 'Not provided') {
                value = value.slice(0, 4) + ' ' + value.slice(4, 8) + ' ' + value.slice(8, 12);
            } else if (field === 'pan' && value !== 'Not provided') {
                value = value.slice(0, 2) + 'xxxx' + value.slice(-2);
            }
            element.textContent = value;
        }
    });
}

// Update form fields with current data
function updateFormFields(userData) {
    document.getElementById('updateName').value = userData.name || '';
    document.getElementById('updateEmail').value = userData.email || '';
    document.getElementById('updatePhone').value = userData.phone || '';
    document.getElementById('updateAddress').value = userData.address || '';
    updatePreview();
}

// Update live preview
function updatePreview() {
    const preview = document.getElementById('updatePreview');
    const userId = currentUserId || 'user_001';

    const data = {
        user_id: userId,
        name: document.getElementById('updateName').value,
        email: document.getElementById('updateEmail').value,
        phone: document.getElementById('updatePhone').value,
        address: document.getElementById('updateAddress').value
    };

    preview.textContent = JSON.stringify(data, null, 2);
}

// Update user function
async function updateUser() {
    const userId = currentUserId;

    const name = document.getElementById('updateName').value.trim();
    const email = document.getElementById('updateEmail').value.trim();
    const phone = document.getElementById('updatePhone').value.trim();
    const address = document.getElementById('updateAddress').value.trim();

    // Validate inputs
    if (email && !isValidEmail(email)) {
        showMessage('Please enter a valid email address', 'error');
        return;
    }

    if (phone && !isValidPhone(phone)) {
        showMessage('Please enter a valid phone number', 'error');
        return;
    }

    // Build request
    const requestBody = { user_id: userId };
    if (name) requestBody.name = name;
    if (email) requestBody.email = email;
    if (phone) requestBody.phone = phone;
    if (address) requestBody.address = address;

    // Show preview
    console.log('Updating with:', requestBody);

    if (!confirm('Are you sure you want to update your information?')) return;

    try {
        showMessage('Updating...', 'info');

        const response = await fetch(`${API_BASE_URL}/update-user`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();

        if (response.ok) {
            showMessage('✅ Information updated successfully!', 'success');
            await loadUserData(); // Refresh data
        } else {
            showMessage(`❌ Error: ${data.detail || 'Update failed'}`, 'error');
        }
    } catch (error) {
        showMessage(`❌ Error: ${error.message}`, 'error');
    }
}

// Reset form fields
function resetUpdateFields() {
    if (currentUserData) {
        document.getElementById('updateName').value = currentUserData.name || '';
        document.getElementById('updateEmail').value = currentUserData.email || '';
        document.getElementById('updatePhone').value = currentUserData.phone || '';
        document.getElementById('updateAddress').value = currentUserData.address || '';
        updatePreview();
        showMessage('Fields reset to current values', 'info');
    }
}

// Refresh user data
async function refreshUserData() {
    showMessage('Refreshing data...', 'info');
    await loadUserData();
}

// Validation helpers
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
    return /^(\+91|0)?[6-9]\d{9}$/.test(phone.replace(/\s/g, ''));
}

// Load user deletion requests
async function loadUserRequests() {
    const container = document.getElementById('userRequestsContainer');
    if (!container || !currentUserId) return;

    try {
        const data = await api.getUserRequests(currentUserId);
        const requests = data.requests || [];

        if (requests.length === 0) {
            container.innerHTML = '<p style="color: var(--text-secondary);">No active deletion requests</p>';
            return;
        }

        let html = '';
        requests.forEach(req => {
            const date = new Date(req.created_at).toLocaleString();
            const statusClass = req.status === 'completed' ? 'success' :
                req.status === 'pending' ? 'warning' : 'danger';

            html += `
                <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 8px; padding: 16px; margin-bottom: 12px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                        <span style="font-weight: 600;">Request #${req.request_id}</span>
                        <span class="badge" style="background: rgba(${statusClass === 'success' ? '16,185,129' : statusClass === 'warning' ? '245,158,11' : '239,68,68'},0.1); color: var(--accent-${statusClass}); padding: 4px 12px; border-radius: 20px;">
                            ${req.status}
                        </span>
                    </div>
                    <div style="color: var(--text-secondary); font-size: 0.875rem;">
                        Type: ${req.request_type === 'delete_all' ? 'Delete All Data' : `Delete ${req.field}`}<br>
                        Submitted: ${date}
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    } catch (error) {
        container.innerHTML = `<p style="color: var(--danger);">Error loading requests: ${error.message}</p>`;
    }
}

// Delete functions
function confirmDeleteAllData() {
    document.getElementById('deleteModal').classList.add('show');
}

function closeModal() {
    document.getElementById('deleteModal').classList.remove('show');
}

async function confirmDelete() {
    const deleteType = document.querySelector('input[name="deleteType"]:checked').value;
    closeModal();

    if (deleteType === 'all') {
        await deleteAllData();
    } else {
        // Delete sensitive fields
        const sensitiveFields = ['aadhaar', 'pan'];
        for (const field of sensitiveFields) {
            if (currentUserData && currentUserData[field]) {
                await deleteField(field);
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }
    }
}

async function deleteAllData() {
    if (!confirm('⚠️ Final warning: This will permanently delete ALL your data!')) return;

    try {
        const result = await api.deleteUser();
        if (result.status === 'processing') {
            showMessage('Deletion request submitted successfully', 'success');
            setTimeout(() => {
                alert('Your data deletion request has been processed. You will be logged out.');
                auth.logout();
            }, 2000);
        }
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    }
}

async function deleteField(field) {
    try {
        const result = await api.deleteField(field);
        if (result.status === 'processing') {
            showMessage(`Deletion request for ${field} submitted`, 'success');
        }
    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
    }
}

// Utility functions
function showMessage(message, type = 'info') {
    const container = document.getElementById('messageContainer');
    if (!container) return;

    const colors = {
        info: 'var(--accent-cyan)',
        success: 'var(--accent-green)',
        error: 'var(--danger)',
        warning: 'var(--warning)'
    };

    container.innerHTML = `
        <div style="background: ${colors[type]}10; border-left: 4px solid ${colors[type]}; padding: 12px; border-radius: 4px; margin-bottom: 16px;">
            ${message}
        </div>
    `;

    setTimeout(() => {
        container.innerHTML = '';
    }, 5000);
}

// Data map navigation
function showDataMap() {
    window.location.href = '/data-mapper';
}

function downloadData() {
    alert('Download functionality coming soon');
}

// Event listeners for live preview
document.addEventListener('DOMContentLoaded', () => {
    const inputs = ['updateName', 'updateEmail', 'updatePhone', 'updateAddress'];
    inputs.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', updatePreview);
        }
    });
});

// Make functions global
window.updateUser = updateUser;
window.resetUpdateFields = resetUpdateFields;
window.refreshUserData = refreshUserData;
window.confirmDeleteAllData = confirmDeleteAllData;
window.closeModal = closeModal;
window.confirmDelete = confirmDelete;
window.showDataMap = showDataMap;
window.downloadData = downloadData;
window.loadUserData = loadUserData;