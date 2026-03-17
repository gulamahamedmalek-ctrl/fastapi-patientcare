from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from enum import Enum

class OrderStatus(str, Enum):
    pending = "pending"
    fulfilled = "fulfilled"
    cancelled = "cancelled"

class PrescribedItem(BaseModel):
    inventory_id: str
    item_name: str
    quantity: int
    dosage: str
    duration: str

class PharmacyOrder(BaseModel):
    patient_id: str
    patient_name: str
    doctor_name: str
    medical_record_id: str
    items: List[PrescribedItem]
    status: OrderStatus = OrderStatus.pending
    created_at: datetime = Field(default_factory=datetime.utcnow)
    fulfilled_at: Optional[datetime] = None
    fulfilled_by: Optional[str] = None
    notes: Optional[str] = None
    is_deleted: bool = False

class UpdateOrder(BaseModel):
    status: OrderStatus
