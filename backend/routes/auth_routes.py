from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from datetime import datetime, timedelta
from typing import Optional
import jwt
from passlib.context import CryptContext

from app.config import settings
from app.database import get_db
from models.user_model import UserCreate, UserResponse, TokenResponse, UserLogin
from services.data_mapping_service import DataMappingService
from utils.helpers import create_access_token, verify_password, get_password_hash

router = APIRouter(prefix="/auth", tags=["Authentication"])

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")

def get_data_service(db=Depends(get_db)):
    return DataMappingService(db)

@router.post("/register", response_model=TokenResponse)
async def register(user_data: UserCreate, data_svc: DataMappingService = Depends(get_data_service)):
    """Register a new user"""
    # Check if user exists
    existing = await data_svc.get_user_by_email(user_data.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user_dict = user_data.dict()
    user_dict.pop("password")
    
    # Hash password
    hashed_password = get_password_hash(user_data.password)
    
    # Generate user ID
    from bson import ObjectId
    user_id = str(ObjectId())
    
    # Store user
    user_doc = {
        "_id": ObjectId(user_id),
        "user_id": user_id,
        **user_dict,
        "hashed_password": hashed_password,
        "created_at": datetime.utcnow().isoformat() + "Z",
        "updated_at": datetime.utcnow().isoformat() + "Z"
    }
    
    await data_svc.db.users.insert_one(user_doc)
    
    # Create token
    access_token = create_access_token(data={"sub": user_id, "email": user_data.email})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user_id,
        "name": user_data.name,
        "email": user_data.email
    }

@router.post("/login", response_model=TokenResponse)
async def login(login_data: UserLogin, data_svc: DataMappingService = Depends(get_data_service)):
    """Login user"""
    user = await data_svc.get_user_by_email(login_data.email)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not verify_password(login_data.password, user.get("hashed_password", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    access_token = create_access_token(data={"sub": user["user_id"], "email": user["email"]})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user["user_id"],
        "name": user.get("name", ""),
        "email": user["email"]
    }

@router.post("/token", response_model=TokenResponse)
async def token(form_data: OAuth2PasswordRequestForm = Depends(), data_svc: DataMappingService = Depends(get_data_service)):
    """OAuth2 compatible token endpoint"""
    user = await data_svc.get_user_by_email(form_data.username)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not verify_password(form_data.password, user.get("hashed_password", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    access_token = create_access_token(data={"sub": user["user_id"], "email": user["email"]})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user["user_id"],
        "name": user.get("name", ""),
        "email": user["email"]
    }

async def get_current_user(token: str = Depends(oauth2_scheme), data_svc: DataMappingService = Depends(get_data_service)):
    """Get current user from token"""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = await data_svc.get_user_by_id(user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    
    return user