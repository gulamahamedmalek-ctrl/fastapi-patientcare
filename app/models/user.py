import re
from pydantic import BaseModel, Field, EmailStr, validator
from typing import Optional
from datetime import datetime
from app.core.security import Role

class User(BaseModel):
    name: str = Field(..., min_length=2, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=6)
    role: str = Role.doctor.value
    mobile: Optional[str] = None
    speciality: Optional[str] = None
    is_deleted: bool = False
    
    @validator('name')
    def name_must_be_alpha(cls, v):
        if not re.match(r"^[a-zA-Z\s\.]+$", v):
            raise ValueError("Name must only contain letters, spaces, and dots")
        return v
        
    @validator('mobile')
    def mobile_must_be_valid(cls, v):
        if v is not None and v != "0000000000" and not re.match(r"^[789]\d{9}$", v):
            raise ValueError("Mobile number must be exactly 10 digits and start with 7, 8, or 9")
        return v

    @validator('role')
    def role_must_be_valid(cls, v):
        valid_roles = [r.value for r in Role]
        if v not in valid_roles:
            raise ValueError(f'Invalid role. Must be one of: {valid_roles}')
        return v

class UpdateStaff(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    mobile: Optional[str] = None
    speciality: Optional[str] = None
    
    @validator('name')
    def name_must_be_alpha(cls, v):
        if v is not None and not re.match(r"^[a-zA-Z\s\.]+$", v):
            raise ValueError("Name must only contain letters, spaces, and dots")
        return v

    @validator('mobile')
    def mobile_must_be_valid(cls, v):
        if v is not None and v != "0000000000" and not re.match(r"^[789]\d{9}$", v):
            raise ValueError("Mobile number must be exactly 10 digits and start with 7, 8, or 9")
        return v

    @validator('role')
    def role_must_be_valid(cls, v):
        if v is not None:
            valid_roles = [r.value for r in Role]
            if v not in valid_roles:
                raise ValueError(f'Invalid role. Must be one of: {valid_roles}')
        return v

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
