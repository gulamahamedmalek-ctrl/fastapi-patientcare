from fastapi import APIRouter, Depends, HTTPException, Query
from datetime import datetime
from bson import ObjectId
from app.core.database import pharmacy_orders_collection, inventory_collection, invoices_collection
from app.core.security import get_current_user, get_current_staff, get_current_pharmacist
from app.models.pharmacy_order import PharmacyOrder, UpdateOrder, OrderStatus
from app.core.audit_logger import log_audit
import math

router = APIRouter()

@router.get("/api/pharmacy/orders")
async def get_pharmacy_orders(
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
        
    cursor = pharmacy_orders_collection.find(query).sort("created_at", -1).skip(skip).limit(limit)
    orders = await cursor.to_list(length=limit)
    
    total = await pharmacy_orders_collection.count_documents(query)
    
    for order in orders:
        order["_id"] = str(order["_id"])
        
    return {
        "data": orders,
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": math.ceil(total / limit) if total > 0 else 1
    }

@router.put("/api/pharmacy/orders/{order_id}/fulfill")
async def fulfill_pharmacy_order(order_id: str, current_user: dict = Depends(get_current_pharmacist)):
    # 1. Get the order
    order = await pharmacy_orders_collection.find_one({"_id": ObjectId(order_id), "is_deleted": {"$ne": True}})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    if order["status"] == OrderStatus.fulfilled.value:
        raise HTTPException(status_code=400, detail="Order is already fulfilled")
        
    # 2. Atomic stock deductions with race-condition prevention
    total_cost = 0.0
    line_items_for_billing = []
    
    for item in order["items"]:
        # Atomic: deduct only if enough stock exists
        result = await inventory_collection.find_one_and_update(
            {
                "_id": ObjectId(item["inventory_id"]),
                "quantity": {"$gte": item["quantity"]}  # Race-condition safe!
            },
            {"$inc": {"quantity": -item["quantity"]}},
            return_document=True
        )
        
        if not result:
            # Check if item exists at all for a better error message
            inv_item = await inventory_collection.find_one({"_id": ObjectId(item["inventory_id"])})
            if not inv_item:
                raise HTTPException(status_code=400, detail=f"Inventory item '{item['item_name']}' not found.")
            else:
                raise HTTPException(status_code=400, detail=f"Insufficient stock for '{item['item_name']}'. Available: {inv_item['quantity']}")
        
        # Calculate cost
        item_cost = result.get("unit_price", 0) * item["quantity"]
        total_cost += item_cost
        
        line_items_for_billing.append({
            "description": f"Prescription: {item['item_name']} ({item.get('dosage', 'N/A')})",
            "quantity": item["quantity"],
            "unit_price": result.get("unit_price", 0),
            "total": item_cost,
            "type": "pharmacy"
        })
        
        await log_audit(current_user["email"], "STOCK_DEDUCTED", str(result["_id"]), {
            "item_name": item["item_name"],
            "deducted": item["quantity"],
            "remaining": result["quantity"]
        })

    # 3. Update Order status
    await pharmacy_orders_collection.update_one(
        {"_id": ObjectId(order_id)},
        {"$set": {
            "status": OrderStatus.fulfilled.value,
            "fulfilled_at": datetime.utcnow(),
            "fulfilled_by": current_user["email"]
        }}
    )

    # 4. Auto-generate Invoice
    if total_cost > 0:
        new_invoice = {
            "patient_id": order["patient_id"],
            "patient_name": order["patient_name"],
            "items": line_items_for_billing,
            "subtotal": total_cost,
            "tax": 0.0,
            "total_amount": total_cost,
            "status": "pending",
            "created_at": datetime.utcnow(),
            "created_by": "SYSTEM (Pharmacy)",
            "is_deleted": False,
            "notes": f"Generated from Pharmacy Order #{order_id[-6:].upper()}"
        }
        await invoices_collection.insert_one(new_invoice)
    
    await log_audit(current_user["email"], "FULFILL_ORDER", order_id, {"patient": order["patient_name"], "cost": total_cost})
    return {"message": "Order fulfilled and stock deducted successfully", "generated_bill": total_cost}
    
@router.put("/api/pharmacy/orders/{order_id}/cancel")
async def cancel_pharmacy_order(order_id: str, current_user: dict = Depends(get_current_pharmacist)):
    result = await pharmacy_orders_collection.update_one(
        {"_id": ObjectId(order_id), "status": OrderStatus.pending.value},
        {"$set": {"status": OrderStatus.cancelled.value}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=400, detail="Order not found or cannot be cancelled")
        
    await log_audit(current_user["email"], "CANCEL_ORDER", order_id, {})
    return {"message": "Order cancelled successfully"}
