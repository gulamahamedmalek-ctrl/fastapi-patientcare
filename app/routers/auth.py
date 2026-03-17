from fastapi import APIRouter, Depends, HTTPException, status, Form, UploadFile, File, Response, Query, Request
from fastapi.security import OAuth2PasswordRequestForm
from datetime import timedelta, datetime
from typing import Optional
from app.core.database import users_collection, email_verification_collection, audit_logs_collection
from app.core.security import (
    verify_password, create_access_token, get_password_hash, 
    ACCESS_TOKEN_EXPIRE_MINUTES, get_current_user, get_current_admin, Role,
    create_session, revoke_session
)
from app.models.user import User, UpdateStaff, Token
from app.core.audit_logger import log_audit
from app.utils.email_sender import send_otp_email
from pydantic import BaseModel, EmailStr
from bson import ObjectId
import secrets

router = APIRouter()

# ── Login ─────────────────────────────────────────────────────────
@router.post("/login", response_model=None) 
async def login_user(response: Response, form_data: OAuth2PasswordRequestForm = Depends()):
    user = await users_collection.find_one({"email": form_data.username, "is_deleted": {"$ne": True}})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not verify_password(form_data.password, user["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Check account approval status
    account_status = user.get("status", "approved")  # Legacy users default to approved
    if account_status == "pending":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is pending admin approval. Please wait for the admin to approve your registration."
        )
    if account_status == "rejected":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your registration request was rejected. Please contact the hospital administrator."
        )
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    # Create server-side session
    session_id = await create_session(user["email"], access_token_expires)
    
    access_token = create_access_token(
        data={"sub": user["email"], "sid": session_id}, 
        expires_delta=access_token_expires
    )
    
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=False,  # Set True in production with HTTPS
        samesite="lax",
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60
    )
    
    await log_audit(user["email"], "LOGIN", None, {"method": "password"})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "name": user["name"],
            "email": user["email"],
            "role": user.get("role", Role.doctor.value),
            "image_path": user.get("image_path"),
            "mobile": user.get("mobile"),
            "speciality": user.get("speciality")
        }
    }

# ── Registration (2-step OTP flow) ────────────────────────────────
class RegisterOTPRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    mobile: str = ""
    role: str = "doctor"
    speciality: Optional[str] = None

@router.post("/api/auth/register/send-otp")
async def register_send_otp(request: RegisterOTPRequest):
    """Step 1: Validate registration details and send OTP to email."""
    existing = await users_collection.find_one({"email": request.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    if request.role == "admin":
        raise HTTPException(status_code=403, detail="Admin accounts can only be created by existing admins")
    
    # Generate and store OTP
    otp_code = "".join([str(secrets.randbelow(10)) for _ in range(6)])
    expiry = datetime.utcnow() + timedelta(minutes=5)
    
    await email_verification_collection.update_one(
        {"email": request.email},
        {"$set": {
            "otp": otp_code, 
            "expiry": expiry, 
            "purpose": "registration",
            "name": request.name,
            "password": get_password_hash(request.password),
            "mobile": request.mobile,
            "role": request.role,
            "speciality": request.speciality,
        }},
        upsert=True
    )
    
    # Send real email
    sent = send_otp_email(request.email, otp_code, purpose="verification")
    
    if sent:
        return {"message": f"Verification code sent to {request.email}. Check your inbox."}
    else:
        # Fallback — still works via console
        return {"message": f"OTP generated for {request.email}. Check server console.", "otp_hint": otp_code}

class RegisterOTPVerify(BaseModel):
    email: EmailStr
    otp: str

@router.post("/api/auth/register/verify")
async def register_verify_otp(request: RegisterOTPVerify, response: Response):
    """Step 2: Verify OTP and create the account."""
    record = await email_verification_collection.find_one({"email": request.email, "purpose": "registration"})
    
    if not record or record.get("otp") != request.otp:
        raise HTTPException(status_code=400, detail="Invalid verification code")
    
    if datetime.utcnow() > record.get("expiry", datetime.utcnow()):
        raise HTTPException(status_code=400, detail="Verification code has expired. Please request a new one.")
    
    # Double-check email not taken
    if await users_collection.find_one({"email": request.email}):
        await email_verification_collection.delete_one({"email": request.email})
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create the user with PENDING status
    user_data = {
        "name": record["name"],
        "email": request.email,
        "password": record["password"],  # Already hashed
        "mobile": record.get("mobile", ""),
        "role": record["role"],
        "speciality": record.get("speciality"),
        "email_verified": True,
        "status": "pending",  # Requires admin approval
        "created_at": datetime.utcnow(),
        "is_deleted": False,
    }
    
    await users_collection.insert_one(user_data)
    await email_verification_collection.delete_one({"email": request.email})
    
    await log_audit(request.email, "REGISTER", None, {"role": record["role"], "status": "pending"})
    
    # Do NOT auto-login — account needs admin approval
    return {
        "status": "pending",
        "message": "Your account has been created and is pending admin approval. You will be able to log in once approved.",
        "user": {
            "name": record["name"],
            "email": request.email,
            "role": record["role"],
        }
    }

# ── List Doctors (for dropdowns) ──────────────────────────────────
@router.get("/api/doctors")
async def list_doctors(current_user: dict = Depends(get_current_user)):
    """Returns all active doctors for dropdown selectors."""
    cursor = users_collection.find(
        {"role": Role.doctor.value, "is_deleted": {"$ne": True}},
        {"_id": 0, "name": 1, "email": 1, "speciality": 1}
    )
    doctors = await cursor.to_list(length=100)
    return doctors

# ── Logout ────────────────────────────────────────────────────────
@router.post("/logout")
async def logout(response: Response, request: Request):
    """Clear the HTTPOnly cookie session and revoke server-side session"""
    from jose import jwt
    from app.core.security import SECRET_KEY, ALGORITHM
    
    token = request.cookies.get("access_token")
    if token:
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            session_id = payload.get("sid")
            if session_id:
                await revoke_session(session_id)
        except Exception:
            pass # Token might be invalid or expired already
            
    response.delete_cookie(key="access_token", httponly=True, samesite="lax")
    return {"message": "Logged out successfully"}

# ── OTP Authentication ────────────────────────────────────────────
class OTPRequest(BaseModel):
    email: EmailStr

class OTPVerify(BaseModel):
    email: EmailStr
    otp: str

@router.post("/api/auth/send-otp")
async def send_otp(request: OTPRequest):
    user = await users_collection.find_one({"email": request.email, "is_deleted": {"$ne": True}})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    otp_code = "".join([str(secrets.randbelow(10)) for _ in range(6)])
    expiry = datetime.utcnow() + timedelta(minutes=5)
    
    await email_verification_collection.update_one(
        {"email": request.email},
        {"$set": {"otp": otp_code, "expiry": expiry, "purpose": "login"}},
        upsert=True
    )
    
    sent = send_otp_email(request.email, otp_code, purpose="login")
    
    if sent:
        return {"message": f"Login code sent to {request.email}. Check your inbox."}
    else:
        return {"message": "OTP generated. Check server console.", "otp_hint": otp_code}

@router.post("/api/auth/verify-otp")
async def verify_otp(request: OTPVerify, response: Response):
    record = await email_verification_collection.find_one({"email": request.email})
    
    if not record or record.get("otp") != request.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
        
    if datetime.utcnow() > record.get("expiry", datetime.utcnow()):
        raise HTTPException(status_code=400, detail="OTP has expired")
        
    user = await users_collection.find_one({"email": request.email, "is_deleted": {"$ne": True}})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    await email_verification_collection.delete_one({"email": request.email})
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    # Create server-side session
    session_id = await create_session(user["email"], access_token_expires)
    
    access_token = create_access_token(
        data={"sub": user["email"], "sid": session_id}, 
        expires_delta=access_token_expires
    )
    
    response.set_cookie(
        key="access_token", value=access_token,
        httponly=True, secure=False, samesite="lax",
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60
    )
    
    return {
        "access_token": access_token, 
        "token_type": "bearer",
        "user": {
            "name": user["name"],
            "email": user["email"],
            "role": user.get("role", Role.doctor.value),
            "image_path": user.get("image_path"),
            "mobile": user.get("mobile")
        }
    }

# ── Password Management ──────────────────────────────────────────
class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str

@router.post("/api/auth/change-password")
async def change_password(request: ChangePasswordRequest, current_user: dict = Depends(get_current_user)):
    user = await users_collection.find_one({"email": current_user["email"]})
    if not verify_password(request.old_password, user["password"]):
        raise HTTPException(status_code=400, detail="Incorrect old password")
        
    new_hashed = get_password_hash(request.new_password)
    await users_collection.update_one({"email": current_user["email"]}, {"$set": {"password": new_hashed}})
    await log_audit(current_user["email"], "CHANGE_PASSWORD", None, {})
    return {"message": "Password changed successfully"}

class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str
    new_password: str

@router.post("/api/auth/reset-password")
async def reset_password(request: ResetPasswordRequest):
    record = await email_verification_collection.find_one({"email": request.email})
    if not record or record.get("otp") != request.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
        
    if datetime.utcnow() > record.get("expiry", datetime.utcnow()):
        raise HTTPException(status_code=400, detail="OTP has expired")
        
    user = await users_collection.find_one({"email": request.email, "is_deleted": {"$ne": True}})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    new_hashed = get_password_hash(request.new_password)
    await users_collection.update_one({"email": request.email}, {"$set": {"password": new_hashed}})
    await email_verification_collection.delete_one({"email": request.email})
    
    return {"message": "Password reset successfully. You can now log in."}

# ── Staff Management (Admin) ─────────────────────────────────────
@router.post("/api/staff/create")
async def create_staff(new_staff: User, current_user: dict = Depends(get_current_admin)):
    if await users_collection.find_one({"email": new_staff.email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_data = new_staff.dict()
    user_data["password"] = get_password_hash(new_staff.password)
    user_data["created_at"] = datetime.utcnow()
    user_data["is_deleted"] = False
    user_data["status"] = "approved"  # Admin-created users are auto-approved
    user_data["email_verified"] = True
    
    await users_collection.insert_one(user_data)
    await log_audit(current_user["email"], "CREATE_STAFF", None, {"email": new_staff.email, "role": new_staff.role})
    
    return {"message": f"Staff member {new_staff.name} ({new_staff.role}) created successfully"}

# ── Admin Approval System ─────────────────────────────────────────
@router.get("/api/admin/pending-users")
async def get_pending_users(current_user: dict = Depends(get_current_admin)):
    """Get all users awaiting admin approval."""
    cursor = users_collection.find(
        {"status": "pending", "is_deleted": {"$ne": True}},
        {"password": 0}
    ).sort("created_at", -1)
    pending = await cursor.to_list(length=100)
    for u in pending:
        u["_id"] = str(u["_id"])
    return {"data": pending, "total": len(pending)}

@router.post("/api/admin/approve/{user_id}")
async def approve_user(user_id: str, current_user: dict = Depends(get_current_admin)):
    """Approve a pending registration."""
    user = await users_collection.find_one({"_id": ObjectId(user_id), "status": "pending"})
    if not user:
        raise HTTPException(status_code=404, detail="Pending user not found")
    
    await users_collection.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"status": "approved", "approved_at": datetime.utcnow(), "approved_by": current_user["email"]}}
    )
    
    await log_audit(current_user["email"], "APPROVE_USER", user_id, {"email": user["email"], "role": user["role"]})
    
    return {"message": f"{user['name']} has been approved and can now log in."}

@router.post("/api/admin/reject/{user_id}")
async def reject_user(user_id: str, current_user: dict = Depends(get_current_admin)):
    """Reject a pending registration."""
    user = await users_collection.find_one({"_id": ObjectId(user_id), "status": "pending"})
    if not user:
        raise HTTPException(status_code=404, detail="Pending user not found")
    
    await users_collection.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"status": "rejected", "rejected_at": datetime.utcnow(), "rejected_by": current_user["email"]}}
    )
    
    await log_audit(current_user["email"], "REJECT_USER", user_id, {"email": user["email"], "role": user["role"]})
    
    return {"message": f"{user['name']}'s registration has been rejected."}

@router.get("/api/staff")
async def get_all_staff(
    current_user: dict = Depends(get_current_admin),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    search: str = ""
):
    skip = (page - 1) * limit
    query = {"is_deleted": {"$ne": True}}
    
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}}
        ]
    
    cursor = users_collection.find(query, {"password": 0}).skip(skip).limit(limit)
    staff = await cursor.to_list(length=limit)
    total = await users_collection.count_documents(query)
    
    for s in staff:
        s["_id"] = str(s["_id"])
    
    return {
        "data": staff,
        "page": page,
        "limit": limit,
        "total": total
    }

@router.put("/api/staff/{user_id}")
async def update_staff(user_id: str, update_data: UpdateStaff, current_user: dict = Depends(get_current_admin)):
    """Uses validated Pydantic model instead of raw dict"""
    clean_data = {k: v for k, v in update_data.dict().items() if v is not None}
    if not clean_data:
        return {"message": "Nothing to update"}
        
    result = await users_collection.update_one(
        {"_id": ObjectId(user_id), "is_deleted": {"$ne": True}},
        {"$set": clean_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    await log_audit(current_user["email"], "UPDATE_STAFF", user_id, clean_data)
    return {"message": "Staff updated successfully"}
    
@router.delete("/api/staff/{user_id}")
async def delete_staff(user_id: str, current_user: dict = Depends(get_current_admin)):
    result = await users_collection.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"is_deleted": True}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    await log_audit(current_user["email"], "DELETE_STAFF", user_id, {})
    return {"message": "Staff user deactivated successfully"}

# ── User Profile ──────────────────────────────────────────────────
@router.post("/update_profile")
async def update_profile(
    name: str = Form(...),
    mobile: str = Form(...),
    image: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user)
):
    update_data = {
        "name": name, 
        "mobile": mobile,
        "updated_at": datetime.utcnow()
    }
    
    if image:
        import os
        UPLOAD_DIR = "static/uploads"
        if not os.path.exists(UPLOAD_DIR):
            os.makedirs(UPLOAD_DIR)
            
        file_location = f"{UPLOAD_DIR}/{current_user['email']}_{image.filename}"
        with open(file_location, "wb+") as file_object:
            file_object.write(image.file.read())
        
        from PIL import Image
        img = Image.open(file_location)
        img = img.convert("RGB")
        img.thumbnail((300, 300))
        img.save(file_location, "JPEG", quality=70)
        
        update_data["image_path"] = f"/static/uploads/{current_user['email']}_{image.filename}"

    await users_collection.update_one(
        {"email": current_user["email"]}, 
        {"$set": update_data}
    )
    
    updated_user = await users_collection.find_one({"email": current_user["email"]})
    return {
        "message": "Profile updated successfully",
        "user": {
            "name": updated_user["name"],
            "email": updated_user["email"],
            "role": updated_user.get("role"),
            "image_path": updated_user.get("image_path"),
            "mobile": updated_user.get("mobile")
        }
    }

# ── Current User Info (for frontend Auth check) ──────────────────
@router.get("/api/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Returns the current logged-in user's profile — used by the frontend on page load."""
    return {
        "name": current_user["name"],
        "email": current_user["email"],
        "role": current_user.get("role", Role.doctor.value),
        "image_path": current_user.get("image_path"),
        "mobile": current_user.get("mobile"),
        "speciality": current_user.get("speciality")
    }
