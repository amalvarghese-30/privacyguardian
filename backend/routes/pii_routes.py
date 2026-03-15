from fastapi import APIRouter, HTTPException, Query, Depends, UploadFile, File, BackgroundTasks
from services.pii_detection_service import PIIDetectionService
from services.data_mapping_service import DataMappingService
from app.database import get_db
from typing import Optional
import pandas as pd
import io
from datetime import datetime

router = APIRouter()

def get_pii_service():
    return PIIDetectionService()

def get_data_mapping_service(db=Depends(get_db)):
    return DataMappingService(db)

@router.post("/detect-pii")
async def detect_pii(
    request: dict,
    pii_svc: PIIDetectionService = Depends(get_pii_service)
):
    """Detect PII type from a given input value"""
    value = request.get("value", "")
    if not value:
        raise HTTPException(status_code=400, detail="value is required")
    
    pii_type = pii_svc.detect_type(value)
    
    return {
        "input_value": value,
        "pii_type": pii_type
    }

@router.get("/pii-detection")
async def detect_pii_with_locations(
    value: str = Query(..., description="Value to detect PII type"),
    pii_svc: PIIDetectionService = Depends(get_pii_service),
    mapping_svc: DataMappingService = Depends(get_data_mapping_service)
):
    """Detect PII type and find where it appears in the system"""
    pii_type = pii_svc.detect_type(value)
    locations = await mapping_svc.find_value_in_locations(value)
    
    return {
        "input_value": value,
        "type": pii_type,
        "locations_found": locations
    }

@router.post("/scan-file")
async def scan_file_for_pii(
    file: UploadFile = File(...),
    pii_svc: PIIDetectionService = Depends(get_pii_service)
):
    """Scan uploaded file for PII and return findings"""
    
    # Read file content
    content = await file.read()
    
    # Determine file type and parse
    results = {
        "filename": file.filename,
        "total_rows": 0,
        "pii_found": {},
        "summary": {},
        "recommendations": []
    }
    
    try:
        if file.filename.endswith('.csv'):
            # Parse CSV
            import csv
            from io import StringIO
            
            csv_content = StringIO(content.decode('utf-8'))
            reader = csv.DictReader(csv_content)
            
            rows = list(reader)
            results["total_rows"] = len(rows)
            
            # Scan each cell
            for row_idx, row in enumerate(rows):
                for col, value in row.items():
                    if value and value.strip():
                        pii_type = pii_svc.detect_type(value)
                        if pii_type != "unknown":
                            if col not in results["pii_found"]:
                                results["pii_found"][col] = []
                            
                            results["pii_found"][col].append({
                                "row": row_idx + 2,  # +2 for header and 1-index
                                "value": mask_value(value),
                                "type": pii_type
                            })
                            
                            # Update summary
                            if pii_type not in results["summary"]:
                                results["summary"][pii_type] = 0
                            results["summary"][pii_type] += 1
        
        elif file.filename.endswith(('.xlsx', '.xls')):
            # Parse Excel
            df = pd.read_excel(io.BytesIO(content))
            results["total_rows"] = len(df)
            
            for col in df.columns:
                for idx, value in df[col].items():
                    if pd.notna(value) and str(value).strip():
                        pii_type = pii_svc.detect_type(str(value))
                        if pii_type != "unknown":
                            if col not in results["pii_found"]:
                                results["pii_found"][col] = []
                            
                            results["pii_found"][col].append({
                                "row": idx + 2,
                                "value": mask_value(str(value)),
                                "type": pii_type
                            })
                            
                            if pii_type not in results["summary"]:
                                results["summary"][pii_type] = 0
                            results["summary"][pii_type] += 1
        
        # Add recommendations
        results["recommendations"] = generate_recommendations(results["summary"])
        
        return results
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error processing file: {str(e)}")

@router.post("/pii-flow/simulate")
async def simulate_pii_flow(
    request: dict,
    background_tasks: BackgroundTasks,
    data_svc: DataMappingService = Depends(get_data_mapping_service),
    pii_svc: PIIDetectionService = Depends(get_pii_service)
):
    """Simulate PII data flowing through systems for visualization"""
    user_id = request.get("user_id", "user_001")
    pii_type = request.get("pii_type", "aadhaar")
    
    # Get the actual value from user data
    user = await data_svc.get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    value = user.get(pii_type)
    if not value:
        value = f"Sample {pii_type} value"
    
    # Find where this value exists
    locations = await data_svc.find_value_in_locations(value)
    
    # Create a flow path (order matters for visualization)
    flow_path = []
    for loc in locations:
        parts = loc.split('.')
        flow_path.append({
            "system": parts[0],
            "location": loc,
            "status": "active"
        })
    
    # If no locations found, provide mock flow
    if not flow_path:
        flow_path = [
            {"system": "MongoDB", "location": "MongoDB.users", "status": "active"},
            {"system": "AWS S3", "location": "AWS S3.backup", "status": "active"},
            {"system": "PostgreSQL", "location": "PostgreSQL.analytics", "status": "active"},
            {"system": "Log Files", "location": "Logs.system", "status": "active"}
        ]
    
    return {
        "success": True,
        "pii_type": pii_type,
        "value": mask_value(value),
        "flow": flow_path,
        "timestamp": datetime.utcnow().isoformat() + "Z"
    }

def mask_value(value):
    if not value or len(value) < 8:
        return value
    return value[:4] + "..." + value[-4:]

def generate_recommendations(summary):
    recs = []
    total_pii = sum(summary.values())
    
    if total_pii == 0:
        recs.append("✅ No PII detected in this file")
    else:
        recs.append(f"⚠️ Found {total_pii} instances of PII")
        
        for pii_type, count in summary.items():
            if count > 5:
                recs.append(f"• High volume of {pii_type.upper()} data ({count} instances)")
        
        recs.append("💡 Recommendation: Anonymize or encrypt this file before storage")
        recs.append("📋 Consider applying data minimization principles")
    
    return recs