from typing import List, Dict, Any, Optional
from datetime import datetime
from bson import ObjectId
import random

class ConsentService:
    def __init__(self, db):
        self.db = db
        self.collection = db.consents

    async def get_user_consents(self, user_id: str) -> List[Dict[str, Any]]:
        """Get all consents for a user"""
        cursor = self.collection.find({"user_id": user_id})
        consents = await cursor.to_list(length=100)
        
        # Format response
        for c in consents:
            c["consent_id"] = str(c["_id"])
            c.pop("_id", None)
        
        return consents

    async def create_consent(self, consent_data) -> Dict[str, Any]:
        """Create a new consent"""
        consent_dict = consent_data.dict()
        consent_dict["granted_at"] = datetime.utcnow().isoformat() + "Z"
        consent_dict["status"] = "active"
        
        result = await self.collection.insert_one(consent_dict)
        
        consent = await self.collection.find_one({"_id": result.inserted_id})
        consent["consent_id"] = str(consent["_id"])
        consent.pop("_id", None)
        
        return consent

    async def get_active_count(self) -> int:
        """Get count of active consents"""
        return await self.collection.count_documents({"status": "active"})

    async def withdraw_consent(self, consent_id: str, user_id: str, reason: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """Withdraw a consent"""
        result = await self.collection.update_one(
            {"_id": ObjectId(consent_id), "user_id": user_id, "status": "active"},
            {
                "$set": {
                    "status": "withdrawn",
                    "withdrawn_at": datetime.utcnow().isoformat() + "Z",
                    "withdrawal_reason": reason
                }
            }
        )
        
        if result.modified_count == 1:
            consent = await self.collection.find_one({"_id": ObjectId(consent_id)})
            consent["consent_id"] = str(consent["_id"])
            consent.pop("_id")
            return consent
        
        return None

    async def get_stats(self) -> Dict[str, Any]:
        """Get consent statistics"""
        total = await self.collection.count_documents({})
        active = await self.get_active_count()
        withdrawn = await self.collection.count_documents({"status": "withdrawn"})
        
        return {
            "total": total,
            "active": active,
            "withdrawn": withdrawn,
            "compliance_rate": int((active / max(total, 1)) * 100)
        }

    async def calculate_dynamic_score(self, user_id: str) -> dict:
        """Calculate a dynamic compliance score based on user's data state"""
        from services.data_mapping_service import DataMappingService
        
        data_svc = DataMappingService(self.db)
        
        # Get user data
        user = await data_svc.get_user_by_id(user_id)
        if not user:
            return {"score": 0, "breakdown": []}
        
        # Define weights for different data types
        weights = {
            "aadhaar": 30,
            "pan": 25,
            "phone": 20,
            "email": 15,
            "address": 10
        }
        
        # Calculate risk based on what data exists
        total_weight = 0
        risk_factors = []
        
        for field, weight in weights.items():
            if user.get(field):
                total_weight += weight
                risk_factors.append({
                    "field": field,
                    "weight": weight,
                    "status": "present",
                    "color": "#ef4444"
                })
            else:
                risk_factors.append({
                    "field": field,
                    "weight": 0,
                    "status": "protected",
                    "color": "#10b981"
                })
        
        # Base score is 100 minus total weight of present data
        base_score = max(0, 100 - total_weight)
        
        # Check consent status (adds up to 10 bonus points)
        consents = await self.get_user_consents(user_id)
        active_consents = sum(1 for c in consents if c["status"] == "active")
        consent_bonus = min(10, active_consents * 2)
        
        # Final score
        final_score = min(100, base_score + consent_bonus)
        
        return {
            "score": final_score,
            "breakdown": risk_factors,
            "consent_bonus": consent_bonus,
            "next_milestone": self._get_next_milestone(final_score)
        }
    
    def _get_next_milestone(self, score):
        if score < 60:
            return {"target": 60, "message": "Remove 1 sensitive field to reach 60%"}
        elif score < 80:
            return {"target": 80, "message": "Review consent settings to reach 80%"}
        else:
            return {"target": 100, "message": "Perfect score achievable by removing all sensitive data"}