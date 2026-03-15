# models/consent_model.py
from pydantic import BaseModel
from typing import Optional, List

class ConsentBase(BaseModel):
    purpose: str
    status: str = "active"  # active, withdrawn, pending
    granted_at: Optional[str] = None
    expiry_date: Optional[str] = None
    third_party_sharing: bool = False

class ConsentCreate(ConsentBase):
    user_id: str

class ConsentResponse(ConsentBase):
    consent_id: str
    user_id: str
    granted_at: str
    withdrawn_at: Optional[str] = None

class ConsentWithdraw(BaseModel):
    consent_id: str
    user_id: str
    reason: Optional[str] = None