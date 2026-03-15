# routes/user_routes.py
from fastapi import APIRouter, HTTPException, Query, Depends
from services.data_mapping_service import DataMappingService
from models.user_model import UserResponse, UserUpdate
from app.database import get_db
from typing import Optional

router = APIRouter()

def get_data_mapping_service(db=Depends(get_db)):
    return DataMappingService(db)

@router.get("/user/{user_id}", response_model=UserResponse)
async def get_user_data(
    user_id: str,
    data_svc: DataMappingService = Depends(get_data_mapping_service)
):
    """Retrieve all personal data for a user"""
    user = await data_svc.get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Format response
    user["user_id"] = user.get("user_id", user_id)
    return user

@router.put("/user/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: str,
    update: UserUpdate,
    data_svc: DataMappingService = Depends(get_data_mapping_service)
):
    """Update user's personal information"""
    update_dict = update.dict(exclude_unset=True)
    update_dict.pop("user_id", None)
    
    updated = await data_svc.update_user(user_id, update_dict)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found or update failed")
    
    updated["user_id"] = updated.get("user_id", user_id)
    return updated

@router.get("/data-map")
async def get_data_map(
    user_id: str = Query(..., description="User ID"),
    data_svc: DataMappingService = Depends(get_data_mapping_service)
):
    """Get data map for a specific user (where their data resides)"""
    mapping = await data_svc.get_user_data_map(user_id)
    if not mapping:
        raise HTTPException(status_code=404, detail="User data map not found")
    
    # Format response for frontend
    user_email = mapping.get("email", "unknown")
    locations = []
    
    for loc in mapping.get("locations", []):
        container = loc.get('collection') or loc.get('bucket') or loc.get('table') or ''
        locations.append(f"{loc['system']} {container}".strip())
    
    return {
        "user": user_email,
        "locations": locations
    }

@router.get("/user/{user_id}/download")
async def download_user_data(
    user_id: str,
    data_svc: DataMappingService = Depends(get_data_mapping_service)
):
    """Download user data as JSON file"""
    user = await data_svc.get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Remove sensitive fields for download
    user_data = {k: v for k, v in user.items() if not k.startswith('_')}
    
    # Return as downloadable file
    from fastapi.responses import JSONResponse
    from starlette.responses import Response
    import json
    
    content = json.dumps(user_data, indent=2, default=str)
    
    return Response(
        content=content,
        media_type="application/json",
        headers={
            "Content-Disposition": f"attachment; filename=user-data-{user_id}.json"
        }
    )