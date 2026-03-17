from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime, time
from bson import ObjectId
from app.core.database import queue_collection, patients_collection
from app.core.security import get_current_user, get_current_doctor, get_current_staff
from app.models.queue import QueueToken, TokenStatus
from app.core.audit_logger import log_audit

router = APIRouter()

def get_today_range():
    today = datetime.utcnow().date()
    start = datetime.combine(today, time.min)
    end = datetime.combine(today, time.max)
    return start, end

@router.post("/api/queue/generate")
async def generate_token(token_data: QueueToken, current_user: dict = Depends(get_current_staff)):
    """Generate a sequential token for today with optional AI triage"""
    start, end = get_today_range()
    
    # 1. Verify Patient
    patient = await patients_collection.find_one({"_id": ObjectId(token_data.patient_id)})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # 2. Check if patient already has a waiting token today
    existing = await queue_collection.find_one({
        "patient_id": token_data.patient_id,
        "created_at": {"$gte": start, "$lte": end},
        "status": {"$in": [TokenStatus.waiting.value, TokenStatus.in_progress.value]}
    })
    if existing:
        raise HTTPException(status_code=400, detail=f"Patient already has an active token (#{existing['token_number']})")

    # 3. Calculate next token number for TODAY
    cursor = queue_collection.find({
        "created_at": {"$gte": start, "$lte": end}
    }).sort("token_number", -1).limit(1)
    
    last_token_list = await cursor.to_list(length=1)
    next_number = (last_token_list[0]["token_number"] + 1) if last_token_list else 1

    # 4. AI Triaging (properly async)
    triage_priority = "Normal (Green)"
    if token_data.symptoms:
        try:
            from app.services.ai_service import analyze_symptoms_ai
            ai_analysis = await analyze_symptoms_ai(token_data.symptoms)
            
            analysis_lower = ai_analysis.lower()
            if "emergency" in analysis_lower or "immediate" in analysis_lower or "severe" in analysis_lower:
                triage_priority = "High (Red)"
            elif "urgent" in analysis_lower or "soon" in analysis_lower:
                triage_priority = "Medium (Yellow)"
            else:
                triage_priority = "Normal (Green)"
        except Exception as e:
            print("AI Triage Error:", e)

    # 5. Create Token
    new_token = {
        "token_number": next_number,
        "patient_id": token_data.patient_id,
        "patient_name": token_data.patient_name,
        "doctor_id": token_data.doctor_id,
        "symptoms": token_data.symptoms or "",
        "triage_priority": triage_priority,
        "status": TokenStatus.waiting.value,
        "created_at": datetime.utcnow(),
        "created_by": current_user["email"]
    }
    
    result = await queue_collection.insert_one(new_token)
    
    await log_audit(current_user["email"], "GENERATE_TOKEN", str(result.inserted_id), {"token_number": next_number, "priority": triage_priority})
    
    new_token["_id"] = str(result.inserted_id)
    return new_token

@router.post("/api/queue/call_next")
async def call_next(current_user: dict = Depends(get_current_doctor)):
    """Find the oldest 'waiting' token and set to 'in_progress'"""
    start, end = get_today_range()
    
    next_token = await queue_collection.find_one_and_update(
        {
            "status": TokenStatus.waiting.value,
            "created_at": {"$gte": start, "$lte": end}
        },
        {"$set": {
            "status": TokenStatus.in_progress.value, 
            "called_at": datetime.utcnow(),
            "doctor_id": current_user["email"]
        }},
        sort=[("token_number", 1)],
        return_document=True
    )
    
    if not next_token:
        raise HTTPException(status_code=404, detail="No waiting patients in queue")
        
    next_token["_id"] = str(next_token["_id"])
    return next_token

@router.put("/api/queue/status/{token_id}")
async def update_token_status(token_id: str, status: TokenStatus, current_user: dict = Depends(get_current_doctor)):
    """Manually complete or skip a token"""
    update_data = {"status": status.value}
    if status == TokenStatus.completed or status == TokenStatus.skipped:
        update_data["completed_at"] = datetime.utcnow()
        
    result = await queue_collection.update_one(
        {"_id": ObjectId(token_id)},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Token not found")
        
    return {"message": f"Token status updated to {status.value}"}

@router.get("/api/queue/live")
async def get_live_queue():
    """Public endpoint for waiting room display"""
    start, end = get_today_range()
    
    in_progress_cursor = queue_collection.find({
        "status": TokenStatus.in_progress.value,
        "created_at": {"$gte": start, "$lte": end}
    }).sort("called_at", -1)
    in_progress = await in_progress_cursor.to_list(length=10)
    
    waiting_cursor = queue_collection.find({
        "status": TokenStatus.waiting.value,
        "created_at": {"$gte": start, "$lte": end}
    }).sort("token_number", 1).limit(10)
    waiting = await waiting_cursor.to_list(length=10)
    
    for t in in_progress: t["_id"] = str(t["_id"])
    for t in waiting: t["_id"] = str(t["_id"])
        
    return {
        "serving": in_progress,
        "upcoming": waiting
    }
    
@router.get("/api/queue/today")
async def get_today_queue(current_user: dict = Depends(get_current_staff)):
    """Get full history for today (Staff/Admin)"""
    start, end = get_today_range()
    
    cursor = queue_collection.find({
        "created_at": {"$gte": start, "$lte": end}
    }).sort("token_number", 1)
    tokens = await cursor.to_list(length=500)
    
    for t in tokens: t["_id"] = str(t["_id"])
    return tokens
