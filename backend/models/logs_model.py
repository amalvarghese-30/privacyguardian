# models/logs_model.py
from pydantic import BaseModel
from typing import Optional, Any, Dict, List

class LogEntry(BaseModel):
    log_id: str
    user_id: str
    user_email: Optional[str] = None
    action: str
    field: Optional[str] = None
    systems_cleaned: Optional[int] = None
    status: str
    timestamp: str
    details: Optional[Dict[str, Any]] = None
    ip_address: Optional[str] = None

class ComplianceLogResponse(BaseModel):
    logs: List[LogEntry]
    total: int