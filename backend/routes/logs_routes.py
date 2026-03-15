from fastapi import APIRouter, Query, Depends
from services.compliance_logger import ComplianceLogger
from app.database import get_db
from typing import Optional

router = APIRouter()

def get_compliance_logger(db=Depends(get_db)):
    return ComplianceLogger(db)

@router.get("/compliance-logs")
async def get_compliance_logs(
    user_id: Optional[str] = Query(None, description="Filter by user ID"),
    action: Optional[str] = Query(None, description="Filter by action"),
    limit: int = Query(100, description="Max number of logs to return"),
    offset: int = Query(0, description="Offset for pagination"),
    logger: ComplianceLogger = Depends(get_compliance_logger)
):
    """Retrieve compliance logs with filters"""
    logs = await logger.get_logs(
        user_id=user_id, 
        action=action,
        limit=limit, 
        offset=offset
    )
    return logs

@router.get("/compliance-logs/stats")
async def get_log_stats(
    logger: ComplianceLogger = Depends(get_compliance_logger)
):
    """Get statistics about compliance logs"""
    return await logger.get_stats()