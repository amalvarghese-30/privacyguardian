from typing import Optional, List, Dict, Any
from datetime import datetime
from bson import ObjectId

class ComplianceLogger:
    def __init__(self, db):
        self.db = db
        self.collection = db.compliance_logs

    async def log(self, entry: Dict[str, Any]):
        """Insert a log entry with timestamp"""
        if "timestamp" not in entry:
            entry["timestamp"] = datetime.utcnow().isoformat() + "Z"
        
        await self.collection.insert_one(entry)
        return entry

    async def get_logs(
        self, 
        user_id: Optional[str] = None, 
        action: Optional[str] = None,
        limit: int = 100,
        offset: int = 0
    ) -> List[Dict[str, Any]]:
        """Get logs with filters"""
        query = {}
        if user_id:
            query["user_id"] = user_id
        if action:
            query["action"] = action
            
        cursor = self.collection.find(query).sort("timestamp", -1).skip(offset).limit(limit)
        logs = await cursor.to_list(length=limit)
        
        # Format response
        result = []
        for log in logs:
            log["log_id"] = str(log["_id"])
            log.pop("_id", None)
            result.append(log)
        
        return result

    async def get_stats(self) -> Dict[str, Any]:
        """Get statistics about logs"""
        total = await self.collection.count_documents({})
        
        # Count by action
        pipeline = [
            {"$group": {"_id": "$action", "count": {"$sum": 1}}}
        ]
        cursor = self.collection.aggregate(pipeline)
        action_counts = {}
        async for doc in cursor:
            action_counts[doc["_id"]] = doc["count"]
        
        # Recent activity
        recent = await self.collection.find().sort("timestamp", -1).limit(5).to_list(5)
        
        return {
            "total_logs": total,
            "action_counts": action_counts,
            "recent": [
                {"log_id": str(log["_id"]), "action": log.get("action"), "timestamp": log.get("timestamp")}
                for log in recent
            ]
        }