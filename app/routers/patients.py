from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from typing import Optional
from datetime import datetime
from bson import ObjectId
from app.core.database import patients_collection, medical_records_collection, appointments_collection
from app.core.security import get_current_user, get_current_doctor, get_current_admin, get_current_staff
from app.models.patient import Patient, UpdatePatient
from app.utils.qr_generator import generate_emergency_qr
from app.core.audit_logger import log_audit



router = APIRouter()

@router.post("/add_patient")
async def add_patient(new_patient: Patient, current_user: dict = Depends(get_current_staff)):
    patient_data = new_patient.dict()
    patient_data["user_email"] = current_user["email"]
    patient_data["created_at"] = datetime.utcnow()
    result = await patients_collection.insert_one(patient_data)
    
    await log_audit(current_user["email"], "CREATE_PATIENT", str(result.inserted_id), {"name": new_patient.name})
    
    return {"message": "New patient added successfully", "patient_id": str(result.inserted_id)}

@router.put("/update_patient/{patient_id}")
async def update_patient(patient_id: str, update: UpdatePatient, current_user: dict = Depends(get_current_doctor)):
    update_data = {k: v for k, v in update.dict().items() if v is not None}
    
    # Verify patient exists (Organization-wide access)
    patient = await patients_collection.find_one({"_id": ObjectId(patient_id)})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found or access denied")
        
    result = await patients_collection.update_one({"_id": ObjectId(patient_id)}, {"$set": update_data})
    
    await log_audit(current_user["email"], "UPDATE_PATIENT", patient_id, update.dict(exclude_unset=True))
    
    return {"message": "Patient updated successfully"}

@router.delete("/delete_patient/{patient_id}")
async def delete_patient(patient_id: str, current_user: dict = Depends(get_current_doctor)):
    # Verify patient exists (Admin can delete any patient)
    patient = await patients_collection.find_one({"_id": ObjectId(patient_id), "is_deleted": {"$ne": True}})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found or already deleted")
        
    result = await patients_collection.update_one({"_id": ObjectId(patient_id)}, {"$set": {"is_deleted": True}})
    
    await log_audit(current_user["email"], "DELETE_PATIENT", patient_id, {"patient_name": patient["name"]})
    
    return {"message": "Patient deleted successfully"}

@router.get("/api/patients")
async def get_patients(
    current_user: dict = Depends(get_current_user),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1),
    search: str = "",
    sort_by: str = Query("name", pattern="^(name|age|weight|height)$"),
    order: str = Query("asc", pattern="^(asc|desc)$")
):
    skip = (page - 1) * limit
    query = {"is_deleted": {"$ne": True}}
    
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
        
    cursor = patients_collection.find(query).sort(sort_by, 1 if order == "asc" else -1).skip(skip).limit(limit)
    patients = await cursor.to_list(length=limit)
    
    total = await patients_collection.count_documents(query)
    
    for p in patients:
        p["_id"] = str(p["_id"])
        
    return {
        "data": patients,
        "page": page,
        "limit": limit,
        "total": total
    }

@router.get("/api/patients/{patient_id}")
async def get_patient_details(patient_id: str, current_user: dict = Depends(get_current_user)):
    # Get Patient (Organization-wide access)
    patient = await patients_collection.find_one({"_id": ObjectId(patient_id), "is_deleted": {"$ne": True}})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
        
    # Get Records
    records_cursor = medical_records_collection.find({"patient_id": patient_id})
    records = await records_cursor.to_list(length=100)
    
    # Serialize ObjectId and return full patient data
    patient["_id"] = str(patient["_id"])
    # Remove sensitive/internal fields if any
    patient.pop("face_encoding", None)
    
    serialized_records = []
    for r in records:
        r["_id"] = str(r["_id"])
        serialized_records.append(r)
    
    return {
        "patient": patient,
        "medical_records": serialized_records
    }

@router.get("/api/patients/{patient_id}/qr")
async def get_patient_qr(patient_id: str, current_user: dict = Depends(get_current_user)):
    """Generate Emergency Information QR Card for a Patient"""
    patient = await patients_collection.find_one({"_id": ObjectId(patient_id)})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
        
    qr_buffer = generate_emergency_qr(patient)
    
    return StreamingResponse(
        qr_buffer,
        media_type="image/png",
        headers={"Content-Disposition": f"attachment; filename=EmergencyCard_{patient_id}.png"}
    )
