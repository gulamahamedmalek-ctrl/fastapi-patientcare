from fastapi import APIRouter, Depends, HTTPException, Query
from datetime import datetime, timedelta
from bson import ObjectId
from app.core.database import inventory_collection
from app.core.security import get_current_user, get_current_admin, get_current_pharmacist
from app.models.inventory import Medicine, UpdateMedicine
from app.core.audit_logger import log_audit

router = APIRouter()

@router.post("/api/inventory/add")
async def add_medicine(medicine: Medicine, current_user: dict = Depends(get_current_pharmacist)):
    """Add new medicine batch (Admin/Pharmacist)"""
    existing = await inventory_collection.find_one({"batch_number": medicine.batch_number, "is_deleted": {"$ne": True}})
    if existing:
        raise HTTPException(status_code=400, detail="Batch number already exists")
    
    med_data = medicine.dict()
    med_data["created_at"] = datetime.utcnow()
    med_data["created_by"] = current_user["email"]
    
    result = await inventory_collection.insert_one(med_data)
    
    await log_audit(current_user["email"], "ADD_MEDICINE", str(result.inserted_id), {"name": medicine.item_name, "batch": medicine.batch_number})
    
    return {"message": "Medicine added successfully", "id": str(result.inserted_id)}

@router.get("/api/inventory")
async def get_inventory(
    current_user: dict = Depends(get_current_user),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    search: str = ""
):
    """List all medicines with pagination and search"""
    skip = (page - 1) * limit
    query = {"is_deleted": {"$ne": True}}
    
    if search:
        query["item_name"] = {"$regex": search, "$options": "i"}
        
    cursor = inventory_collection.find(query).sort("expiry_date", 1).skip(skip).limit(limit)
    medicines = await cursor.to_list(length=limit)
    total = await inventory_collection.count_documents(query)
    
    for m in medicines:
        m["_id"] = str(m["_id"])
        
    return {
        "data": medicines,
        "page": page,
        "limit": limit,
        "total": total
    }

@router.put("/api/inventory/{med_id}")
async def update_medicine(med_id: str, update: UpdateMedicine, current_user: dict = Depends(get_current_pharmacist)):
    """Update stock or details — uses validated Pydantic model"""
    update_data = {k: v for k, v in update.dict().items() if v is not None}
    if not update_data:
        return {"message": "Nothing to update"}
    update_data["updated_at"] = datetime.utcnow()
    
    result = await inventory_collection.update_one(
        {"_id": ObjectId(med_id), "is_deleted": {"$ne": True}},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Medicine not found")
        
    await log_audit(current_user["email"], "UPDATE_MEDICINE", med_id, update_data)
    return {"message": "Medicine updated"}

@router.get("/api/inventory/alerts")
async def get_inventory_alerts(current_user: dict = Depends(get_current_user)):
    """Get low stock or expired medicines"""
    low_stock_cursor = inventory_collection.find({
        "is_deleted": {"$ne": True}, 
        "$expr": {"$lte": ["$quantity", "$low_stock_threshold"]}
    })
    low_stock = await low_stock_cursor.to_list(length=100)
    
    today = datetime.utcnow()
    next_30_days = today + timedelta(days=30)
    expiring_cursor = inventory_collection.find({
        "is_deleted": {"$ne": True}, 
        "expiry_date": {"$lte": next_30_days, "$gte": today}
    })
    expiring = await expiring_cursor.to_list(length=100)
    
    alerts = []
    seen_ids = set()
    for m in low_stock:
        m["_id"] = str(m["_id"])
        m["alert_type"] = "LOW_STOCK"
        alerts.append(m)
        seen_ids.add(m["_id"])
        
    for m in expiring:
        m["_id"] = str(m["_id"])
        if m["_id"] not in seen_ids:
            m["alert_type"] = "EXPIRING_SOON"
            alerts.append(m)
            
    return alerts

@router.delete("/api/inventory/{med_id}")
async def delete_medicine(med_id: str, current_user: dict = Depends(get_current_admin)):
    """Soft delete a medicine (Admin only)"""
    med = await inventory_collection.find_one({"_id": ObjectId(med_id), "is_deleted": {"$ne": True}})
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found or already deleted")
        
    await inventory_collection.update_one({"_id": ObjectId(med_id)}, {"$set": {"is_deleted": True, "updated_at": datetime.utcnow()}})
    
    await log_audit(current_user["email"], "DELETE_MEDICINE", med_id, {"name": med.get("item_name")})
    return {"message": "Medicine deleted successfully"}
