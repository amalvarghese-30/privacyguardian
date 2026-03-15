from fastapi import APIRouter, Depends, Query
from services.data_mapping_service import DataMappingService
from services.consent_service import ConsentService
from services.deletion_service import DeletionService
from app.database import get_db
from typing import Optional

router = APIRouter()

def get_data_service(db=Depends(get_db)):
    return DataMappingService(db)

def get_consent_service(db=Depends(get_db)):
    return ConsentService(db)

def get_deletion_service(db=Depends(get_db)):
    return DeletionService(db)

@router.get("/stats")
async def get_stats(
    data_svc: DataMappingService = Depends(get_data_service),
    consent_svc: ConsentService = Depends(get_consent_service),
    deletion_svc: DeletionService = Depends(get_deletion_service)
):
    """Get dashboard statistics"""
    total_users = await data_svc.get_total_users()
    total_locations = await data_svc.get_total_locations()
    pending = await deletion_svc.get_pending_count()
    active_consents = await consent_svc.get_active_count()
    
    return {
        "totalUsers": total_users,
        "pendingRequests": pending,
        "dataLocations": total_locations,
        "complianceScore": await calculate_compliance_score(data_svc, consent_svc),
        "activeConsents": active_consents
    }

@router.get("/data-locations")
async def get_data_locations(
    data_svc: DataMappingService = Depends(get_data_service)
):
    """Get all data locations summary"""
    return await data_svc.get_all_locations_summary()

@router.get("/recent-activity")
async def get_recent_activity(
    limit: int = Query(10, ge=1, le=100),
    data_svc: DataMappingService = Depends(get_data_service)
):
    """Get recent activity"""
    return await data_svc.get_recent_activity(limit)

@router.get("/pending-requests")
async def get_pending_requests(
    deletion_svc: DeletionService = Depends(get_deletion_service)
):
    """Get pending deletion requests"""
    return await deletion_svc.get_pending_requests()

async def calculate_compliance_score(data_svc, consent_svc):
    """Calculate overall compliance score"""
    # This would be more sophisticated in production
    total_users = await data_svc.get_total_users()
    active_consents = await consent_svc.get_active_count()
    
    if total_users == 0:
        return 0
    
    consent_rate = (active_consents / total_users) * 100
    return min(100, int(consent_rate))