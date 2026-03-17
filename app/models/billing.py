from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from enum import Enum

class InvoiceStatus(str, Enum):
    pending = "pending"
    paid = "paid"
    cancelled = "cancelled"

class LineItem(BaseModel):
    description: str
    quantity: int = 1
    unit_price: float
    total: float
    type: str = Field(..., description="consultation, pharmacy, or lab")

class Invoice(BaseModel):
    patient_id: str
    patient_name: str
    items: List[LineItem]
    subtotal: float
    tax: float = 0.0
    total_amount: float
    status: InvoiceStatus = InvoiceStatus.pending
    created_at: datetime = Field(default_factory=datetime.utcnow)
    paid_at: Optional[datetime] = None
    created_by: str
    notes: Optional[str] = None
    is_deleted: bool = False

class UpdateInvoice(BaseModel):
    status: Optional[InvoiceStatus] = None
    paid_at: Optional[datetime] = None
    notes: Optional[str] = None
