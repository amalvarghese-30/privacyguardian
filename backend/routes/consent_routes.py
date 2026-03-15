from fastapi import APIRouter, HTTPException, Query, Depends
from services.consent_service import ConsentService
from models.consent_model import ConsentResponse, ConsentWithdraw, ConsentCreate
from app.database import get_db
from typing import List

router = APIRouter()

def get_consent_service(db=Depends(get_db)):
    return ConsentService(db)

@router.get("/consents", response_model=List[ConsentResponse])
async def get_consents(
    user_id: str = Query(..., description="User ID"),
    consent_svc: ConsentService = Depends(get_consent_service)
):
    """Get all consents for a user"""
    consents = await consent_svc.get_user_consents(user_id)
    return consents

@router.post("/consents", response_model=ConsentResponse)
async def create_consent(
    consent: ConsentCreate,
    consent_svc: ConsentService = Depends(get_consent_service)
):
    """Create a new consent"""
    result = await consent_svc.create_consent(consent)
    return result

@router.post("/withdraw-consent", response_model=ConsentResponse)
async def withdraw_consent(
    request: ConsentWithdraw,
    consent_svc: ConsentService = Depends(get_consent_service)
):
    """Withdraw a specific consent"""
    result = await consent_svc.withdraw_consent(
        request.consent_id, 
        request.user_id,
        request.reason
    )
    if not result:
        raise HTTPException(status_code=404, detail="Consent not found or already withdrawn")
    return result

@router.get("/consents/stats")
async def get_consent_stats(
    consent_svc: ConsentService = Depends(get_consent_service)
):
    """Get consent statistics"""
    return await consent_svc.get_stats()