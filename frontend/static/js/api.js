// API Configuration
const API_BASE_URL = '';  // Empty for same-origin requests with Flask

// API Service class to handle all backend calls
class ApiService {
    constructor() {
        this.baseUrl = API_BASE_URL;
    }

    // Generic request method with authentication
    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;

        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'same-origin'  // Include cookies for session auth
        };

        const mergedOptions = {
            ...defaultOptions,
            ...options,
            headers: {
                ...defaultOptions.headers,
                ...options.headers
            }
        };

        try {
            const response = await fetch(url, mergedOptions);

            // Handle 401 Unauthorized - redirect to login
            if (response.status === 401) {
                window.location.href = '/login';
                throw new Error('Session expired. Please login again.');
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || data.message || 'API request failed');
            }

            return data;
        } catch (error) {
            console.error(`API Error (${endpoint}):`, error);
            throw error;
        }
    }

    // Auth endpoints
    async login(email, password) {
        return this.request('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
    }

    async register(userData) {
        return this.request('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify(userData)
        });
    }

    async logout() {
        return this.request('/api/logout', {
            method: 'POST'
        });
    }

    // Dashboard stats
    async getStats() {
        return this.request('/api/stats');
    }

    async getDataLocations() {
        return this.request('/api/data-locations');
    }

    async getRecentActivity() {
        return this.request('/api/recent-activity');
    }

    async getPendingRequests() {
        return this.request('/api/pending-requests');
    }

    // User data endpoints
    async getUserData(userId) {
        return this.request(`/api/user/${userId}`);
    }

    async deleteUser() {
        return this.request('/api/delete-user', {
            method: 'POST'
        });
    }

    async deleteField(field) {
        return this.request('/api/delete-field', {
            method: 'POST',
            body: JSON.stringify({ field })
        });
    }

    // Admin endpoints
    async getComplianceLogs() {
        return this.request('/api/compliance-logs');
    }

    async getDeletionStats() {
        return this.request('/api/deletion-requests/stats');
    }

    async getPendingDeletions() {
        return this.request('/api/deletion-requests/pending');
    }

    async approveDeletionRequest(requestId) {
        return this.request(`/api/deletion-requests/${requestId}/approve`, {
            method: 'POST'
        });
    }

    async rejectDeletionRequest(requestId, reason) {
        return this.request(`/api/deletion-requests/${requestId}/reject?reason=${encodeURIComponent(reason)}`, {
            method: 'POST'
        });
    }

    async createDeletionRequest(data) {
        return this.request('/api/deletion-request', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async getUserRequests(userId) {
        return this.request(`/api/deletion-requests/user/${userId}`);
    }

    // PII endpoints
    async detectPII(value) {
        return this.request('/api/detect-pii', {
            method: 'POST',
            body: JSON.stringify({ value })
        });
    }

    // Chatbot
    async sendChatMessage(message) {
        return this.request('/api/chatbot', {
            method: 'POST',
            body: JSON.stringify({ message })
        });
    }

    // Data map
    async getDataMap(userId) {
        return this.request(`/api/data-map?user_id=${userId}`);
    }

    // Consents
    async getConsents(userId) {
        return this.request(`/api/consents?user_id=${userId}`);
    }

    async withdrawConsent(consentId, userId, reason) {
        return this.request('/api/withdraw-consent', {
            method: 'POST',
            body: JSON.stringify({ consent_id: consentId, user_id: userId, reason })
        });
    }

    // Compliance score
    async getComplianceScore(userId) {
        return this.request(`/api/compliance-score/${userId}`);
    }

    // PII Flow Simulation
    async simulatePIIFlow(userId, piiType) {
        return this.request('/api/pii-flow/simulate', {
            method: 'POST',
            body: JSON.stringify({ user_id: userId, pii_type: piiType })
        });
    }
}

// Create global API instance
const api = new ApiService();

// Export for use in other files
window.api = api;