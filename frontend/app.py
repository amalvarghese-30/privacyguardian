from flask import Flask, render_template, send_from_directory, jsonify, request, redirect, url_for, session
import os
import secrets
from functools import wraps
from datetime import datetime
import re
import json

# Try to import pymongo, but don't crash if it fails
try:
    from pymongo import MongoClient
    from bson import ObjectId
    MONGO_AVAILABLE = True
except ImportError:
    print("⚠️ pymongo not installed. Running in mock mode.")
    MONGO_AVAILABLE = False
    MongoClient = None
    ObjectId = None

app = Flask(__name__, 
            static_folder='static',
            template_folder='templates')
app.secret_key = secrets.token_hex(16)

# ============================================
# MongoDB Connection (with error handling)
# ============================================
MONGO_URI = "mongodb+srv://babinraj23comp_db_user:oygb4xukCMnKPWS0@chatbot.dwwgtcw.mongodb.net/?appName=Chatbot"

# Initialize MongoDB variables
mongo_client = None
db = None
deletion_requests_collection = None
users_collection = None
compliance_logs_collection = None
consents_collection = None

# Try to connect to MongoDB if pymongo is available
if MONGO_AVAILABLE:
    try:
        mongo_client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
        # Test connection
        mongo_client.admin.command('ping')
        print("✅ Connected to MongoDB successfully!")
        
        # Database and collections
        db = mongo_client['privacyguardian']
        deletion_requests_collection = db['deletion_requests']
        users_collection = db['users']
        compliance_logs_collection = db['compliance_logs']
        consents_collection = db['consents']
        
    except Exception as e:
        print(f"❌ MongoDB Connection Error: {e}")
        print("⚠️ Running in mock mode without database")
        mongo_client = None
        db = None
        deletion_requests_collection = None
else:
    print("⚠️ Running in mock mode (pymongo not installed)")

# ============================================
# Custom JSON Encoder for ObjectId
# ============================================
class JSONEncoder(json.JSONEncoder):
    def default(self, o):
        if MONGO_AVAILABLE and ObjectId and isinstance(o, ObjectId):
            return str(o)
        if isinstance(o, datetime):
            return o.isoformat()
        return super().default(o)

# ============================================
# Mock data for when MongoDB is not available
# ============================================
MOCK_DELETION_REQUESTS = [
    {
        '_id': '69b58a9ef9b1956c497159b5',
        'user_id': '1014',
        'field': 'phone',
        'timestamp': '2026-03-14T16:19:42.322Z',
        'status': 'pending'
    },
    {
        '_id': '69b58af3f9b1956c497159b7',
        'user_id': '1014',
        'field': 'pan',
        'timestamp': '2026-03-14T16:21:07.764Z',
        'status': 'pending'
    },
    {
        '_id': '69b5d3c2460411427fe6af48',
        'user_id': '1016',
        'field': 'phone',
        'timestamp': '2026-03-14T21:31:46.305Z',
        'status': 'pending'
    },
    {
        '_id': '69b5e2ae1520f27c8fe53bba',
        'user_id': '1001',
        'field': 'phone',
        'timestamp': '2026-03-14T22:35:26.152Z',
        'status': 'pending'
    }
]

# ============================================
# Mock user database
# ============================================
users = {
    'admin@example.com': {
        'password': 'admin123',
        'name': 'Admin User',
        'id': 'admin_001'
    },
    'user@example.com': {
        'password': 'user123',
        'name': 'Test User',
        'id': 'user_001'
    }
}

# Create a default session
@app.before_request
def setup_default_session():
    if 'user_id' not in session:
        # Set a default test user
        session['user_id'] = 'user_001'
        session['user'] = {
            'id': 'user_001',
            'name': 'Test User',
            'email': 'user@example.com'
        }

# Context processor to inject user into all templates
@app.context_processor
def inject_user():
    return dict(user=session.get('user'))

# ============================================
# Routes for HTML pages
# ============================================
@app.route('/')
def index():
    return redirect(url_for('dashboard'))

@app.route('/dashboard')
def dashboard():
    return render_template('dashboard.html', user=session.get('user'), active_page='dashboard')

@app.route('/user-data')
def user_data():
    return render_template('user-data.html', user=session.get('user'), active_page='user-data')

@app.route('/admin')
def admin():
    return render_template('admin.html', user=session.get('user'), active_page='admin')

@app.route('/consent')
def consent():
    return render_template('consent.html', user=session.get('user'), active_page='consent')

@app.route('/chatbot')
def chatbot():
    return render_template('chatbot.html', user=session.get('user'), active_page='chatbot')

@app.route('/pii-viz')
def pii_viz():
    return render_template('pii-viz.html', user=session.get('user'), active_page='pii-viz')

@app.route('/data-mapper')
def data_mapper():
    return render_template('data-mapper.html', user=session.get('user'), active_page='data-mapper')

@app.route('/login')
def login():
    return render_template('login.html')

@app.route('/register')
def register():
    return render_template('register.html')

# ============================================
# API Routes
# ============================================

# ------------------- Auth Routes -------------------
@app.route('/api/auth/login', methods=['POST'])
def api_login():
    data = request.json
    email = data.get('email')
    password = data.get('password')
    
    user = users.get(email)
    if user and user['password'] == password:
        session['user_id'] = user['id']
        session['user'] = {
            'id': user['id'],
            'name': user['name'],
            'email': email
        }
        return jsonify({
            'access_token': 'mock_token_' + secrets.token_hex(8),
            'user_id': user['id'],
            'name': user['name'],
            'email': email
        })
    
    return jsonify({'detail': 'Invalid credentials'}), 401

@app.route('/api/auth/register', methods=['POST'])
def api_register():
    data = request.json
    user_id = 'user_' + secrets.token_hex(4)
    return jsonify({
        'access_token': 'mock_token_' + secrets.token_hex(8),
        'user_id': user_id,
        'name': data.get('name'),
        'email': data.get('email')
    })

@app.route('/api/logout', methods=['POST'])
def api_logout():
    session.clear()
    return jsonify({'success': True})

# ------------------- Dashboard Routes -------------------
@app.route('/api/stats')
def api_stats():
    pending_requests = 0
    # ✅ FIXED: Compare with None
    if deletion_requests_collection is not None:
        try:
            pending_requests = deletion_requests_collection.count_documents({'status': 'pending'})
        except Exception as e:
            print(f"Error counting pending requests: {e}")
    
    return jsonify({
        'totalUsers': 1245,
        'pendingRequests': pending_requests or 4,
        'dataLocations': 47,
        'complianceScore': 92,
        'activeConsents': 89
    })

@app.route('/api/data-locations')
def api_data_locations():
    return jsonify([
        {'system': 'MongoDB (Primary)', 'type': 'database', 'records': 1245, 'status': 'active'},
        {'system': 'AWS S3 Backup', 'type': 'cloud', 'records': 980, 'status': 'active'},
        {'system': 'PostgreSQL (Analytics)', 'type': 'database', 'records': 3200, 'status': 'active'},
        {'system': 'Log Files', 'type': 'file', 'records': 15000, 'status': 'active'},
        {'system': 'Redis Cache', 'type': 'cache', 'records': 450, 'status': 'active'}
    ])

@app.route('/api/recent-activity')
def api_recent_activity():
    from datetime import datetime, timedelta
    import random
    
    activities = []
    actions = ['delete', 'download', 'view', 'consent']
    statuses = ['completed', 'pending', 'processing']
    
    for i in range(10):
        activities.append({
            'userEmail': f'user{i}@example.com',
            'requestType': random.choice(actions),
            'status': random.choice(statuses),
            'systemsCleaned': random.randint(1, 5),
            'timestamp': (datetime.now() - timedelta(hours=i)).isoformat()
        })
    
    return jsonify(activities)

@app.route('/api/pending-requests')
def api_pending_requests():
    return jsonify([
        {
            'userEmail': 'john@example.com',
            'requestType': 'delete',
            'status': 'pending',
            'submitted': '2024-03-14T10:30:00Z'
        },
        {
            'userEmail': 'jane@example.com',
            'requestType': 'download',
            'status': 'pending',
            'submitted': '2024-03-14T09:15:00Z'
        }
    ])

# ------------------- User Data Routes -------------------
@app.route('/api/user/<user_id>')
def api_get_user(user_id):
    return jsonify({
        'user_id': user_id,
        'name': 'Test User',
        'email': 'user@example.com',
        'phone': '+919876543210',
        'aadhaar': '8470 0900 8005',
        'pan': 'ABCDE1234F',
        'address': '123 Test Street, Mumbai',
        'passport': None,
        'driving_license': None,
        'account_number': None
    })

@app.route('/api/update-user', methods=['PUT'])
def api_update_user():
    data = request.json
    user_id = data.get('user_id')
    
    return jsonify({
        'user_id': user_id,
        'name': data.get('name', 'Test User'),
        'email': data.get('email', 'user@example.com'),
        'phone': data.get('phone', '+919876543210'),
        'aadhaar': '8470 0900 8005',
        'pan': 'ABCDE1234F',
        'address': data.get('address', '123 Test Street, Mumbai'),
        'passport': None,
        'driving_license': None,
        'account_number': None
    })

# ============================================
# ✅ FIXED: Deletion Request Routes (with is not None checks)
# ============================================

@app.route('/api/deletion-requests/pending', methods=['GET'])
def get_pending_requests():
    """Get all pending deletion requests"""
    try:
        # ✅ FIXED: Compare with None
        if deletion_requests_collection is not None:
            # Get from MongoDB
            requests = list(deletion_requests_collection.find({'status': 'pending'}).sort('timestamp', -1))
            # Convert ObjectId to string
            for req in requests:
                req['_id'] = str(req['_id'])
            return JSONEncoder().encode({'requests': requests})
        else:
            # Return mock data
            return jsonify({'requests': MOCK_DELETION_REQUESTS})
    except Exception as e:
        print(f"Error in get_pending_requests: {e}")
        return jsonify({'error': str(e), 'requests': MOCK_DELETION_REQUESTS}), 500

@app.route('/api/deletion-requests/all', methods=['GET'])
def get_all_requests():
    """Get all deletion requests"""
    try:
        # ✅ FIXED: Compare with None
        if deletion_requests_collection is not None:
            requests = list(deletion_requests_collection.find({}).sort('timestamp', -1))
            for req in requests:
                req['_id'] = str(req['_id'])
            return JSONEncoder().encode({'requests': requests})
        else:
            return jsonify({'requests': MOCK_DELETION_REQUESTS})
    except Exception as e:
        print(f"Error in get_all_requests: {e}")
        return jsonify({'error': str(e), 'requests': []}), 500

@app.route('/api/deletion-requests/stats', methods=['GET'])
def get_deletion_stats():
    """Get deletion request statistics"""
    try:
        # ✅ FIXED: Compare with None
        if deletion_requests_collection is not None:
            pending = deletion_requests_collection.count_documents({'status': 'pending'})
            approved = deletion_requests_collection.count_documents({'status': 'approved'})
            rejected = deletion_requests_collection.count_documents({'status': 'rejected'})
            total = deletion_requests_collection.count_documents({})
            
            return jsonify({
                'pending': pending,
                'approved': approved,
                'rejected': rejected,
                'total': total
            })
        else:
            # Mock stats
            return jsonify({
                'pending': 4,
                'approved': 0,
                'rejected': 0,
                'total': 4
            })
    except Exception as e:
        print(f"Error in get_deletion_stats: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/deletion-requests/<request_id>/approve', methods=['POST'])
def approve_request(request_id):
    """Approve a deletion request"""
    try:
        print(f"Approving request: {request_id}")
        
        # ✅ FIXED: Compare with None
        if deletion_requests_collection is not None:
            # Update in MongoDB
            from bson import ObjectId
            result = deletion_requests_collection.update_one(
                {'_id': ObjectId(request_id)},
                {'$set': {
                    'status': 'approved',
                    'approved_at': datetime.utcnow().isoformat() + 'Z'
                }}
            )
            
            if result.modified_count:
                return jsonify({'status': 'approved', 'request_id': request_id, 'success': True})
            else:
                return jsonify({'error': 'Request not found'}), 404
        else:
            # Mock approval - remove from mock list
            global MOCK_DELETION_REQUESTS
            MOCK_DELETION_REQUESTS = [r for r in MOCK_DELETION_REQUESTS if r['_id'] != request_id]
            return jsonify({'status': 'approved', 'request_id': request_id, 'success': True})
            
    except Exception as e:
        print(f"Error in approve_request: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/deletion-requests/<request_id>/reject', methods=['POST'])
def reject_request(request_id):
    """Reject a deletion request"""
    try:
        print(f"Rejecting request: {request_id}")
        data = request.get_json() or {}
        reason = data.get('reason', 'No reason provided')
        
        # ✅ FIXED: Compare with None
        if deletion_requests_collection is not None:
            # Update in MongoDB
            from bson import ObjectId
            result = deletion_requests_collection.update_one(
                {'_id': ObjectId(request_id)},
                {'$set': {
                    'status': 'rejected',
                    'rejection_reason': reason,
                    'rejected_at': datetime.utcnow().isoformat() + 'Z'
                }}
            )
            
            if result.modified_count:
                return jsonify({'status': 'rejected', 'request_id': request_id, 'reason': reason, 'success': True})
            else:
                return jsonify({'error': 'Request not found'}), 404
        else:
            # Mock rejection - remove from mock list
            global MOCK_DELETION_REQUESTS
            MOCK_DELETION_REQUESTS = [r for r in MOCK_DELETION_REQUESTS if r['_id'] != request_id]
            return jsonify({'status': 'rejected', 'request_id': request_id, 'reason': reason, 'success': True})
            
    except Exception as e:
        print(f"Error in reject_request: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/deletion-request', methods=['POST'])
def api_create_deletion_request():
    """Create a new deletion request"""
    data = request.json
    user_id = data.get('user_id', 'user_001')
    field = data.get('field')
    request_type = data.get('request_type', 'delete_field')
    
    new_request = {
        '_id': 'req_' + secrets.token_hex(4),
        'user_id': user_id,
        'field': field,
        'request_type': request_type,
        'status': 'pending',
        'timestamp': datetime.utcnow().isoformat() + 'Z',
        'systems_affected': ['MongoDB', 'AWS S3', 'PostgreSQL']
    }
    
    # ✅ FIXED: Compare with None
    if deletion_requests_collection is not None:
        try:
            result = deletion_requests_collection.insert_one(new_request)
            new_request['_id'] = str(result.inserted_id)
        except Exception as e:
            print(f"Error creating request: {e}")
    
    return jsonify({
        'success': True,
        'request': new_request
    })

@app.route('/api/deletion-requests/user/<user_id>', methods=['GET'])
def api_user_deletion_requests(user_id):
    """Get deletion requests for a specific user"""
    # ✅ FIXED: Compare with None
    if deletion_requests_collection is not None:
        try:
            requests = list(deletion_requests_collection.find({'user_id': user_id}).sort('timestamp', -1))
            for req in requests:
                req['_id'] = str(req['_id'])
                req['request_id'] = str(req['_id'])
            return JSONEncoder().encode({'success': True, 'requests': requests})
        except Exception as e:
            print(f"Error getting user requests: {e}")
    
    return jsonify({'success': True, 'requests': []})

# ------------------- Chatbot Routes -------------------
@app.route('/api/chatbot', methods=['POST'])
def api_chatbot():
    data = request.json
    user_id = data.get('user_id', 'user_001')
    message = data.get('message', '').lower()
    
    if 'delete all' in message:
        return create_deletion_request_from_chatbot(user_id, 'delete_all', None)
    elif 'delete aadhaar' in message:
        return create_deletion_request_from_chatbot(user_id, 'delete_field', 'aadhaar')
    elif 'delete pan' in message:
        return create_deletion_request_from_chatbot(user_id, 'delete_field', 'pan')
    elif 'delete phone' in message:
        return create_deletion_request_from_chatbot(user_id, 'delete_field', 'phone')
    elif 'delete email' in message:
        return create_deletion_request_from_chatbot(user_id, 'delete_field', 'email')
    elif 'where' in message and 'data' in message:
        return jsonify({'action': 'info', 'message': 'Your data is stored in MongoDB, AWS S3, PostgreSQL, and Log Files.'})
    elif 'privacy score' in message:
        return jsonify({'action': 'info', 'message': 'Your privacy score is 85%.'})
    elif 'status' in message:
        return jsonify({'action': 'info', 'message': 'You have pending deletion requests.'})
    elif 'help' in message:
        return jsonify({'action': 'help', 'message': 'I can help you delete data, check status, and more.'})
    else:
        return jsonify({'action': 'unknown', 'message': 'Command not recognized. Type "help" for options.'})

def create_deletion_request_from_chatbot(user_id, request_type, field):
    """Helper function to create deletion request from chatbot"""
    new_request = {
        '_id': 'req_' + secrets.token_hex(4),
        'user_id': user_id,
        'field': field,
        'request_type': request_type,
        'status': 'pending',
        'timestamp': datetime.utcnow().isoformat() + 'Z',
        'systems_affected': ['MongoDB', 'AWS S3', 'PostgreSQL']
    }
    
    # ✅ FIXED: Compare with None
    if deletion_requests_collection is not None:
        try:
            deletion_requests_collection.insert_one(new_request)
        except Exception as e:
            print(f"Error inserting chatbot request: {e}")
    
    field_msg = f" of your {field}" if field else ""
    return jsonify({
        'action': request_type,
        'field': field,
        'status': 'pending',
        'message': f'✅ Deletion request{field_msg} has been submitted for admin approval.',
        'request_id': new_request['_id']
    })

# ------------------- PII Detection Routes -------------------
@app.route('/api/detect-pii', methods=['POST'])
def api_detect_pii():
    data = request.json
    value = data.get('value', '')
    
    if re.match(r'^\d{4}\s?\d{4}\s?\d{4}$', value):
        pii_type = 'aadhaar'
    elif re.match(r'^[A-Z]{5}[0-9]{4}[A-Z]$', value):
        pii_type = 'pan'
    elif re.match(r'^(\+91|0)?[6-9]\d{9}$', value):
        pii_type = 'phone'
    elif re.match(r'^[\w\.-]+@[\w\.-]+\.\w+$', value):
        pii_type = 'email'
    else:
        pii_type = 'unknown'
    
    return jsonify({'pii_type': pii_type, 'input_value': value})

# ------------------- Data Map Routes -------------------
@app.route('/api/data-map')
def api_data_map():
    user_id = request.args.get('user_id', 'user_001')
    return jsonify({
        'user': 'user@example.com',
        'locations': [
            'MongoDB users',
            'AWS S3 backup',
            'PostgreSQL analytics',
            'Log Files'
        ]
    })

# ------------------- Consent Routes -------------------
@app.route('/api/consents')
def api_consents():
    return jsonify([
        {
            'id': 'consent_001',
            'title': 'Marketing Communications',
            'description': 'Allow us to send you marketing emails.',
            'status': 'active',
            'grantedDate': '2024-03-01T10:30:00Z',
            'expiryDate': '2025-03-01T10:30:00Z',
            'purposes': ['marketing', 'newsletters'],
            'dataUsed': ['email', 'name'],
            'thirdPartySharing': False
        },
        {
            'id': 'consent_002',
            'title': 'Analytics & Improvements',
            'description': 'Allow anonymous usage data collection.',
            'status': 'active',
            'grantedDate': '2024-03-01T10:30:00Z',
            'expiryDate': None,
            'purposes': ['analytics'],
            'dataUsed': ['usage data'],
            'thirdPartySharing': False
        }
    ])

@app.route('/api/withdraw-consent', methods=['POST'])
def api_withdraw_consent():
    data = request.json
    return jsonify({
        'success': True,
        'consent_id': data.get('consent_id'),
        'status': 'withdrawn'
    })

# ------------------- Compliance Score Routes -------------------
@app.route('/api/compliance-score/<user_id>')
def api_compliance_score(user_id):
    return jsonify({
        'score': 85,
        'breakdown': [
            {'field': 'aadhaar', 'status': 'present', 'color': '#ef4444'},
            {'field': 'pan', 'status': 'protected', 'color': '#10b981'},
            {'field': 'phone', 'status': 'protected', 'color': '#10b981'},
            {'field': 'email', 'status': 'protected', 'color': '#10b981'},
            {'field': 'address', 'status': 'protected', 'color': '#10b981'}
        ],
        'consent_bonus': 5,
        'next_milestone': {'target': 90, 'message': 'Remove Aadhaar to reach 90%'}
    })

# ------------------- Compliance Logs Routes -------------------
@app.route('/api/compliance-logs', methods=['GET'])
def api_compliance_logs():
    return jsonify([
        {
            'log_id': 'log_001',
            'user_id': 'user_001',
            'user_email': 'user@example.com',
            'action': 'delete_all',
            'status': 'completed',
            'systems_cleaned': 4,
            'timestamp': datetime.utcnow().isoformat() + 'Z'
        }
    ])

# ------------------- PII Flow Simulation -------------------
@app.route('/api/pii-flow/simulate', methods=['POST'])
def api_pii_flow_simulate():
    data = request.json
    return jsonify({
        'success': True,
        'pii_type': data.get('pii_type', 'aadhaar'),
        'value': '8470...8005',
        'flow': [
            {'system': 'MongoDB', 'location': 'MongoDB.users', 'status': 'active'},
            {'system': 'AWS S3', 'location': 'AWS S3.backup', 'status': 'active'},
            {'system': 'PostgreSQL', 'location': 'PostgreSQL.analytics', 'status': 'active'},
            {'system': 'Log Files', 'location': 'Logs.system', 'status': 'active'}
        ],
        'timestamp': datetime.utcnow().isoformat() + 'Z'
    })

# ============================================
# Run the app
# ============================================
if __name__ == '__main__':
    app.run(debug=True, port=5000)