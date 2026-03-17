from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from datetime import datetime
from bson import ObjectId
from app.core.database import lab_requests_collection, patients_collection, invoices_collection
from app.core.security import get_current_user, get_current_staff, get_current_lab_tech
from app.models.lab_request import LabRequest, UpdateLabStatus
from app.core.audit_logger import log_audit
import math
import shutil
import os

router = APIRouter()

# Ensure lab reports upload dir exists
os.makedirs("static/reports", exist_ok=True)

ALLOWED_FILE_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/jpg"]
MAX_FILE_SIZE_MB = 5

@router.get("/api/labs/requests")
async def get_lab_requests(
    current_user: dict = Depends(get_current_staff), 
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    search: str = "",
    status: str = ""
):
    skip = (page - 1) * limit
    query = {"is_deleted": {"$ne": True}}
    
    if search:
        query["patient_name"] = {"$regex": search, "$options": "i"}
    if status:
        query["status"] = status
        
    cursor = lab_requests_collection.find(query).sort("created_at", -1).skip(skip).limit(limit)
    requests = await cursor.to_list(length=limit)
    
    total = await lab_requests_collection.count_documents(query)
    
    for req in requests:
        req["_id"] = str(req["_id"])
        
    return {
        "data": requests,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": math.ceil(total / limit) if total > 0 else 1
    }

@router.post("/api/labs/requests/{request_id}/upload_result")
async def fulfill_lab_request(
    request_id: str,
    file: UploadFile = File(...),
    cost: float = Form(0.0),
    current_user: dict = Depends(get_current_lab_tech)
):
    """Uploads a PDF lab result with file validation."""
    
    # ── File Validation ───────────────────────────────────────────
    if file.content_type not in ALLOWED_FILE_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid file type '{file.content_type}'. Allowed: PDF, PNG, JPG.")
    
    # Check file size (read content for size check)
    content = await file.read()
    if len(content) > MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"File too large. Maximum size is {MAX_FILE_SIZE_MB}MB.")
    await file.seek(0)  # Reset file pointer
    
    # 1. Get the request
    lab_req = await lab_requests_collection.find_one({"_id": ObjectId(request_id), "is_deleted": {"$ne": True}})
    if not lab_req:
        raise HTTPException(status_code=404, detail="Lab request not found")
        
    if lab_req["status"] == "completed":
        raise HTTPException(status_code=400, detail="Lab request is already completed")
        
    # 2. Save the file locally
    safe_filename = f"lab_{request_id}_{file.filename.replace(' ', '_')}"
    file_path = os.path.join("static", "reports", safe_filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    file_url = f"/static/reports/{safe_filename}"
    
    # 3. Add to Patient Profile
    await patients_collection.update_one(
        {"_id": ObjectId(lab_req["patient_id"])},
        {"$push": {
            "lab_reports": {
                "filename": file.filename, 
                "url": file_url, 
                "uploaded_at": datetime.utcnow(),
                "test_name": lab_req.get("test_name", "Lab Test")
            }
        }}
    )

    # 4. Update the Request status
    await lab_requests_collection.update_one(
        {"_id": ObjectId(request_id)},
        {"$set": {
            "status": "completed",
            "result_url": file_url,
            "completed_at": datetime.utcnow(),
            "completed_by": current_user["email"]
        }}
    )

    # 5. Auto-generate Invoice if a fee was specified
    if cost > 0:
        new_invoice = {
            "patient_id": lab_req["patient_id"],
            "patient_name": lab_req["patient_name"],
            "items": [{
                "description": f"Lab Test: {lab_req['test_name']}",
                "quantity": 1,
                "unit_price": cost,
                "total": cost,
                "type": "lab"
            }],
            "subtotal": cost,
            "tax": 0.0,
            "total_amount": cost,
            "status": "pending",
            "created_at": datetime.utcnow(),
            "created_by": "SYSTEM (Lab)",
            "is_deleted": False,
            "notes": f"Generated from Lab Request #{request_id[-6:].upper()}"
        }
        await invoices_collection.insert_one(new_invoice)
    
    await log_audit(current_user["email"], "COMPLETE_LAB_REQUEST", request_id, {"patient": lab_req["patient_name"], "file": file.filename})
    return {"message": "Lab request completed successfully", "url": file_url}
    
@router.put("/api/labs/requests/{request_id}/cancel")
async def cancel_lab_request(request_id: str, current_user: dict = Depends(get_current_lab_tech)):
    result = await lab_requests_collection.update_one(
        {"_id": ObjectId(request_id), "status": "pending"},
        {"$set": {"status": "cancelled"}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=400, detail="Request not found or cannot be cancelled")
        
    await log_audit(current_user["email"], "CANCEL_LAB_REQUEST", request_id, {})
    return {"message": "Lab request cancelled successfully"}
