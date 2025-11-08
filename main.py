from fastapi import FastAPI, Path, HTTPException, Query, Request, Form, Depends, Response, File, UploadFile
from fastapi.templating import Jinja2Templates
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, RedirectResponse, JSONResponse
from pydantic import BaseModel, Field, EmailStr, validator
from typing import Annotated, Optional
from pymongo import MongoClient
from bson import ObjectId
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
import shutil, os, random, string, smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import csv
from io import StringIO
import re

# ========================================================
# 🔹 DATABASE CONNECTION
# ========================================================
MONGO_URL = "mongodb+srv://ibrahim:ibrahim@cluster0.nksobff.mongodb.net/?appName=cluster0"
client = MongoClient(MONGO_URL)
db = client["patient_db"]
collection = db["patients"]
users_collection = db["users"]
otp_collection = db["otps"]
email_verification_collection = db["email_verification"]

# ========================================================
# 🔹 EMAIL CONFIGURATION
# ========================================================
SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587
EMAIL_ADDRESS = "malekibrahim608@gmail.com"  # Replace with your email
EMAIL_PASSWORD = "icgn prlb cgar yryp"    # Replace with your app password

def send_email(to_email: str, subject: str, html_content: str, text_content: str = None):
    """Send email using Gmail SMTP"""
    try:
        msg = MIMEMultipart()
        msg['Subject'] = subject
        msg['From'] = EMAIL_ADDRESS
        msg['To'] = to_email
        
        # Attach both HTML and plain text versions
        if text_content:
            msg.attach(MIMEText(text_content, 'plain'))
        msg.attach(MIMEText(html_content, 'html'))
        
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            server.starttls()
            server.login(EMAIL_ADDRESS, EMAIL_PASSWORD)
            server.send_message(msg)
        
        print(f"✅ Email sent successfully to {to_email}")
        return True
        
    except Exception as e:
        print(f"❌ Failed to send email to {to_email}: {str(e)}")
        return False

def send_otp_email(email: str, otp: str, purpose="password_reset"):
    """Send OTP email for various purposes"""
    if purpose == "password_reset":
        subject = "Password Reset OTP - Patient Management System"
        html = f"""
        <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
                <h2 style="color: #667eea; text-align: center;">Patient Management System</h2>
                <h3 style="color: #333;">Password Reset Request</h3>
                <p>Hello,</p>
                <p>Your OTP for password reset is:</p>
                <div style="text-align: center; margin: 30px 0;">
                    <span style="font-size: 32px; font-weight: bold; color: #667eea; letter-spacing: 5px; padding: 10px 20px; border: 2px dashed #667eea; border-radius: 5px;">
                        {otp}
                    </span>
                </div>
                <p><strong>This OTP will expire in 10 minutes.</strong></p>
                <p>If you didn't request this, please ignore this email.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <p style="color: #666; font-size: 12px; text-align: center;">
                    Best regards,<br>Patient Management System Team
                </p>
            </div>
        </body>
        </html>
        """
    else:  # email verification
        subject = "Email Verification OTP - Patient Management System"
        html = f"""
        <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
                <h2 style="color: #667eea; text-align: center;">Patient Management System</h2>
                <h3 style="color: #333;">Email Verification</h3>
                <p>Hello,</p>
                <p>Thank you for registering! Your verification OTP is:</p>
                <div style="text-align: center; margin: 30px 0;">
                    <span style="font-size: 32px; font-weight: bold; color: #667eea; letter-spacing: 5px; padding: 10px 20px; border: 2px dashed #667eea; border-radius: 5px;">
                        {otp}
                    </span>
                </div>
                <p><strong>This OTP will expire in 10 minutes.</strong></p>
                <p>Please enter this OTP to complete your registration.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <p style="color: #666; font-size: 12px; text-align: center;">
                    Best regards,<br>Patient Management System Team
                </p>
            </div>
        </body>
        </html>
        """
    
    text = f"Your OTP is: {otp}. This OTP will expire in 10 minutes."
    
    return send_email(email, subject, html, text)

# ========================================================
# 🔹 DATA MODELS WITH VALIDATION
# ========================================================
class Patient(BaseModel):
    id: Optional[str] = None  
    name: Annotated[str, Field(..., min_length=1, max_length=100)]
    age: Annotated[int, Field(..., ge=1, le=150)]
    weight: Annotated[float, Field(..., ge=1, le=500)]
    height: Annotated[float, Field(..., ge=1, le=300)]

class UpdatePatient(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    weight: Optional[float] = None
    height: Optional[float] = None

class User(BaseModel):
    name: str = Field(..., min_length=2, max_length=50)
    email: str
    mobile: str = Field(..., min_length=10, max_length=15)
    password: str

    @validator('email')
    def validate_email(cls, v):
        if not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', v):
            raise ValueError('Invalid email format')
        return v

    @validator('password')
    def validate_password(cls, v):
        if len(v) < 6:
            raise ValueError('Password must be at least 6 characters long')
        if not any(char.isdigit() for char in v):
            raise ValueError('Password must contain at least one number')
        if not any(char.isalpha() for char in v):
            raise ValueError('Password must contain at least one letter')
        return v

class UserUpdate(BaseModel):
    name: Optional[str] = None
    mobile: Optional[str] = None

class PasswordChange(BaseModel):
    current_password: str
    new_password: str

    @validator('new_password')
    def validate_new_password(cls, v):
        if len(v) < 6:
            raise ValueError('Password must be at least 6 characters long')
        if not any(char.isdigit() for char in v):
            raise ValueError('Password must contain at least one number')
        if not any(char.isalpha() for char in v):
            raise ValueError('Password must contain at least one letter')
        return v

class OTPRequest(BaseModel):
    email: str

class OTPVerify(BaseModel):
    email: str
    otp: str
    new_password: str

    @validator('new_password')
    def validate_new_password(cls, v):
        if len(v) < 6:
            raise ValueError('Password must be at least 6 characters long')
        if not any(char.isdigit() for char in v):
            raise ValueError('Password must contain at least one number')
        if not any(char.isalpha() for char in v):
            raise ValueError('Password must contain at least one letter')
        return v

# ========================================================
# 🔹 JWT CONFIG
# ========================================================
SECRET_KEY = "ibrahimmalek12345"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

def create_access_token(data: dict, expires_delta: timedelta | None = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
        if not email:
            return None
        return email
    except JWTError:
        return None

# Custom dependency to get token from header (for Local Storage)
def get_current_user(request: Request):
    # Get token from Authorization header
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    
    token = auth_header.replace("Bearer ", "")
    user_email = verify_token(token)
    
    if not user_email:
        return None
    
    user = users_collection.find_one({"email": user_email})
    if not user:
        return None
    
    return user

# ========================================================
# 🔹 FASTAPI SETUP
# ========================================================
app = FastAPI()
templates = Jinja2Templates(directory="templates")
app.mount("/static", StaticFiles(directory="static"), name="static")
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ========================================================
# 🔹 OTP MANAGEMENT
# ========================================================
def generate_otp(length=6):
    """Generate a random OTP"""
    return ''.join(random.choices(string.digits, k=length))

def store_otp(email: str, otp: str, purpose="password_reset"):
    """Store OTP in database with creation time and expiration"""
    created_at = datetime.utcnow()
    expires_at = created_at + timedelta(minutes=10)  # 10 minutes expiry
    
    otp_data = {
        "email": email,
        "otp": otp, 
        "purpose": purpose,
        "created_at": created_at,
        "expires_at": expires_at,
        "used": False,
        "used_at": None
    }
    
    if purpose == "email_verification":
        email_verification_collection.update_one(
            {"email": email},
            {"$set": otp_data},
            upsert=True
        )
    else:
        otp_collection.update_one(
            {"email": email},
            {"$set": otp_data},
            upsert=True
        )
def verify_otp(email: str, otp: str, purpose="password_reset"):
    """Verify OTP from database"""
    if purpose == "email_verification":
        record = email_verification_collection.find_one({"email": email, "otp": otp, "used": False})
        collection_to_update = email_verification_collection
    else:
        record = otp_collection.find_one({"email": email, "otp": otp, "used": False})
        collection_to_update = otp_collection
        
    if not record:
        return False
    
    if record["expires_at"] < datetime.utcnow():
        # Clean up expired OTP
        collection_to_update.delete_one({"_id": record["_id"]})
        return False
    
    # Mark OTP as used
    collection_to_update.update_one(
        {"_id": record["_id"]},
        {"$set": {"used": True, "used_at": datetime.utcnow()}}
    )
    
    return True

# ========================================================
# 🔹 ROOT ENDPOINT
# ========================================================
@app.get("/")
def root():
    return RedirectResponse("/login")

# ========================================================
# 🔹 USER REGISTRATION & LOGIN
# ========================================================
@app.get("/register", response_class=HTMLResponse)
def register_page(request: Request):
    return templates.TemplateResponse("register.html", {"request": request})

@app.post("/send_verification_otp")
async def send_verification_otp(email: str = Form(...)):
    """Send OTP for email verification during registration"""
    # Check if email already exists
    existing_user = users_collection.find_one({"email": email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    otp = generate_otp()
    store_otp(email, otp, "email_verification")
    
    # Send OTP via email
    email_sent = send_otp_email(email, otp, "email_verification")
    
    if email_sent:
        return JSONResponse(content={"message": "Verification OTP sent to your email"})
    else:
        return JSONResponse(content={
            "message": "OTP generated but email failed. Check console for OTP.",
            "development_otp": otp
        })

@app.post("/verify_email_otp")
async def verify_email_otp(
    email: str = Form(...),
    otp: str = Form(...)
):
    """Verify email OTP during registration"""
    if not verify_otp(email, otp, "email_verification"):
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    
    return {"message": "Email verified successfully"}

@app.post("/register")
async def register_user(
    request: Request,
    name: str = Form(...),
    email: str = Form(...),
    mobile: str = Form(...),
    password: str = Form(...),
    image: Optional[UploadFile] = File(None)
):
    # Validate password
    if len(password) < 6:
        return templates.TemplateResponse("register.html", {
            "request": request, 
            "msg": "Password must be at least 6 characters long",
            "show_success": False
        })
    
    if not any(char.isdigit() for char in password):
        return templates.TemplateResponse("register.html", {
            "request": request, 
            "msg": "Password must contain at least one number",
            "show_success": False
        })
    
    if not any(char.isalpha() for char in password):
        return templates.TemplateResponse("register.html", {
            "request": request, 
            "msg": "Password must contain at least one letter",
            "show_success": False
        })

    existing_user = users_collection.find_one({"email": email})
    if existing_user:
        return templates.TemplateResponse("register.html", {
            "request": request, 
            "msg": "User already exists!",
            "show_success": False
        })

    image_path = None
    if image and image.content_type.startswith("image/"):
        upload_dir = "static/uploads"
        os.makedirs(upload_dir, exist_ok=True)
        image_filename = f"{email.replace('@', '_at_')}_{int(datetime.now().timestamp())}_{image.filename}"
        file_path = os.path.join(upload_dir, image_filename)
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(image.file, buffer)
        image_path = file_path

    hashed_pw = pwd_context.hash(password[:72])
    user_data = {
        "name": name,
        "email": email,
        "mobile": mobile,
        "password": hashed_pw,
        "image_path": image_path,
        "email_verified": True,
        "created_at": datetime.utcnow()
    }
    users_collection.insert_one(user_data)

    return templates.TemplateResponse("register.html", {
        "request": request, 
        "msg": "User registered successfully!",
        "show_success": True
    })

@app.get("/login", response_class=HTMLResponse)
def login_page(request: Request):
    return templates.TemplateResponse("login.html", {"request": request})

@app.post("/login")
async def login_user(request: Request, email: str = Form(...), password: str = Form(...)):
    user = users_collection.find_one({"email": email})
    if not user or not pwd_context.verify(password, user["password"]):
        return templates.TemplateResponse("login.html", {
            "request": request, 
            "msg": "Invalid email or password"
        })

    access_token = create_access_token(data={"sub": user["email"]})
    
    # Return token in JSON response for localStorage
    return JSONResponse(content={
        "message": "Login successful",
        "access_token": access_token,
        "user": {
            "name": user["name"],
            "email": user["email"],
            "image_path": user.get("image_path"),
            "mobile": user.get("mobile")
        }
    })

@app.post("/logout")
async def logout():
    return {"message": "Logged out successfully"}

# ========================================================
# 🔹 PASSWORD RESET WITH OTP
# ========================================================
@app.post("/request_password_reset")
async def request_password_reset(email: str = Form(...)):
    """Request password reset OTP"""
    user = users_collection.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    otp = generate_otp()
    store_otp(email, otp)
    
    # Send OTP via email
    email_sent = send_otp_email(email, otp)
    
    if email_sent:
        return JSONResponse(content={"message": "OTP sent to your email address"})
    else:
        return JSONResponse(content={
            "message": "OTP generated but email failed. Check console for OTP.",
            "development_otp": otp
        })

@app.post("/verify_otp_and_reset")
async def verify_otp_and_reset(
    email: str = Form(...),
    otp: str = Form(...),
    new_password: str = Form(...)
):
    """Verify OTP and reset password"""
    if not verify_otp(email, otp):
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    
    # Validate new password
    if len(new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long")
    if not any(char.isdigit() for char in new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one number")
    if not any(char.isalpha() for char in new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one letter")
    
    hashed_pw = pwd_context.hash(new_password[:72])
    result = users_collection.update_one(
        {"email": email},
        {"$set": {"password": hashed_pw, "updated_at": datetime.utcnow()}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=500, detail="Failed to update password")
    
    return {"message": "Password reset successfully"}

# ========================================================
# 🔹 PROTECTED ROUTES (Using Header-based Authentication)
# ========================================================
@app.get("/dashboard", response_class=HTMLResponse)
def dashboard_page(request: Request):
    # Try to get current user, but don't require authentication for page load
    current_user = get_current_user(request)
    
    if not current_user:
        # Return the dashboard page without user data - let frontend handle auth
        return templates.TemplateResponse("dashboard.html", {
            "request": request,
            "user": None,
            "patient_count": 0
        })
    
    # Get patient count for stats
    patient_count = collection.count_documents({"user_email": current_user["email"]})
    
    return templates.TemplateResponse("dashboard.html", {
        "request": request,
        "user": current_user,
        "patient_count": patient_count
    })

@app.get("/profile", response_class=HTMLResponse)
def profile_page(request: Request):
    current_user = get_current_user(request)
    
    if not current_user:
        # Return the profile page without user data - let frontend handle auth
        return templates.TemplateResponse("profile.html", {
            "request": request,
            "user": None
        })
    
    return templates.TemplateResponse("profile.html", {
        "request": request,
        "user": current_user
    })

# ========================================================
# 🔹 PATIENT DATABASE FUNCTIONS (USER-SPECIFIC)
# ========================================================
def data_load(user_email: str, sort_by: str = "name", order: str = "asc"):
    """Load patients for specific user only"""
    data = []
    for p in collection.find({"user_email": user_email}):
        data.append({
            "_id": str(p["_id"]),
            "name": p["name"],
            "age": p["age"],
            "weight": p["weight"],
            "height": p["height"]
        })
    
    # Sorting logic
    reverse = order.lower() == "desc"
    if sort_by in ["name", "age", "weight", "height"]:
        data.sort(key=lambda x: x[sort_by], reverse=reverse)
    
    return data

# ========================================================
# 🔹 API ENDPOINTS (JWT PROTECTED)
# ========================================================
@app.get("/view")
def view(
    sort_by: str = Query("name", regex="^(name|age|weight|height)$"),
    order: str = Query("asc", regex="^(asc|desc)$"),
    current_user: dict = Depends(get_current_user)
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    return data_load(current_user["email"], sort_by, order)

@app.post("/add_patient")
def add_patient(new_patient: Patient, current_user: dict = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    patient_data = new_patient.dict()
    patient_data["user_email"] = current_user["email"]
    patient_data["created_at"] = datetime.utcnow()
    result = collection.insert_one(patient_data)
    return {"message": "New patient added successfully", "patient_id": str(result.inserted_id)}

@app.put("/update_patient/{patient_id}")
def update_patient(patient_id: str, update: UpdatePatient, current_user: dict = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Verify patient belongs to current user
    patient = collection.find_one({"_id": ObjectId(patient_id), "user_email": current_user["email"]})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found or access denied")
    
    update_data = {k: v for k, v in update.dict().items() if v is not None}
    update_data["updated_at"] = datetime.utcnow()
    
    result = collection.update_one({"_id": ObjectId(patient_id)}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Patient not found")
    return {"message": "Patient updated successfully"}

@app.delete("/delete_patient/{patient_id}")
def delete_patient(patient_id: str, current_user: dict = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Verify patient belongs to current user
    patient = collection.find_one({"_id": ObjectId(patient_id), "user_email": current_user["email"]})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found or access denied")
    
    result = collection.delete_one({"_id": ObjectId(patient_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Patient not found")
    return {"message": "Patient deleted successfully"}

@app.post("/update_profile")
async def update_profile(
    name: str = Form(...),
    mobile: str = Form(...),
    image: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user)
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    update_data = {
        "name": name, 
        "mobile": mobile,
        "updated_at": datetime.utcnow()
    }
    
    if image and image.content_type.startswith("image/"):
        upload_dir = "static/uploads"
        os.makedirs(upload_dir, exist_ok=True)
        image_filename = f"{current_user['email'].replace('@', '_at_')}_{int(datetime.now().timestamp())}_{image.filename}"
        file_path = os.path.join(upload_dir, image_filename)
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(image.file, buffer)
        update_data["image_path"] = file_path

    result = users_collection.update_one(
        {"email": current_user["email"]}, 
        {"$set": update_data}
    )
    
    if result.modified_count == 0:
        return JSONResponse(content={"message": "No changes made"})
    
    # Return updated user data
    updated_user = users_collection.find_one({"email": current_user["email"]})
    return JSONResponse(content={
        "message": "Profile updated successfully",
        "user": {
            "name": updated_user["name"],
            "email": updated_user["email"],
            "mobile": updated_user["mobile"],
            "image_path": updated_user.get("image_path")
        }
    })

@app.post("/change_password")
async def change_password(
    current_password: str = Form(...),
    new_password: str = Form(...),
    current_user: dict = Depends(get_current_user)
):
    """Change password from profile (requires current password, not OTP)"""
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    if not pwd_context.verify(current_password, current_user["password"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    
    # Validate new password
    if len(new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long")
    if not any(char.isdigit() for char in new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one number")
    if not any(char.isalpha() for char in new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one letter")
    
    hashed_new_pw = pwd_context.hash(new_password[:72])
    result = users_collection.update_one(
        {"email": current_user["email"]}, 
        {"$set": {"password": hashed_new_pw, "updated_at": datetime.utcnow()}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=500, detail="Failed to update password")
    
    return {"message": "Password changed successfully"}

# ========================================================
# 🔹 EXPORT TO CSV FUNCTIONALITY
# ========================================================
@app.get("/export_patients")
async def export_patients(current_user: dict = Depends(get_current_user)):
    """Export user's patients to CSV"""
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    patients = data_load(current_user["email"])
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(['Name', 'Age', 'Weight (kg)', 'Height (cm)', 'Export Date'])
    
    # Write data
    for patient in patients:
        writer.writerow([
            patient['name'],
            patient['age'],
            patient['weight'],
            patient['height'],
            datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        ])
    
    # Prepare response
    output.seek(0)
    response = Response(content=output.getvalue(), media_type='text/csv')
    response.headers['Content-Disposition'] = f'attachment; filename="patients_export_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv"'
    
    return response

# ========================================================
# 🔹 PASSWORD RESET PAGES
# ========================================================
@app.get("/forgot_password", response_class=HTMLResponse)
def forgot_password_page(request: Request):
    return templates.TemplateResponse("forgot_password.html", {"request": request})

# ========================================================
# 🔹 HEALTH CHECK & DEBUG ENDPOINTS
# ========================================================
@app.get("/health")
def health_check():
    return {
        "status": "healthy", 
        "timestamp": datetime.now().isoformat(),
        "database": "connected" if client else "disconnected"
    }

@app.get("/debug/user/{email}")
def debug_user(email: str):
    """Debug endpoint to check user data"""
    user = users_collection.find_one({"email": email})
    if user:
        return {
            "name": user.get("name"),
            "email": user.get("email"),
            "mobile": user.get("mobile"),
            "image_path": user.get("image_path"),
            "has_password": bool(user.get("password"))
        }
    return {"error": "User not found"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)