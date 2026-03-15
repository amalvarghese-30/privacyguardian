// Chatbot functionality

let messageHistory = [];

// Initialize chatbot
document.addEventListener('DOMContentLoaded', () => {
    if (!window.location.pathname.includes('chatbot')) return;

    const chatInput = document.getElementById('chatInput');
    if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                sendMessage();
            }
        });
    }
});

// Send message
async function sendMessage() {
    const input = document.getElementById('chatInput');
    const sendButton = document.getElementById('sendButton');
    const message = input.value.trim();

    if (!message) return;

    // Clear input
    input.value = '';

    // Add user message to chat
    addMessage(message, 'user');

    // Disable input while processing
    input.disabled = true;
    sendButton.disabled = true;

    // Show typing indicator
    showTypingIndicator();

    try {
        // Send to API
        const response = await api.sendChatMessage(message);
        
        // Remove typing indicator
        hideTypingIndicator();

        // Process response
        await processBotResponse(response, message);
    } catch (error) {
        // Remove typing indicator
        hideTypingIndicator();
        
        // Show error message
        addMessage('Sorry, I encountered an error. Please try again.', 'bot');
        console.error('Chat error:', error);
    } finally {
        // Re-enable input
        input.disabled = false;
        sendButton.disabled = false;
        input.focus();
    }
}

// Add message to chat
function addMessage(text, sender, options = {}) {
    const chatMessages = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;

    let messageContent = `<div class="message-content">${text}`;

    // Add quick responses if provided
    if (options.quickResponses && options.quickResponses.length > 0) {
        messageContent += '<div class="quick-responses">';
        options.quickResponses.forEach(response => {
            messageContent += `<span class="quick-response" onclick="quickResponse('${response}')">${response}</span>`;
        });
        messageContent += '</div>';
    }

    // Add suggested actions if provided
    if (options.suggestedActions && options.suggestedActions.length > 0) {
        messageContent += '<div class="suggested-actions">';
        options.suggestedActions.forEach(action => {
            messageContent += `<span class="suggested-action" onclick="suggestAction('${action}')">${action}</span>`;
        });
        messageContent += '</div>';
    }

    messageContent += '</div>';
    messageDiv.innerHTML = messageContent;

    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Add to history
    messageHistory.push({ text, sender, timestamp: new Date() });
}

// Show typing indicator
function showTypingIndicator() {
    const chatMessages = document.getElementById('chatMessages');
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message bot';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `
        <div class="typing-indicator">
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
        </div>
    `;
    chatMessages.appendChild(typingDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Hide typing indicator
function hideTypingIndicator() {
    const typingIndicator = document.getElementById('typingIndicator');
    if (typingIndicator) {
        typingIndicator.remove();
    }
}

// Process bot response
async function processBotResponse(response, userMessage) {
    let botMessage = '';
    let quickResponses = [];
    let suggestedActions = [];

    switch (response.action) {
        case 'delete_all':
            botMessage = '✅ I\'ve initiated the deletion of all your personal data. This process may take a few minutes to complete across all systems.';
            suggestedActions = ['Check status', 'View data map', 'Get help'];
            break;

        case 'delete_field':
            botMessage = `✅ I've initiated the deletion of your ${response.field} data from all systems.`;
            suggestedActions = ['Check status', 'Delete another field', 'View remaining data'];
            break;

        case 'unknown':
            botMessage = '🤔 I\'m not sure I understand. Here are some things I can help you with:';
            suggestedActions = ['Delete all my data', 'Delete my Aadhaar', 'Check request status', 'View privacy score', 'Get help'];
            break;

        default:
            botMessage = response.message || 'How can I help you with your privacy today?';
    }

    // Check for specific keywords in user message
    const lowerMessage = userMessage.toLowerCase();
    
    if (lowerMessage.includes('status') || lowerMessage.includes('progress')) {
        botMessage = await getRequestStatus();
    } else if (lowerMessage.includes('help')) {
        botMessage = getHelpMessage();
    } else if (lowerMessage.includes('privacy score') || lowerMessage.includes('how protected')) {
        botMessage = getPrivacyScoreMessage();
    } else if (lowerMessage.includes('where') && (lowerMessage.includes('data') || lowerMessage.includes('stored'))) {
        botMessage = await getDataLocationsMessage();
    }

    addMessage(botMessage, 'bot', { quickResponses, suggestedActions });
}

// Get request status
async function getRequestStatus() {
    try {
        const user = auth.getCurrentUser();
        if (!user) return 'Please log in to check your request status.';

        const data = await api.getUserRequests(user.id);
        const requests = data.requests || [];

        if (requests.length === 0) {
            return 'You have no active deletion requests. Would you like to create one?';
        }

        let statusMessage = '📋 Here are your recent requests:\n\n';
        requests.slice(0, 3).forEach(req => {
            const date = new Date(req.created_at).toLocaleDateString();
            statusMessage += `• ${req.request_type}: ${req.status} (${date})\n`;
        });

        return statusMessage;
    } catch (error) {
        console.error('Error getting status:', error);
        return 'Sorry, I couldn\'t fetch your request status right now.';
    }
}

// Get help message
function getHelpMessage() {
    return `
Here's what I can help you with:

🔹 <strong>Data Deletion</strong> - "Delete all my data" or "Delete my Aadhaar"
🔹 <strong>Check Status</strong> - "What's the status of my requests?"
🔹 <strong>Privacy Score</strong> - "How protected am I?"
🔹 <strong>Data Locations</strong> - "Where is my data stored?"
🔹 <strong>Consent Management</strong> - "Manage my consents"

Just type what you want to do, and I'll help you out!
    `;
}

// Get privacy score message
function getPrivacyScoreMessage() {
    return `
🛡️ <strong>Your Privacy Score: 85%</strong>

Here's a breakdown:
✅ Email protected: 90%
✅ Phone number protected: 85%
⚠️ Aadhaar visible: 70%
✅ PAN protected: 92%

Would you like to improve your score by removing sensitive data?
    `;
}

// Get data locations message
async function getDataLocationsMessage() {
    try {
        const locations = await api.getDataLocations();
        
        let message = '📍 Your data is stored in the following locations:\n\n';
        locations.forEach(loc => {
            message += `• ${loc.system} (${loc.records} records)\n`;
        });

        return message;
    } catch (error) {
        return 'Sorry, I couldn\'t fetch your data locations right now.';
    }
}

// Handle suggested action
function suggestAction(action) {
    const input = document.getElementById('chatInput');
    input.value = action;
    sendMessage();
}

// Handle quick response
function quickResponse(response) {
    const input = document.getElementById('chatInput');
    input.value = response;
    sendMessage();
}

// Clear chat history
function clearChat() {
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML = '';
    messageHistory = [];

    // Add initial greeting
    addMessage('👋 Hi! I\'m your Privacy Assistant. How can I help you today?', 'bot', {
        suggestedActions: ['Delete all my data', 'Check status', 'Get help']
    });
}

// Export for HTML onclick handlers
window.sendMessage = sendMessage;
window.suggestAction = suggestAction;
window.quickResponse = quickResponse;
window.clearChat = clearChat;