from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from enum import Enum

class LabStatus(str, Enum):
    pending = "pending"
    completed = "completed"
    cancelled = "cancelled"

class LabRequest(BaseModel):
    patient_id: str
    patient_name: str
    doctor_name: str
    medical_record_id: str
    test_name: str
    notes: Optional[str] = None
    status: LabStatus = LabStatus.pending
    created_at: datetime = Field(default_factory=datetime.utcnow)
    result_url: Optional[str] = None
    completed_at: Optional[datetime] = None
    completed_by: Optional[str] = None
    is_deleted: bool = False

class CompleteLabRequest(BaseModel):
    result_url: str

class UpdateLabStatus(BaseModel):
    status: LabStatus
