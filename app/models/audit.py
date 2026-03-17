from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class AuditLog(BaseModel):
    user_email: str
    action: str
    target_id: Optional[str] = None
    details: Optional[dict] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)
