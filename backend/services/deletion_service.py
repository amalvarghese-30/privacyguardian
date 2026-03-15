from typing import Optional, List, Dict, Any
from connectors.mongodb_connector import MongoDBConnector
from connectors.sql_connector import SQLConnector
from connectors.file_scanner import FileScanner
from connectors.cloud_connector import CloudConnector
from services.data_mapping_service import DataMappingService
from services.compliance_logger import ComplianceLogger
from services.pii_detection_service import PIIDetectionService
from datetime import datetime
import secrets
from bson import ObjectId

class DeletionService:
    def __init__(self, db):
        self.db = db
        self.data_svc = DataMappingService(db)
        self.pii_svc = PIIDetectionService()
        self.requests_collection = db.deletion_requests
        
        # Initialize connectors
        self.connectors = {
            "MongoDB": MongoDBConnector(db),
            "PostgreSQL": SQLConnector(),
            "AWS S3": CloudConnector(),
            "file": FileScanner()
        }

    async def create_deletion_request(
        self, 
        user_id: str, 
        request_type: str, 
        field: Optional[str] = None,
        reason: Optional[str] = None
    ) -> Dict[str, Any]:
        """Create a new deletion request"""
        request_id = "req_" + secrets.token_hex(4)
        
        # Get user info
        user = await self.data_svc.get_user_by_id(user_id)
        
        request = {
            "request_id": request_id,
            "user_id": user_id,
            "user_name": user.get("name") if user else None,
            "user_email": user.get("email") if user else None,
            "request_type": request_type,
            "field": field,
            "status": "pending",
            "reason": reason,
            "created_at": datetime.utcnow().isoformat() + "Z",
            "updated_at": datetime.utcnow().isoformat() + "Z",
            "systems_affected": await self._get_affected_systems(user_id, field)
        }
        
        await self.requests_collection.insert_one(request)
        return request

    async def delete_all_user_data(self, user_id: str, request_id: str, logger: ComplianceLogger):
        """Delete all data for a user across all systems"""
        # Get user data map
        user_map = await self.data_svc.get_user_data_map(user_id)
        
        systems_cleaned = 0
        locations_affected = []
        
        if user_map and user_map.get("locations"):
            for loc in user_map.get("locations", []):
                system = loc.get("system")
                connector = self.connectors.get(system)
                if connector:
                    success = await connector.delete_all(loc, user_id)
                    if success:
                        systems_cleaned += 1
                        container = loc.get('collection') or loc.get('bucket') or ''
                        locations_affected.append(f"{system}.{container}")
        
        # After deletion, update data map
        await self.db.data_locations.delete_one({"user_id": user_id})
        
        # Update request status
        await self.requests_collection.update_one(
            {"request_id": request_id},
            {
                "$set": {
                    "status": "completed",
                    "completed_at": datetime.utcnow().isoformat() + "Z",
                    "systems_cleaned": systems_cleaned
                }
            }
        )
        
        # Log compliance
        await logger.log({
            "user_id": user_id,
            "user_email": user_map.get("email") if user_map else None,
            "action": "delete_all",
            "systems_cleaned": systems_cleaned,
            "status": "completed",
            "details": {"locations_affected": locations_affected}
        })

    async def delete_field(
        self, 
        user_id: str, 
        field: str, 
        value: Optional[str], 
        request_id: str,
        logger: ComplianceLogger
    ):
        """Delete a specific field/value for a user"""
        # Get user data to find value if not provided
        user = await self.data_svc.get_user_by_id(user_id)
        if not user:
            return

        if not value:
            value = user.get(field)
            if not value:
                return

        # Detect PII type
        pii_type = self.pii_svc.detect_type(value)

        # Find all locations where this value appears
        locations = await self.data_svc.find_value_in_locations(value)
        
        systems_cleaned = 0
        for loc_path in locations:
            # Parse loc_path (e.g., "MongoDB.users.aadhaar")
            parts = loc_path.split('.')
            system = parts[0]
            connector = self.connectors.get(system)
            if connector:
                success = await connector.delete_field(loc_path, value)
                if success:
                    systems_cleaned += 1

        # Update data map: remove entries with this value
        await self.data_svc.remove_location_entries(user_id, value)

        # Update user document to remove the field
        try:
            obj_id = ObjectId(user_id)
            await self.db.users.update_one(
                {"_id": obj_id},
                {"$unset": {field: ""}}
            )
        except:
            await self.db.users.update_one(
                {"user_id": user_id},
                {"$unset": {field: ""}}
            )

        # Update request status
        await self.requests_collection.update_one(
            {"request_id": request_id},
            {
                "$set": {
                    "status": "completed",
                    "completed_at": datetime.utcnow().isoformat() + "Z",
                    "systems_cleaned": systems_cleaned
                }
            }
        )

        # Log compliance
        await logger.log({
            "user_id": user_id,
            "user_email": user.get("email"),
            "action": "delete_field",
            "field": field,
            "pii_type": pii_type,
            "systems_cleaned": systems_cleaned,
            "status": "completed",
            "details": {
                "input": value,
                "locations_affected": locations
            }
        })

    async def get_pending_count(self) -> int:
        """Count pending deletion requests"""
        return await self.requests_collection.count_documents({"status": "pending"})

    async def get_pending_requests(self) -> list:
        """Return list of pending requests"""
        cursor = self.requests_collection.find({"status": "pending"}).sort("created_at", -1)
        requests = await cursor.to_list(length=100)
        
        for req in requests:
            req.pop("_id", None)
        
        return requests

    async def get_request_stats(self) -> Dict[str, Any]:
        """Get deletion request statistics"""
        total = await self.requests_collection.count_documents({})
        pending = await self.get_pending_count()
        completed = await self.requests_collection.count_documents({"status": "completed"})
        rejected = await self.requests_collection.count_documents({"status": "rejected"})
        
        return {
            "stats": {
                "total": total,
                "pending": pending,
                "completed": completed,
                "rejected": rejected
            }
        }

    async def approve_request(self, request_id: str, admin_id: str, logger: ComplianceLogger) -> Optional[Dict]:
        """Approve a deletion request and execute it"""
        request = await self.requests_collection.find_one({"request_id": request_id, "status": "pending"})
        if not request:
            return None
        
        # Update request
        await self.requests_collection.update_one(
            {"request_id": request_id},
            {
                "$set": {
                    "status": "approved",
                    "approved_by": admin_id,
                    "approved_at": datetime.utcnow().isoformat() + "Z"
                }
            }
        )
        
        # Execute based on type
        if request["request_type"] == "delete_all":
            await self.delete_all_user_data(request["user_id"], request_id, logger)
        else:
            await self.delete_field(
                request["user_id"], 
                request["field"], 
                None, 
                request_id, 
                logger
            )
        
        return {"status": "approved", "request_id": request_id}

    async def reject_request(self, request_id: str, admin_id: str, reason: str) -> Optional[Dict]:
        """Reject a deletion request"""
        result = await self.requests_collection.update_one(
            {"request_id": request_id, "status": "pending"},
            {
                "$set": {
                    "status": "rejected",
                    "rejected_by": admin_id,
                    "rejection_reason": reason,
                    "rejected_at": datetime.utcnow().isoformat() + "Z"
                }
            }
        )
        
        if result.modified_count == 1:
            return {"status": "rejected", "request_id": request_id, "reason": reason}
        
        return None

    async def get_user_requests(self, user_id: str) -> list:
        """Get all deletion requests for a user"""
        cursor = self.requests_collection.find({"user_id": user_id}).sort("created_at", -1)
        requests = await cursor.to_list(length=100)
        
        for req in requests:
            req.pop("_id", None)
        
        return requests

    async def _get_affected_systems(self, user_id: str, field: Optional[str] = None) -> List[str]:
        """Determine which systems will be affected by a deletion"""
        user_map = await self.data_svc.get_user_data_map(user_id)
        systems = set()
        
        if user_map and user_map.get("locations"):
            for loc in user_map["locations"]:
                if not field or loc.get("field") == field:
                    systems.add(loc["system"])
        
        # Default systems if none found
        if not systems:
            systems = {"MongoDB", "AWS S3", "PostgreSQL", "Log Files"}
        
        return list(systems)