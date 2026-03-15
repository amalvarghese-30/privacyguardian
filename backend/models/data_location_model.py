# models/data_location_model.py
from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class LocationEntry(BaseModel):
    system: str
    type: str  # database, cloud, file, cache, api
    database: Optional[str] = None
    collection: Optional[str] = None
    bucket: Optional[str] = None
    table: Optional[str] = None
    field: Optional[str] = None
    value: Optional[str] = None
    file_path: Optional[str] = None
    records: Optional[int] = None
    status: str = "active"

class DataLocation(BaseModel):
    user_id: str
    email: Optional[str] = None
    locations: List[LocationEntry]
    last_updated: str

class LocationSummary(BaseModel):
    system: str
    type: str
    count: int
    records: int
    status: str