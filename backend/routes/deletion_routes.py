from fastapi import APIRouter, HTTPException, BackgroundTasks, Depends, Query
from services.deletion_service import DeletionService
from services.compliance_logger import ComplianceLogger
from app.database import get_db
from pydantic import BaseModel
from typing import Optional, List

router = APIRouter()

class DeleteUserRequest(BaseModel):
    user_id: str
    reason: Optional[str] = None

class DeleteFieldRequest(BaseModel):
    user_id: str
    field: str
    value: Optional[str] = None
    reason: Optional[str] = None

class DeletionRequest(BaseModel):
    request_id: str
    user_id: str
    user_name: Optional[str] = None
    user_email: Optional[str] = None
    request_type: str
    field: Optional[str] = None
    status: str
    created_at: str
    systems_affected: List[str] = []

def get_deletion_service(db=Depends(get_db)):
    return DeletionService(db)

def get_compliance_logger(db=Depends(get_db)):
    return ComplianceLogger(db)

@router.post("/delete-user")
async def delete_user(
    request: DeleteUserRequest,
    background_tasks: BackgroundTasks,
    deletion_svc: DeletionService = Depends(get_deletion_service),
    logger: ComplianceLogger = Depends(get_compliance_logger)
):
    """Delete all personal data of a user across all systems"""
    # Create deletion request
    deletion_request = await deletion_svc.create_deletion_request(
        user_id=request.user_id,
        request_type="delete_all",
        reason=request.reason
    )
    
    # Start background task
    background_tasks.add_task(
        deletion_svc.delete_all_user_data, 
        request.user_id, 
        deletion_request["request_id"],
        logger
    )
    
    return {
        "status": "processing", 
        "message": f"Deletion of all data for user {request.user_id} started",
        "request_id": deletion_request["request_id"]
    }

@router.post("/delete-field")
async def delete_field(
    request: DeleteFieldRequest,
    background_tasks: BackgroundTasks,
    deletion_svc: DeletionService = Depends(get_deletion_service),
    logger: ComplianceLogger = Depends(get_compliance_logger)
):
    """Delete a specific PII field for a user"""
    # Create deletion request
    deletion_request = await deletion_svc.create_deletion_request(
        user_id=request.user_id,
        request_type="delete_field",
        field=request.field,
        reason=request.reason
    )
    
    # Start background task
    background_tasks.add_task(
        deletion_svc.delete_field, 
        request.user_id, 
        request.field, 
        request.value,
        deletion_request["request_id"],
        logger
    )
    
    return {
        "status": "processing", 
        "message": f"Deletion of {request.field} for user {request.user_id} started",
        "request_id": deletion_request["request_id"]
    }

@router.get("/deletion-requests/stats")
async def get_deletion_stats(
    deletion_svc: DeletionService = Depends(get_deletion_service)
):
    """Get deletion request statistics"""
    return await deletion_svc.get_request_stats()

@router.get("/deletion-requests/pending")
async def get_pending_deletions(
    deletion_svc: DeletionService = Depends(get_deletion_service)
):
    """Get all pending deletion requests"""
    requests = await deletion_svc.get_pending_requests()
    return {"requests": requests}

@router.post("/deletion-requests/{request_id}/approve")
async def approve_deletion_request(
    request_id: str,
    admin_id: str = Query(...),
    deletion_svc: DeletionService = Depends(get_deletion_service),
    logger: ComplianceLogger = Depends(get_compliance_logger)
):
    """Approve a deletion request"""
    result = await deletion_svc.approve_request(request_id, admin_id, logger)
    if not result:
        raise HTTPException(status_code=404, detail="Request not found")
    return result

@router.post("/deletion-requests/{request_id}/reject")
async def reject_deletion_request(
    request_id: str,
    admin_id: str = Query(...),
    reason: str = Query(...),
    deletion_svc: DeletionService = Depends(get_deletion_service)
):
    """Reject a deletion request"""
    result = await deletion_svc.reject_request(request_id, admin_id, reason)
    if not result:
        raise HTTPException(status_code=404, detail="Request not found")
    return result

@router.get("/deletion-requests/user/{user_id}")
async def get_user_requests(
    user_id: str,
    deletion_svc: DeletionService = Depends(get_deletion_service)
):
    """Get all deletion requests for a user"""
    requests = await deletion_svc.get_user_requests(user_id)
    return {"success": True, "requests": requests}