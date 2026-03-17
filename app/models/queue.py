from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum
from datetime import datetime

class TokenStatus(str, Enum):
    waiting = "waiting"
    in_progress = "in_progress"
    completed = "completed"
    skipped = "skipped"

class QueueToken(BaseModel):
    patient_id: str
    patient_name: str
    doctor_id: Optional[str] = None # Optional: if assigned to specific doctor
    symptoms: Optional[str] = None
    
class TokenResponse(BaseModel):
    id: str
    token_number: int
    patient_id: str
    patient_name: str
    status: TokenStatus
    symptoms: Optional[str] = None
    triage_priority: Optional[str] = None
    created_at: datetime
    called_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_by: str
