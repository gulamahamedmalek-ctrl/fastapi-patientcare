import re
from pydantic import BaseModel, Field, EmailStr, validator
from typing import Optional
from datetime import datetime

class Patient(BaseModel):
    name: str = Field(..., min_length=2, max_length=50)
    age: int = Field(..., gt=0, le=120)
    weight: float = Field(..., gt=0)
    height: float = Field(..., gt=0)
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    medical_history: Optional[str] = None
    blood_group: Optional[str] = None
    gender: Optional[str] = None
    is_deleted: bool = False
    
    @validator('name')
    def name_must_be_alpha(cls, v):
        if not re.match(r"^[a-zA-Z\s\.]+$", v):
            raise ValueError("Name must only contain letters, spaces, and dots")
        return v
        
    @validator('phone')
    def phone_must_be_valid(cls, v):
        if v is not None and v != "0000000000" and not re.match(r"^[789]\d{9}$", v):
            raise ValueError("Phone number must be exactly 10 digits and start with 7, 8, or 9")
        return v

class UpdatePatient(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = Field(None, gt=0, le=120)
    weight: Optional[float] = Field(None, gt=0)
    height: Optional[float] = Field(None, gt=0)
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    medical_history: Optional[str] = None
    blood_group: Optional[str] = None
    gender: Optional[str] = None
    
    @validator('name')
    def name_must_be_alpha(cls, v):
        if v is not None and not re.match(r"^[a-zA-Z\s\.]+$", v):
            raise ValueError("Name must only contain letters, spaces, and dots")
        return v

    @validator('phone')
    def phone_must_be_valid(cls, v):
        if v is not None and v != "0000000000" and not re.match(r"^[789]\d{9}$", v):
            raise ValueError("Phone number must be exactly 10 digits and start with 7, 8, or 9")
        return v
