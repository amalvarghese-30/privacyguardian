from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import connect_to_mongo, close_mongo_connection
from routes import (
    dashboard_routes,
    user_routes,
    deletion_routes,
    consent_routes,
    logs_routes,
    pii_routes,
    chatbot_routes,
)

# 1. Create FastAPI app
app = FastAPI(
    title="PrivacyGuardian API",
    description="Unified Data Compliance Platform for DPDP Act 2023",
    version="1.0.0"
)

# 2. Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:5000",
        "http://127.0.0.1:5000",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 3. Include routers
app.include_router(dashboard_routes.router, prefix="/api", tags=["Dashboard"])
app.include_router(user_routes.router, prefix="/api", tags=["User"])
app.include_router(deletion_routes.router, prefix="/api", tags=["Deletion"])
app.include_router(consent_routes.router, prefix="/api", tags=["Consent"])
app.include_router(logs_routes.router, prefix="/api", tags=["Logs"])
app.include_router(pii_routes.router, prefix="/api", tags=["PII"])
app.include_router(chatbot_routes.router, prefix="/api", tags=["Chatbot"])

# 4. Event handlers
@app.on_event("startup")
async def startup_event():
    await connect_to_mongo()

@app.on_event("shutdown")
async def shutdown_event():
    await close_mongo_connection()

@app.get("/")
async def root():
    return {"message": "🚀 PrivacyGuardian API is running"}

@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}