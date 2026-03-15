from .base_connector import BaseConnector
from typing import Dict, Any, Optional, List

class MongoDBConnector(BaseConnector):
    def __init__(self, db):
        self.db = db

    async def delete_all(self, location: Dict[str, Any], user_id: str) -> bool:
        """Delete user document from MongoDB collection"""
        collection_name = location.get("collection")
        if not collection_name:
            return False
        
        collection = self.db[collection_name]
        
        # Try to delete by user_id field
        result = await collection.delete_one({"user_id": user_id})
        
        # If no document found, try by _id
        if result.deleted_count == 0:
            try:
                from bson import ObjectId
                result = await collection.delete_one({"_id": ObjectId(user_id)})
            except:
                pass
                
        return result.deleted_count > 0

    async def delete_field(self, location_path: str, value: str, metadata: Optional[Dict] = None) -> bool:
        """Delete field from MongoDB document"""
        # location_path like "MongoDB.users.aadhaar"
        parts = location_path.split('.')
        if len(parts) < 3:
            return False
            
        collection_name = parts[1]
        field = parts[2]
        
        collection = self.db[collection_name]
        
        # Find document containing this value
        doc = await collection.find_one({field: value})
        if not doc:
            return False
            
        # Remove the field
        result = await collection.update_one(
            {"_id": doc["_id"]},
            {"$unset": {field: ""}}
        )
        
        return result.modified_count > 0

    async def search_value(self, value: str, metadata: Optional[Dict] = None) -> List[str]:
        """Search for value across all collections"""
        results = []
        collections = await self.db.list_collection_names()
        
        for collection_name in collections:
            collection = self.db[collection_name]
            
            # Search in all string fields
            async for doc in collection.find({}):
                for field, field_value in doc.items():
                    if field_value == value:
                        results.append(f"MongoDB.{collection_name}.{field}")
                        
        return results