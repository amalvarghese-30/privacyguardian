// Authentication and session management

// Check if user is logged in
function checkAuth() {
    const userStr = sessionStorage.getItem('user');
    if (!userStr) {
        const currentPath = window.location.pathname;
        if (!currentPath.includes('login') && !currentPath.includes('register')) {
            window.location.href = '/login';
            return false;
        }
    }
    return true;
}

// Login function
async function login(email, password) {
    try {
        const response = await api.login(email, password);

        // Store user data in sessionStorage
        sessionStorage.setItem('user', JSON.stringify({
            id: response.user_id,
            name: response.name,
            email: response.email,
            token: response.access_token
        }));

        // Update UI if needed
        updateUserInfo();

        return { success: true, data: response };
    } catch (error) {
        console.error('Login failed:', error);
        return { success: false, error: error.message };
    }
}

// Register function
async function register(name, email, password) {
    try {
        const response = await api.register({ name, email, password });

        // Store user data in sessionStorage
        sessionStorage.setItem('user', JSON.stringify({
            id: response.user_id,
            name: response.name,
            email: response.email,
            token: response.access_token
        }));

        updateUserInfo();

        return { success: true, data: response };
    } catch (error) {
        console.error('Registration failed:', error);
        return { success: false, error: error.message };
    }
}

// Logout function
async function logout() {
    try {
        await api.logout();
    } catch (error) {
        console.error('Logout error:', error);
    } finally {
        // Clear session storage regardless of API response
        sessionStorage.removeItem('user');
        window.location.href = '/login';
    }
}

// Get current user
function getCurrentUser() {
    const userStr = sessionStorage.getItem('user');
    if (!userStr) return null;

    try {
        return JSON.parse(userStr);
    } catch {
        return null;
    }
}

// Update user info in UI
function updateUserInfo() {
    const user = getCurrentUser();
    if (!user) return;

    // Update all elements with user info
    const userNameElements = document.querySelectorAll('#userName, #topBarUserName');
    userNameElements.forEach(el => {
        if (el) el.textContent = user.name || 'User';
    });

    // Update avatar with first letter of name
    const avatarElements = document.querySelectorAll('.avatar');
    avatarElements.forEach(el => {
        if (el && user.name) {
            el.textContent = user.name.charAt(0).toUpperCase();
        }
    });
}

// Show message in container
function showMessage(message, type = 'error') {
    const container = document.getElementById('messageContainer');
    if (container) {
        const bgColor = type === 'error' ? '#fee2e2' : type === 'success' ? '#d1fae5' : '#dbeafe';
        const textColor = type === 'error' ? '#dc2626' : type === 'success' ? '#059669' : '#1e40af';

        container.innerHTML = `
            <div style="background: ${bgColor}; color: ${textColor}; padding: 1rem; border-radius: 0.5rem; margin-bottom: 1rem;">
                ${message}
            </div>
        `;

        setTimeout(() => {
            container.innerHTML = '';
        }, 5000);
    }
}

// Setup auth on page load
document.addEventListener('DOMContentLoaded', () => {
    // Check authentication unless on login or register page
    const currentPath = window.location.pathname;
    if (!currentPath.includes('login') && !currentPath.includes('register')) {
        if (!checkAuth()) return;
    }

    // Update user info
    updateUserInfo();

    // Setup logout button if it exists
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            logout();
        });
    }

    // Setup login form if it exists
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const errorEl = document.getElementById('loginError');
            const submitBtn = loginForm.querySelector('button[type="submit"]');

            // Disable button and show loading
            submitBtn.disabled = true;
            submitBtn.textContent = 'Logging in...';

            const result = await login(email, password);

            if (result.success) {
                showMessage('Login successful! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = '/dashboard';
                }, 1500);
            } else {
                // Show error
                if (errorEl) {
                    errorEl.textContent = result.error || 'Login failed. Please try again.';
                    errorEl.style.display = 'block';
                } else {
                    showMessage(result.error || 'Login failed', 'error');
                }

                // Re-enable button
                submitBtn.disabled = false;
                submitBtn.textContent = 'Login';
            }
        });
    }

    // Setup register form if it exists
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const name = document.getElementById('name').value;
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const confirmPassword = document.getElementById('confirmPassword').value;
            const errorEl = document.getElementById('registerError');
            const submitBtn = registerForm.querySelector('button[type="submit"]');

            // Validate passwords match
            if (password !== confirmPassword) {
                if (errorEl) {
                    errorEl.textContent = 'Passwords do not match';
                    errorEl.style.display = 'block';
                } else {
                    showMessage('Passwords do not match', 'error');
                }
                return;
            }

            // Disable button and show loading
            submitBtn.disabled = true;
            submitBtn.textContent = 'Creating account...';

            const result = await register(name, email, password);

            if (result.success) {
                showMessage('Registration successful! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = '/dashboard';
                }, 1500);
            } else {
                // Show error
                if (errorEl) {
                    errorEl.textContent = result.error || 'Registration failed. Please try again.';
                    errorEl.style.display = 'block';
                } else {
                    showMessage(result.error || 'Registration failed', 'error');
                }

                // Re-enable button
                submitBtn.disabled = false;
                submitBtn.textContent = 'Register';
            }
        });
    }
});

// Export functions for use in other files
window.auth = {
    login,
    register,
    logout,
    getCurrentUser,
    checkAuth,
    updateUserInfo,
    showMessage
};