from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

class Appointment(BaseModel):
    patient_id: str
    patient_name: Optional[str] = None
    doctor_id: Optional[str] = None
    doctor_name: Optional[str] = None
    appointment_date: datetime
    status: str = "Pending"  # Pending, Checked-In, Completed, Cancelled
    notes: Optional[str] = None
    is_deleted: bool = False

class PrescribedMedicine(BaseModel):
    medicine_id: str
    quantity: int = Field(..., gt=0)
    dosage: str = Field("", description="e.g. 500mg")
    duration: str = Field("", description="e.g. 7 days")
    instructions: Optional[str] = None

class PrescribedLab(BaseModel):
    test_name: str
    notes: Optional[str] = None

class MedicalRecord(BaseModel):
    patient_id: str
    diagnosis: str = Field(..., min_length=1)
    symptoms: str = Field(..., min_length=1)
    prescription: str = Field(..., min_length=1)
    prescribed_medicines: Optional[List[PrescribedMedicine]] = []
    lab_requests: Optional[List[PrescribedLab]] = []
    notes: Optional[str] = None
    visit_date: Optional[datetime] = None
    is_deleted: bool = False
