from fastapi import APIRouter, Depends, HTTPException, Query
from datetime import datetime
from bson import ObjectId
from app.core.database import invoices_collection, patients_collection
from app.core.security import get_current_user, get_current_staff, get_current_admin
from app.models.billing import Invoice, UpdateInvoice, InvoiceStatus
from app.core.audit_logger import log_audit
import math

router = APIRouter()

@router.post("/api/billing")
async def create_invoice(invoice: Invoice, current_user: dict = Depends(get_current_staff)):
    # Verify patient exists
    patient = await patients_collection.find_one({"_id": ObjectId(invoice.patient_id), "is_deleted": {"$ne": True}})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
        
    invoice_data = invoice.dict()
    invoice_data["created_by"] = current_user["email"]
    
    result = await invoices_collection.insert_one(invoice_data)
    
    await log_audit(current_user["email"], "CREATE_INVOICE", str(result.inserted_id), {"total": invoice.total_amount, "patient": invoice.patient_name})
    
    return {"message": "Invoice created successfully", "invoice_id": str(result.inserted_id)}

@router.get("/api/billing")
async def get_invoices(
    current_user: dict = Depends(get_current_staff),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1),
    search: str = "",
    status: str = ""
):
    skip = (page - 1) * limit
    query = {"is_deleted": {"$ne": True}}
    
    if search:
        query["patient_name"] = {"$regex": search, "$options": "i"}
    if status:
        query["status"] = status
        
    cursor = invoices_collection.find(query).sort("created_at", -1).skip(skip).limit(limit)
    invoices = await cursor.to_list(length=limit)
    
    total = await invoices_collection.count_documents(query)
    
    for inv in invoices:
        inv["_id"] = str(inv["_id"])
        
    return {
        "data": invoices,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": math.ceil(total / limit)
    }

@router.put("/api/billing/{invoice_id}")
async def update_invoice(invoice_id: str, update: UpdateInvoice, current_user: dict = Depends(get_current_staff)):
    update_data = {k: v for k, v in update.dict().items() if v is not None}
    
    if update.status == InvoiceStatus.paid.value:
        update_data["paid_at"] = datetime.utcnow()
        
    result = await invoices_collection.update_one(
        {"_id": ObjectId(invoice_id), "is_deleted": {"$ne": True}},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Invoice not found")
        
    await log_audit(current_user["email"], "UPDATE_INVOICE", invoice_id, update_data)
    
    return {"message": "Invoice updated successfully"}

@router.delete("/api/billing/{invoice_id}")
async def delete_invoice(invoice_id: str, current_user: dict = Depends(get_current_admin)):
    result = await invoices_collection.update_one(
        {"_id": ObjectId(invoice_id)},
        {"$set": {"is_deleted": True}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Invoice not found")
        
    await log_audit(current_user["email"], "DELETE_INVOICE", invoice_id, {})
    return {"message": "Invoice deleted (soft) successfully"}
