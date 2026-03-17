from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import StreamingResponse
from datetime import datetime
from bson import ObjectId
from app.core.database import medical_records_collection, appointments_collection, inventory_collection, patients_collection, pharmacy_orders_collection, lab_requests_collection
from app.core.security import get_current_user, get_current_doctor, get_current_staff
from app.models.medical import MedicalRecord, Appointment
from app.utils.pdf_generator import generate_prescription_pdf
from app.core.audit_logger import log_audit
import shutil
import os

# Ensure upload directory exists
os.makedirs("static/reports", exist_ok=True)

router = APIRouter()

@router.post("/add_medical_record")
async def add_medical_record(
    record: MedicalRecord, 
    current_user: dict = Depends(get_current_doctor)
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
        
    # Verify patient ownership (Organization-wide access)
    patient = await patients_collection.find_one({"_id": ObjectId(record.patient_id)})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # 🔹 PHARMACY ORDER GENERATION
    pharmacy_order = None
    if record.prescribed_medicines:
        items = []
        for med in record.prescribed_medicines:
            # We still need the item name for the display, so let's fetch it
            inventory_item = await inventory_collection.find_one({"_id": ObjectId(med.medicine_id)})
            if not inventory_item:
                raise HTTPException(status_code=400, detail=f"Medicine ID {med.medicine_id} not found")
                
            # 🔹 Validation: Stock and Expiry Check
            if inventory_item.get("is_deleted"):
                raise HTTPException(status_code=400, detail=f"Medicine '{inventory_item.get('item_name')}' is no longer available.")
            
            if inventory_item.get("quantity", 0) < med.quantity:
                raise HTTPException(status_code=400, detail=f"Insufficient stock for '{inventory_item.get('item_name')}'. Requested: {med.quantity}, Available: {inventory_item.get('quantity')}")
                
            if inventory_item.get("expiry_date"):
                # Handle both datetime objects and ISO strings
                expiry = inventory_item["expiry_date"]
                if isinstance(expiry, str):
                    expiry = datetime.fromisoformat(expiry.replace('Z', '+00:00'))
                if expiry < datetime.utcnow():
                    raise HTTPException(status_code=400, detail=f"Medicine '{inventory_item.get('item_name')}' has expired.")

            items.append({
                "inventory_id": med.medicine_id,
                "item_name": inventory_item.get("item_name", inventory_item.get("name", "Unknown")),
                "quantity": med.quantity,
                "dosage": med.dosage if med.dosage else "As directed",
                "duration": med.duration if med.duration else "As needed"
            })
            
        # Create pending order
        pharmacy_order = {
            "patient_id": record.patient_id,
            "patient_name": patient["name"],
            "doctor_name": current_user["name"],
            "medical_record_id": "WILL_UPDATE_BELOW", # We get the ID after inserting the medical record
            "items": items,
            "status": "pending",
            "created_at": datetime.utcnow(),
            "is_deleted": False
        }

    record_data = record.dict()
    record_data["visit_date"] = datetime.utcnow()
    record_data["created_by"] = current_user["email"]
    
    result = await medical_records_collection.insert_one(record_data)
    
    # Insert Pharmacy Order if medicines were prescribed
    if pharmacy_order:
        pharmacy_order["medical_record_id"] = str(result.inserted_id)
        await pharmacy_orders_collection.insert_one(pharmacy_order)
        
    # 🔹 LAB REQUEST GENERATION
    if hasattr(record, "lab_requests") and record.lab_requests:
        for lr in record.lab_requests:
            lab_req_doc = {
                "patient_id": record.patient_id,
                "patient_name": patient["name"],
                "doctor_name": current_user["name"],
                "medical_record_id": str(result.inserted_id),
                "test_name": lr.test_name,
                "notes": lr.notes,
                "status": "pending",
                "created_at": datetime.utcnow(),
                "is_deleted": False
            }
            await lab_requests_collection.insert_one(lab_req_doc)
    
    await log_audit(current_user["email"], "ADD_MEDICAL_RECORD", record.patient_id, {"diagnosis": record.diagnosis})
    
    return {"message": "Medical record added successfully", "record_id": str(result.inserted_id)}

@router.get("/api/medical/prescription/{record_id}/pdf")
async def get_prescription_pdf(record_id: str, current_user: dict = Depends(get_current_user)):
    """Generate and return a professional PDF prescription"""
    record = await medical_records_collection.find_one({"_id": ObjectId(record_id)})
    if not record:
        raise HTTPException(status_code=404, detail="Medical record not found")
        
    patient = await patients_collection.find_one({"_id": ObjectId(record["patient_id"])})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
        
    pdf_buffer = generate_prescription_pdf(patient, record)
    
    return StreamingResponse(
        pdf_buffer, 
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=Prescription_{record_id}.pdf"}
    )
    
@router.post("/api/medical/upload_report")
async def upload_lab_report(
    patient_id: str = Form(...),
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_staff)
):
    """Upload external lab reports/X-rays and tie to patient profile"""
    # ── File Validation ───────────────────────────────────────────
    ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/jpg"]
    MAX_SIZE_MB = 5
    
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid file type '{file.content_type}'. Allowed: PDF, PNG, JPG.")
    
    content = await file.read()
    if len(content) > MAX_SIZE_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"File too large. Maximum size is {MAX_SIZE_MB}MB.")
    await file.seek(0)
    
    patient = await patients_collection.find_one({"_id": ObjectId(patient_id)})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
        
    safe_filename = f"{patient_id}_{file.filename.replace(' ', '_')}"
    file_path = os.path.join("static", "reports", safe_filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    # Append report to patient document
    await patients_collection.update_one(
        {"_id": ObjectId(patient_id)},
        {"$push": {
            "lab_reports": {
                "filename": file.filename, 
                "url": f"/static/reports/{safe_filename}", 
                "uploaded_at": datetime.utcnow()
            }
        }}
    )
    
    await log_audit(current_user["email"], "UPLOAD_REPORT", patient_id, {"filename": file.filename})
    
    return {
        "message": "Report uploaded successfully", 
        "url": f"/static/reports/{safe_filename}"
    }

@router.get("/api/appointments")
async def get_appointments(
    current_user: dict = Depends(get_current_user),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1),
    search: str = ""
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
        
    skip = (page - 1) * limit
    query = {"is_deleted": {"$ne": True}}
    
    if search:
        query["$or"] = [
            {"doctor_name": {"$regex": search, "$options": "i"}},
            {"notes": {"$regex": search, "$options": "i"}}
        ]
    
    cursor = appointments_collection.find(query).sort("appointment_date", 1).skip(skip).limit(limit)
    appointments = await cursor.to_list(length=limit)
                        
    total = await appointments_collection.count_documents(query)
    
    serialized_appts = []
    for a in appointments:
        a["_id"] = str(a["_id"])
        serialized_appts.append(a)
    
    return {
        "appointments": serialized_appts,
        "page": page,
        "limit": limit,
        "total": total
    }

@router.post("/book_appointment")
async def book_appointment(
    appointment: Appointment, 
    current_user: dict = Depends(get_current_user)
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    # Verify patient ownership (Organization-wide access)
    patient = await patients_collection.find_one({"_id": ObjectId(appointment.patient_id)})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    appointment_data = appointment.dict()
    appointment_data["created_at"] = datetime.utcnow()
    
    result = await appointments_collection.insert_one(appointment_data)
    
    await log_audit(current_user["email"], "BOOK_APPOINTMENT", str(result.inserted_id), {"patient_id": appointment.patient_id, "date": str(appointment.appointment_date)})
    
    return {"message": "Appointment booked successfully", "appointment_id": str(result.inserted_id)}

@router.post("/update_appointment_status/{appointment_id}")
async def update_appointment_status(
    appointment_id: str,
    status_update: dict, # JSON e.g. {"status": "Completed"}
    current_user: dict = Depends(get_current_user)
):
    status = status_update.get("status")
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Verify appointment
    appt = await appointments_collection.find_one({"_id": ObjectId(appointment_id), "is_deleted": {"$ne": True}})
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found or deleted")
        
    # Keeping it open for staff for now.
        
    await appointments_collection.update_one(
        {"_id": ObjectId(appointment_id)},
        {"$set": {"status": status, "updated_at": datetime.utcnow()}}
    )
    
    return {"message": "Appointment status updated", "new_status": status}

@router.delete("/api/appointments/{appointment_id}")
async def delete_appointment(appointment_id: str, current_user: dict = Depends(get_current_staff)):
    """Soft delete an appointment"""
    appt = await appointments_collection.find_one({"_id": ObjectId(appointment_id), "is_deleted": {"$ne": True}})
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
        
    await appointments_collection.update_one({"_id": ObjectId(appointment_id)}, {"$set": {"is_deleted": True}})
    await log_audit(current_user["email"], "DELETE_APPOINTMENT", appointment_id, {"patient_id": appt.get("patient_id")})
    
    return {"message": "Appointment deleted successfully"}

@router.delete("/api/medical_records/{record_id}")
async def delete_medical_record(record_id: str, current_user: dict = Depends(get_current_staff)):
    """Soft delete a medical record"""
    record = await medical_records_collection.find_one({"_id": ObjectId(record_id), "is_deleted": {"$ne": True}})
    if not record:
        raise HTTPException(status_code=404, detail="Medical Record not found")
        
    await medical_records_collection.update_one({"_id": ObjectId(record_id)}, {"$set": {"is_deleted": True}})
    await log_audit(current_user["email"], "DELETE_MEDICAL_RECORD", record_id, {"patient_id": record.get("patient_id")})
    
    return {"message": "Medical record deleted successfully"}
