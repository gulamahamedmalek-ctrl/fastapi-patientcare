from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class Medicine(BaseModel):
    item_name: str = Field(..., min_length=2)
    category: str = Field(..., description="Tablet, Syrup, Injection, etc.")
    batch_number: str
    expiry_date: datetime
    unit_price: float = Field(..., gt=0)
    quantity: int = Field(..., ge=0)
    low_stock_threshold: int = 10
    supplier: Optional[str] = None
    is_deleted: bool = False

class UpdateMedicine(BaseModel):
    item_name: Optional[str] = None
    category: Optional[str] = None
    batch_number: Optional[str] = None
    expiry_date: Optional[datetime] = None
    unit_price: Optional[float] = Field(None, gt=0)
    quantity: Optional[int] = Field(None, ge=0)
    low_stock_threshold: Optional[int] = None
    supplier: Optional[str] = None
