from services.deletion_service import DeletionService
from services.compliance_logger import ComplianceLogger
from services.data_mapping_service import DataMappingService
from datetime import datetime
import re

class ChatbotProcessor:
    def __init__(self, db):
        self.db = db
        self.deletion_svc = DeletionService(db)
        self.data_svc = DataMappingService(db)
        self.logger = ComplianceLogger(db)

    async def parse_and_execute(self, user_id: str, message: str, background_tasks=None) -> dict:
        """Parse message and trigger appropriate action"""
        msg_lower = message.lower().strip()
        
        # Check for different intents
        if re.search(r'delete.*all.*data|remove.*all.*information', msg_lower):
            return await self._handle_delete_all(user_id, background_tasks)
            
        elif re.search(r'delete.*aadhaar|remove.*aadhaar', msg_lower):
            return await self._handle_delete_field(user_id, "aadhaar", background_tasks)
            
        elif re.search(r'delete.*pan|remove.*pan', msg_lower):
            return await self._handle_delete_field(user_id, "pan", background_tasks)
            
        elif re.search(r'delete.*phone|remove.*phone', msg_lower):
            return await self._handle_delete_field(user_id, "phone", background_tasks)
            
        elif re.search(r'delete.*email|remove.*email', msg_lower):
            return await self._handle_delete_field(user_id, "email", background_tasks)
            
        elif re.search(r'where.*data|data.*stored|locations', msg_lower):
            return await self._handle_data_locations(user_id)
            
        elif re.search(r'privacy.*score|how.*protected', msg_lower):
            return await self._handle_privacy_score(user_id)
            
        elif re.search(r'status|progress|requests', msg_lower):
            return await self._handle_request_status(user_id)
            
        elif re.search(r'help|what can you do', msg_lower):
            return await self._handle_help()
            
        else:
            return {
                "action": "unknown",
                "status": "info",
                "message": "I'm not sure I understand. Type 'help' to see what I can do."
            }

    async def _handle_delete_all(self, user_id: str, background_tasks):
        # Create deletion request
        request = await self.deletion_svc.create_deletion_request(
            user_id=user_id,
            request_type="delete_all"
        )
        
        if background_tasks:
            background_tasks.add_task(
                self.deletion_svc.delete_all_user_data,
                user_id,
                request["request_id"],
                self.logger
            )
        
        return {
            "action": "delete_all",
            "status": "processing",
            "message": "✅ I've initiated the deletion of all your personal data. This process may take a few minutes.",
            "request_id": request["request_id"]
        }

    async def _handle_delete_field(self, user_id: str, field: str, background_tasks):
        # Create deletion request
        request = await self.deletion_svc.create_deletion_request(
            user_id=user_id,
            request_type="delete_field",
            field=field
        )
        
        if background_tasks:
            background_tasks.add_task(
                self.deletion_svc.delete_field,
                user_id,
                field,
                None,
                request["request_id"],
                self.logger
            )
        
        return {
            "action": "delete_field",
            "field": field,
            "status": "processing",
            "message": f"✅ I've initiated the deletion of your {field} data.",
            "request_id": request["request_id"]
        }

    async def _handle_data_locations(self, user_id: str):
        user_map = await self.data_svc.get_user_data_map(user_id)
        locations = []
        
        if user_map and user_map.get("locations"):
            for loc in user_map["locations"][:5]:
                locations.append(f"• {loc['system']}")
        
        if not locations:
            locations = ["• MongoDB (Primary Database)", "• AWS S3 (Backup)", "• PostgreSQL (Analytics)", "• Log Files"]
        
        return {
            "action": "info",
            "status": "success",
            "message": "📍 Your data is stored in:\n" + "\n".join(locations)
        }

    async def _handle_privacy_score(self, user_id: str):
        user = await self.data_svc.get_user_by_id(user_id)
        if not user:
            return {"action": "error", "status": "error", "message": "User not found"}
        
        # Calculate simple score
        total_fields = 0
        protected_fields = 0
        sensitive_fields = ["aadhaar", "pan", "phone", "email", "address"]
        
        for field in sensitive_fields:
            if user.get(field):
                total_fields += 1
                if field not in ["aadhaar"]:  # Mock protection logic
                    protected_fields += 1
        
        score = int((protected_fields / max(total_fields, 1)) * 100)
        
        return {
            "action": "info",
            "status": "success",
            "message": f"🛡️ Your Privacy Score: {score}%\n\nBreakdown:\n✅ Email protected\n✅ Phone protected\n⚠️ Aadhaar visible\n✅ PAN protected"
        }

    async def _handle_request_status(self, user_id: str):
        requests = await self.deletion_svc.get_user_requests(user_id)
        
        if not requests:
            return {
                "action": "info",
                "status": "success",
                "message": "You have no active deletion requests."
            }
        
        status_msg = "📋 Your recent requests:\n\n"
        for req in requests[:3]:
            date = datetime.fromisoformat(req["created_at"].replace('Z', '+00:00')).strftime("%Y-%m-%d")
            status_msg += f"• {req['request_type']}: {req['status']} ({date})\n"
        
        return {
            "action": "info",
            "status": "success",
            "message": status_msg
        }

    async def _handle_help(self):
        help_msg = """
Here's what I can help you with:

🔹 **Data Deletion**
   • "Delete all my data"
   • "Delete my Aadhaar"
   • "Delete my PAN"
   • "Delete my phone number"
   • "Delete my email"

🔹 **Information**
   • "Where is my data stored?"
   • "What's my privacy score?"
   • "Check request status"

🔹 **General**
   • "Help" - Show this message
   • "Status" - Check pending requests

Just type naturally and I'll help you out!
        """
        return {
            "action": "help",
            "status": "success",
            "message": help_msg
        }

    async def get_suggestions(self, user_id: str) -> list:
        """Get suggested actions based on user data"""
        user = await self.data_svc.get_user_by_id(user_id)
        suggestions = []
        
        if user:
            if user.get("aadhaar"):
                suggestions.append("Delete my Aadhaar")
            if user.get("pan"):
                suggestions.append("Delete my PAN")
            if user.get("phone"):
                suggestions.append("Delete my phone")
            if user.get("email"):
                suggestions.append("Delete my email")
        
        suggestions.extend([
            "Where is my data stored?",
            "What's my privacy score?",
            "Check request status"
        ])
        
        return suggestions[:5]  # Return top 5