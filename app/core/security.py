import os
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import OAuth2
from fastapi.security.utils import get_authorization_scheme_param
from fastapi.openapi.models import OAuthFlows as OAuthFlowsModel
from app.core.database import users_collection, sessions_collection
from enum import Enum
from uuid import uuid4
from dotenv import load_dotenv

load_dotenv()

# ── Configuration ─────────────────────────────────────────────────
SECRET_KEY = os.getenv("SECRET_KEY", "CHANGE_THIS_IN_PRODUCTION_TO_A_STRONG_RANDOM_KEY")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 3000

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ── Roles ─────────────────────────────────────────────────────────
class Role(str, Enum):
    admin = "admin"
    doctor = "doctor"
    receptionist = "receptionist"
    nurse = "nurse"
    pharmacist = "pharmacist"
    lab_technician = "lab_technician"

# ── OAuth2 with Cookie Support ────────────────────────────────────
class OAuth2PasswordBearerWithCookie(OAuth2):
    def __init__(
        self,
        tokenUrl: str,
        scheme_name: Optional[str] = None,
        scopes: Optional[dict] = None,
        auto_error: bool = True,
    ):
        if not scopes:
            scopes = {}
        flows = OAuthFlowsModel(password={"tokenUrl": tokenUrl, "scopes": scopes})
        super().__init__(flows=flows, scheme_name=scheme_name, auto_error=auto_error)

    async def __call__(self, request: Request) -> Optional[str]:
        authorization = request.headers.get("Authorization")
        scheme, param = get_authorization_scheme_param(authorization)
        
        # Check cookie if auth header is missing or not bearer
        if not authorization or scheme.lower() != "bearer":
            param = request.cookies.get("access_token")

        if not param:
            if self.auto_error:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Not authenticated",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            else:
                return None
        return param

oauth2_scheme = OAuth2PasswordBearerWithCookie(tokenUrl="login")

# ── Password Helpers ──────────────────────────────────────────────
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

# ── Session Management ────────────────────────────────────────────
async def create_session(user_email: str, expires_delta: timedelta):
    session_id = str(uuid4())
    expires_at = datetime.utcnow() + expires_delta
    
    session_doc = {
        "_id": session_id,
        "user_email": user_email,
        "created_at": datetime.utcnow(),
        "expires_at": expires_at,
        "is_active": True
    }
    await sessions_collection.insert_one(session_doc)
    return session_id

async def revoke_session(session_id: str):
    await sessions_collection.update_one(
        {"_id": session_id},
        {"$set": {"is_active": False}}
    )

async def revoke_all_user_sessions(user_email: str):
    await sessions_collection.update_many(
        {"user_email": user_email},
        {"$set": {"is_active": False}}
    )

# ── User Dependencies ─────────────────────────────────────────────
async def get_current_user(token: str = Depends(oauth2_scheme)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_email: str = payload.get("sub")
        session_id: str = payload.get("sid")
        if user_email is None or session_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    # Check if session is valid in DB
    session = await sessions_collection.find_one({"_id": session_id, "is_active": True})
    if not session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired or been revoked",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = await users_collection.find_one({"email": user_email, "is_deleted": {"$ne": True}})
    if user is None:
        raise credentials_exception
        
    if "role" not in user:
        user["role"] = Role.doctor.value
        
    return user

async def get_current_active_user(current_user: dict = Depends(get_current_user)):
    return current_user

def get_current_admin(current_user: dict = Depends(get_current_active_user)):
    if current_user["role"] != Role.admin.value:
        raise HTTPException(status_code=403, detail="Not authorized (Admin only)")
    return current_user

def get_current_doctor(current_user: dict = Depends(get_current_active_user)):
    if current_user["role"] not in [Role.doctor.value, Role.admin.value]:
        raise HTTPException(status_code=403, detail="Not authorized (Doctor/Admin only)")
    return current_user

def get_current_pharmacist(current_user: dict = Depends(get_current_active_user)):
    if current_user["role"] not in [Role.pharmacist.value, Role.admin.value]:
        raise HTTPException(status_code=403, detail="Not authorized (Pharmacist/Admin only)")
    return current_user

def get_current_lab_tech(current_user: dict = Depends(get_current_active_user)):
    if current_user["role"] not in [Role.lab_technician.value, Role.doctor.value, Role.admin.value]:
        raise HTTPException(status_code=403, detail="Not authorized (Lab Tech/Doctor/Admin only)")
    return current_user

def get_current_staff(current_user: dict = Depends(get_current_active_user)):
    # Any valid role can access staff endpoints
    if current_user["role"] not in [r.value for r in Role]:
        raise HTTPException(status_code=403, detail="Not authorized (Staff only)")
    return current_user
