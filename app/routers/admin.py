from fastapi import APIRouter, Depends, Query
from app.core.database import audit_logs_collection, patients_collection, queue_collection, pharmacy_orders_collection, inventory_collection
from app.core.security import get_current_admin, get_current_user
import math

router = APIRouter()

@router.get("/api/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    """Live dashboard statistics."""
    total_patients = await patients_collection.count_documents({"is_deleted": {"$ne": True}})
    active_queue = await queue_collection.count_documents({"status": {"$in": ["waiting", "in_progress"]}})
    pending_orders = await pharmacy_orders_collection.count_documents({"status": "pending", "is_deleted": {"$ne": True}})
    low_stock = await inventory_collection.count_documents({
        "is_deleted": {"$ne": True},
        "$expr": {"$lte": ["$quantity", "$low_stock_threshold"]}
    })
    return {
        "total_patients": total_patients,
        "active_queue": active_queue,
        "pending_orders": pending_orders,
        "low_stock": low_stock,
    }

@router.get("/api/admin/audit_logs")
async def get_audit_logs(
    current_user: dict = Depends(get_current_admin),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: str = ""
):
    """View audit logs with pagination (Admin only)"""
    skip = (page - 1) * limit
    query = {}
    
    if search:
        query["$or"] = [
            {"action": {"$regex": search, "$options": "i"}},
            {"user_email": {"$regex": search, "$options": "i"}}
        ]
    
    cursor = audit_logs_collection.find(query).sort("timestamp", -1).skip(skip).limit(limit)
    logs = await cursor.to_list(length=limit)
    
    total = await audit_logs_collection.count_documents(query)
    
    for log in logs:
        log["_id"] = str(log["_id"])
    
    return {
        "data": logs,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": math.ceil(total / limit) if total > 0 else 1
    }
