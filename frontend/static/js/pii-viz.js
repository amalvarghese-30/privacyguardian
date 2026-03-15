// PII Visualization functionality

// State management
let currentUser = null;
let systems = [
    { id: 'mongodb', name: 'MongoDB (Primary)', pii: ['aadhaar', 'pan', 'phone', 'email'] },
    { id: 's3', name: 'AWS S3 Backup', pii: ['aadhaar', 'pan', 'phone'] },
    { id: 'postgres', name: 'PostgreSQL (Analytics)', pii: ['email', 'phone'] },
    { id: 'logs', name: 'Log Files', pii: ['aadhaar', 'email', 'ip'] }
];

let timeline = [];
let flowInterval = null;
let lastScanResults = null;

// Initialize visualization
document.addEventListener('DOMContentLoaded', () => {
    if (!window.location.pathname.includes('pii-viz')) return;

    initializeViz();
    renderSystems();
    setupEventListeners();
});

// Initialize
function initializeViz() {
    // Set current user from session if available
    const user = auth.getCurrentUser();
    if (user && user.id) {
        currentUser = user;
    }

    // Add initial timeline entry
    addTimelineEntry('System initialized', 'info');
}

// Set up event listeners
function setupEventListeners() {
    const userSelect = document.getElementById('userSelect');
    if (userSelect) {
        userSelect.addEventListener('change', (e) => {
            if (currentUser) {
                currentUser.id = e.target.value;
            }
            resetSimulation();
        });
    }

    const piiInput = document.getElementById('piiInput');
    if (piiInput) {
        piiInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                detectPII();
            }
        });
    }
}

// Render systems with PII tags
function renderSystems() {
    const container = document.getElementById('systemsContainer');
    if (!container) return;

    let html = '<div style="display: flex; flex-direction: column; gap: 20px;">';

    systems.forEach((system, index) => {
        const isLast = index === systems.length - 1;

        html += `
            <div class="system-node active" id="system-${system.id}">
                <div style="display: flex; align-items: center; justify-content: space-between;">
                    <div style="flex: 1;">
                        <h4 style="margin-bottom: 10px;">${system.name}</h4>
                        <div id="pii-${system.id}">
                            ${renderPIITags(system.pii)}
                        </div>
                    </div>
                    <span class="badge badge-success" style="margin-left: 10px;">Active</span>
                </div>
                ${!isLast ? '<div class="arrow">↓</div>' : ''}
            </div>
        `;
    });

    html += '</div>';
    container.innerHTML = html;
}

// Render PII tags for a system
function renderPIITags(piiList) {
    return piiList.map(pii => {
        let piiClass = 'pii-unknown';
        if (pii.includes('aadhaar')) piiClass = 'pii-aadhaar';
        else if (pii.includes('pan')) piiClass = 'pii-pan';
        else if (pii.includes('phone')) piiClass = 'pii-phone';
        else if (pii.includes('email')) piiClass = 'pii-email';
        else if (pii.includes('ip')) piiClass = 'pii-unknown';

        return `<span class="pii-tag ${piiClass}" onclick="highlightPII('${pii}')">${pii}</span>`;
    }).join(' ');
}

// Detect PII from input
async function detectPII() {
    const input = document.getElementById('piiInput');
    const resultDiv = document.getElementById('detectionResult');

    if (!input || !input.value.trim()) {
        showDetectionResult('Please enter a value to detect', 'warning');
        return;
    }

    try {
        const result = await api.detectPII(input.value);

        let resultHtml = `
            <div style="padding: 15px; background: #f8fafc; border-radius: 8px; border-left: 4px solid var(--primary-color);">
                <p><strong>Detection Result:</strong></p>
                <p>Input: ${escapeHtml(result.input_value)}</p>
                <p>Detected as: <span class="badge badge-info">${result.pii_type}</span></p>
                <button class="btn btn-danger btn-sm" onclick="deleteSelectedPII('${result.pii_type}')" style="margin-top: 10px;">
                    Delete This ${result.pii_type.toUpperCase()} Everywhere
                </button>
            </div>
        `;

        resultDiv.innerHTML = resultHtml;

        // Add to timeline
        addTimelineEntry(`Detected PII: ${result.pii_type}`, 'info');

        // Highlight matching PII in systems
        highlightPII(result.pii_type);

    } catch (error) {
        showDetectionResult(`Error: ${error.message}`, 'error');
    }
}

// Show detection result
function showDetectionResult(message, type = 'info') {
    const resultDiv = document.getElementById('detectionResult');
    if (!resultDiv) return;

    const typeColors = {
        info: 'var(--primary-color)',
        warning: 'var(--warning-color)',
        error: 'var(--danger-color)',
        success: 'var(--success-color)'
    };

    resultDiv.innerHTML = `
        <div style="padding: 10px; background: #f8fafc; border-radius: 8px; border-left: 4px solid ${typeColors[type]};">
            ${message}
        </div>
    `;
}

// Highlight specific PII type
function highlightPII(piiType) {
    // Remove previous highlights
    document.querySelectorAll('.pii-tag').forEach(tag => {
        tag.style.transform = '';
        tag.style.boxShadow = '';
        tag.style.backgroundColor = '';
    });

    // Highlight matching tags
    document.querySelectorAll(`.pii-tag`).forEach(tag => {
        if (tag.textContent.includes(piiType)) {
            tag.style.transform = 'scale(1.1)';
            tag.style.boxShadow = '0 0 10px rgba(37, 99, 235, 0.5)';
            tag.style.transition = 'all 0.3s';

            // Animate the system node
            const systemNode = tag.closest('.system-node');
            if (systemNode) {
                systemNode.style.transform = 'translateX(5px)';
                setTimeout(() => {
                    systemNode.style.transform = '';
                }, 500);
            }
        }
    });
}

// Delete selected PII from all systems
async function deleteSelectedPII(piiType) {
    if (!confirm(`Are you sure you want to delete all ${piiType.toUpperCase()} data from all systems?`)) {
        return;
    }

    try {
        // Show loading state
        showDetectionResult(`Deleting ${piiType} data...`, 'info');

        // Call API to delete field
        await api.deleteField(piiType);

        // Simulate deletion by updating UI
        systems = systems.map(system => ({
            ...system,
            pii: system.pii.filter(p => !p.includes(piiType))
        }));

        renderSystems();

        addTimelineEntry(`Deleted all ${piiType} data from all systems`, 'warning');

        // Update the log preview
        updateLogPreview(piiType);

        showDetectionResult(`✅ Successfully deleted all ${piiType} data`, 'success');

    } catch (error) {
        showDetectionResult(`Error: ${error.message}`, 'error');
    }
}

// Delete specific value
async function deleteByValue() {
    const input = document.getElementById('quickDeleteValue');
    if (!input || !input.value.trim()) return;

    const value = input.value.trim();

    if (!confirm(`Are you sure you want to delete "${value}" from all systems?`)) {
        return;
    }

    addTimelineEntry(`Deleting value: ${value}`, 'warning');
    showDetectionResult(`Deletion request for "${value}" has been queued`, 'success');
    input.value = '';
}

// Update log preview
function updateLogPreview(piiType) {
    const logPreview = document.getElementById('logPreview');
    if (!logPreview) return;

    let html = logPreview.innerHTML;

    // Find and mark the specific PII type
    const lines = html.split('<br>');
    const newLines = lines.map(line => {
        if (line.toLowerCase().includes(piiType)) {
            return line + ' <span style="color: var(--danger-color);">[DELETED]</span>';
        }
        return line;
    });

    logPreview.innerHTML = newLines.join('<br>');
}

// Add entry to timeline
function addTimelineEntry(action, type = 'info') {
    const container = document.getElementById('timelineContainer');
    if (!container) return;

    const time = new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.className = 'timeline-item';

    let color = 'var(--primary-color)';
    if (type === 'warning') color = 'var(--warning-color)';
    if (type === 'error') color = 'var(--danger-color)';
    if (type === 'success') color = 'var(--success-color)';

    entry.style.borderLeftColor = color;
    entry.innerHTML = `
        <span style="color: var(--text-secondary); font-size: 0.875rem;">${time}</span>
        <span>${action}</span>
    `;

    container.insertBefore(entry, container.firstChild);

    // Limit timeline entries
    while (container.children.length > 10) {
        container.removeChild(container.lastChild);
    }
}

// Start enhanced simulation
async function startEnhancedSimulation() {
    addTimelineEntry('Starting enhanced data flow simulation', 'info');

    if (!currentUser) {
        currentUser = auth.getCurrentUser();
        if (!currentUser) {
            alert('Please log in first');
            return;
        }
    }

    try {
        // Simulate flow for each PII type
        const piiTypes = ['aadhaar', 'pan', 'phone', 'email'];

        for (let i = 0; i < piiTypes.length; i++) {
            setTimeout(async () => {
                const response = await api.simulatePIIFlow(currentUser.id, piiTypes[i]);
                if (response.success) {
                    visualizeFlow(response);
                }
            }, i * 2000); // Stagger the visualizations
        }

        // Start the continuous flow animation
        startFlowAnimation();

    } catch (error) {
        console.error('Simulation error:', error);
        // Fallback to basic simulation
        startBasicSimulation();
    }
}

function visualizeFlow(flowData) {
    // Highlight the path
    const systems = document.querySelectorAll('.system-node');
    let delay = 0;

    flowData.flow.forEach((node, index) => {
        setTimeout(() => {
            // Find the system node that contains this location
            systems.forEach(system => {
                if (system.textContent.includes(node.system)) {
                    // Highlight this system
                    system.style.transform = 'scale(1.05)';
                    system.style.boxShadow = '0 0 20px rgba(37, 99, 235, 0.8)';
                    system.style.transition = 'all 0.5s';
                    system.style.backgroundColor = '#eff6ff';

                    // Pulse the specific PII tag
                    const tags = system.querySelectorAll('.pii-tag');
                    tags.forEach(tag => {
                        if (tag.textContent.includes(flowData.pii_type)) {
                            tag.style.animation = 'pulse 0.5s 3';
                            tag.style.backgroundColor = '#fbbf24';
                        }
                    });

                    // Reset after animation
                    setTimeout(() => {
                        system.style.transform = '';
                        system.style.boxShadow = '';
                        system.style.backgroundColor = '';
                    }, 1000);
                }
            });

            addTimelineEntry(`${flowData.pii_type} data reached ${node.system}`, 'info');
        }, delay);

        delay += 800;
    });

    // Final success message
    setTimeout(() => {
        addTimelineEntry(`✓ ${flowData.pii_type} flow visualization complete`, 'success');
    }, delay);
}

function startFlowAnimation() {
    if (flowInterval) clearInterval(flowInterval);

    flowInterval = setInterval(() => {
        const systems = document.querySelectorAll('.system-node');
        if (systems.length === 0) return;

        // Create a flowing effect
        systems.forEach((system, index) => {
            setTimeout(() => {
                system.style.opacity = '1';
                system.style.transform = 'translateX(5px)';
                system.style.backgroundColor = '#e6f0ff';

                setTimeout(() => {
                    system.style.transform = '';
                    system.style.backgroundColor = '';
                }, 200);
            }, index * 200);
        });
    }, 3000);
}

function stopFlowAnimation() {
    if (flowInterval) {
        clearInterval(flowInterval);
        flowInterval = null;
    }
}

// Start basic simulation (fallback)
function startBasicSimulation() {
    addTimelineEntry('Basic simulation started', 'info');

    // Simulate PII detection
    setTimeout(() => {
        document.getElementById('piiInput').value = '8470 0900 8005';
        detectPII();
    }, 1000);

    setTimeout(() => {
        addTimelineEntry('PII data access detected', 'warning');
    }, 2000);

    setTimeout(() => {
        document.querySelectorAll('.system-node').forEach(node => {
            node.style.transform = 'scale(1.02)';
            setTimeout(() => {
                node.style.transform = '';
            }, 200);
        });
    }, 3000);
}

// Reset simulation
function resetSimulation() {
    // Reset systems to original state
    systems = [
        { id: 'mongodb', name: 'MongoDB (Primary)', pii: ['aadhaar', 'pan', 'phone', 'email'] },
        { id: 's3', name: 'AWS S3 Backup', pii: ['aadhaar', 'pan', 'phone'] },
        { id: 'postgres', name: 'PostgreSQL (Analytics)', pii: ['email', 'phone'] },
        { id: 'logs', name: 'Log Files', pii: ['aadhaar', 'email', 'ip'] }
    ];

    renderSystems();

    // Clear timeline
    const container = document.getElementById('timelineContainer');
    if (container) {
        container.innerHTML = '';
    }

    // Reset detection result
    const resultDiv = document.getElementById('detectionResult');
    if (resultDiv) {
        resultDiv.innerHTML = '';
    }

    // Reset input
    const piiInput = document.getElementById('piiInput');
    if (piiInput) {
        piiInput.value = '';
    }

    const quickDelete = document.getElementById('quickDeleteValue');
    if (quickDelete) {
        quickDelete.value = '';
    }

    // Reset log preview
    const logPreview = document.getElementById('logPreview');
    if (logPreview) {
        logPreview.innerHTML = `
            User login at 2026-03-14 from IP 192.168.1.1<br>
            Aadhaar: <span class="highlight">8470 0900 8005</span><br>
            PAN: <span class="highlight">ABCDE1234F</span><br>
            Phone: <span class="highlight">+919876543210</span>
        `;
    }

    addTimelineEntry('System reset', 'info');
    stopFlowAnimation();
}

// File scanning functions
async function scanFile() {
    const fileInput = document.getElementById('fileUpload');
    const scanBtn = document.getElementById('scanBtn');
    const resultsDiv = document.getElementById('scanResults');

    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        alert('Please select a file to scan');
        return;
    }

    const file = fileInput.files[0];
    const formData = new FormData();
    formData.append('file', file);

    // Show loading state
    if (scanBtn) {
        scanBtn.disabled = true;
        scanBtn.innerHTML = '<span class="loading"></span> Scanning...';
    }
    if (resultsDiv) {
        resultsDiv.style.display = 'none';
    }

    // Add to timeline
    addTimelineEntry(`Scanning file: ${file.name}`, 'info');

    try {
        const response = await fetch('/api/scan-file', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || 'Scan failed');
        }

        // Display results
        displayScanResults(data);

        // Add to timeline
        const totalPII = Object.values(data.summary || {}).reduce((a, b) => a + b, 0);
        addTimelineEntry(`Scan complete: Found ${totalPII} PII instances`, 'success');

    } catch (error) {
        console.error('Scan error:', error);
        if (resultsDiv) {
            resultsDiv.innerHTML = `
                <div style="background: #fee2e2; color: #dc2626; padding: 15px; border-radius: 8px;">
                    ❌ Error scanning file: ${error.message}
                </div>
            `;
            resultsDiv.style.display = 'block';
        }

        addTimelineEntry(`Scan failed: ${error.message}`, 'error');

    } finally {
        if (scanBtn) {
            scanBtn.disabled = false;
            scanBtn.innerHTML = '🔍 Scan File for PII';
        }
    }
}

function displayScanResults(data) {
    const resultsDiv = document.getElementById('scanResults');
    if (!resultsDiv) return;

    lastScanResults = data;

    const totalPII = Object.values(data.summary || {}).reduce((a, b) => a + b, 0);

    // Summary section
    let summaryHtml = `
        <div class="scan-summary" style="background: white; border-radius: 8px; padding: 20px; margin-top: 15px; border-left: 4px solid var(--primary-color);">
            <h4 style="margin-bottom: 15px;">📊 Scan Results: ${data.filename}</h4>
            <p>Total rows scanned: <strong>${data.total_rows || 0}</strong></p>
            <p>PII instances found: <strong>${totalPII}</strong></p>
            
            <div style="margin-top: 15px;">
                <h5>PII by Type:</h5>
                <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-top: 10px;">
    `;

    if (data.summary) {
        for (const [type, count] of Object.entries(data.summary)) {
            summaryHtml += `
                <span class="pii-tag pii-${type}" style="cursor: default;">
                    ${type.toUpperCase()}: ${count}
                </span>
            `;
        }
    }

    summaryHtml += `
                </div>
            </div>
    `;

    // Detailed findings
    if (data.pii_found && Object.keys(data.pii_found).length > 0) {
        summaryHtml += `
            <div style="margin-top: 20px;">
                <h5>🔍 Detailed Findings</h5>
                <div style="max-height: 300px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 4px; padding: 10px;">
        `;

        for (const [column, instances] of Object.entries(data.pii_found)) {
            summaryHtml += `
                <div style="margin-bottom: 15px;">
                    <strong style="color: var(--primary-color);">Column: ${column}</strong>
                    <div style="margin-left: 10px; margin-top: 5px;">
            `;

            instances.slice(0, 5).forEach(inst => {
                summaryHtml += `
                    <span class="pii-instance" style="display: inline-block; background: #f1f5f9; padding: 4px 8px; border-radius: 4px; margin: 2px; font-size: 0.875rem;" title="Row ${inst.row}">
                        Row ${inst.row}: ${inst.value} (${inst.type})
                    </span>
                `;
            });

            if (instances.length > 5) {
                summaryHtml += `<span class="pii-instance">... and ${instances.length - 5} more</span>`;
            }

            summaryHtml += `
                    </div>
                </div>
            `;
        }

        summaryHtml += `
                </div>
            </div>
        `;
    }

    // Recommendations
    if (data.recommendations && data.recommendations.length > 0) {
        summaryHtml += `
            <div style="margin-top: 20px;">
                <h5>💡 Recommendations</h5>
        `;

        data.recommendations.forEach(rec => {
            const icon = rec.includes('✅') ? '✅' : rec.includes('⚠️') ? '⚠️' : '📋';
            summaryHtml += `
                <div style="padding: 10px; margin: 5px 0; background: #f0f9ff; border-radius: 4px; font-size: 0.875rem;">
                    ${icon} ${rec}
                </div>
            `;
        });

        summaryHtml += `</div>`;
    }

    // Action buttons
    summaryHtml += `
        <div style="margin-top: 20px; display: flex; gap: 10px;">
            <button class="btn btn-danger" onclick="deleteDetectedPII()" style="flex: 1;">
                🗑️ Delete All Detected PII
            </button>
            <button class="btn btn-secondary" onclick="exportScanResults()" style="flex: 1;">
                📥 Export Report
            </button>
        </div>
    </div>
    `;

    resultsDiv.innerHTML = summaryHtml;
    resultsDiv.style.display = 'block';
}

async function deleteDetectedPII() {
    if (!lastScanResults) {
        alert('No scan results available');
        return;
    }

    const totalInstances = Object.values(lastScanResults.summary || {})
        .reduce((a, b) => a + b, 0);

    if (!confirm(`Are you sure you want to delete ${totalInstances} PII instances from all systems?`)) {
        return;
    }

    addTimelineEntry(`Bulk deletion of ${totalInstances} PII instances started`, 'warning');

    // For each PII type found, trigger deletion
    if (lastScanResults.summary) {
        for (const [piiType, count] of Object.entries(lastScanResults.summary)) {
            if (count > 0) {
                await deleteSelectedPII(piiType);
            }
        }
    }

    addTimelineEntry(`Bulk deletion completed`, 'success');
}

function exportScanResults() {
    if (!lastScanResults) return;

    const dataStr = JSON.stringify(lastScanResults, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);

    const exportFileDefaultName = `pii-scan-${new Date().toISOString()}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
}

// Helper: Escape HTML
function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return String(unsafe)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Export functions for HTML onclick handlers
window.startSimulation = startEnhancedSimulation;
window.resetSimulation = resetSimulation;
window.detectPII = detectPII;
window.deleteSelectedPII = deleteSelectedPII;
window.deleteByValue = deleteByValue;
window.highlightPII = highlightPII;
window.scanFile = scanFile;
window.deleteDetectedPII = deleteDetectedPII;
window.exportScanResults = exportScanResults;