import asyncio
import os
import random
from datetime import datetime, timedelta
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from dotenv import load_dotenv
from bson import ObjectId

load_dotenv()

# Configuration
MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DB_NAME = "patient_db"
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

async def seed_data():
    print(f"--- Starting Data Seeding for {DB_NAME} ---")
    client = AsyncIOMotorClient(MONGODB_URL)
    db = client[DB_NAME]

    # 1. Clear existing test data
    collections_to_clear = ["users", "patients", "inventory", "appointments", "medical_records", "queue", "invoices", "pharmacy_orders", "lab_requests"]
    for coll in collections_to_clear:
        await db[coll].delete_many({"is_seed_data": True})

    # 2. Seed Users
    print("1. Seeding Users...")
    staff_roles = ["doctor", "pharmacist", "lab_technician", "receptionist", "nurse"]
    staff_emails = []
    
    # Create one of each staff role
    for role in staff_roles:
        email = f"{role}@hospital.com"
        staff_emails.append(email)
        hashed_pw = pwd_context.hash(f"{role.capitalize()}Pass123")
        user_doc = {
            "name": f"Test {role.replace('_', ' ').capitalize()}",
            "email": email,
            "password": hashed_pw,
            "mobile": "9876543210",
            "role": role,
            "created_at": datetime.utcnow(),
            "email_verified": True,
            "is_seed_data": True
        }
        await db.users.update_one({"email": email}, {"$set": user_doc}, upsert=True)
    
    # Ensure admin exists
    admin_email = "admin@hospital.com"
    hashed_admin_pw = pwd_context.hash("AdminPass123")
    await db.users.update_one({"email": admin_email}, {"$set": {
        "name": "Super Admin",
        "email": admin_email,
        "password": hashed_admin_pw,
        "role": "admin",
        "email_verified": True,
        "is_seed_data": True
    }}, upsert=True)

    # 3. Seed Patients
    print("2. Seeding Patients...")
    patients = [
        {"name": "John Doe", "age": 45, "weight": 82.5, "height": 178, "blood_group": "O+", "gender": "Male"},
        {"name": "Jane Smith", "age": 32, "weight": 60.0, "height": 165, "blood_group": "A-", "gender": "Female"},
        {"name": "Alice Johnson", "age": 28, "weight": 55.0, "height": 160, "blood_group": "B+", "gender": "Female"}
    ]
    patient_ids = []
    for p in patients:
        p.update({
            "is_deleted": False,
            "created_at": datetime.utcnow(),
            "is_seed_data": True
        })
        result = await db.patients.insert_one(p)
        patient_ids.append(str(result.inserted_id))

    # 4. Seed Inventory
    print("3. Seeding Inventory...")
    medicines = [
        {"item_name": "Paracetamol 500mg", "category": "Tablet", "unit_price": 5.0, "quantity": 1000, "low_stock_threshold": 50},
        {"item_name": "Amoxicillin 250mg", "category": "Capsule", "unit_price": 12.0, "quantity": 500, "low_stock_threshold": 30},
        {"item_name": "Hydrocortisone Cream", "category": "Ointment", "unit_price": 25.0, "quantity": 50, "low_stock_threshold": 10}
    ]
    med_ids = []
    for m in medicines:
        m.update({
            "batch_number": f"BATCH-{random.randint(1000, 9999)}",
            "expiry_date": datetime.utcnow() + timedelta(days=365),
            "is_deleted": False,
            "created_at": datetime.utcnow(),
            "created_by": admin_email,
            "is_seed_data": True
        })
        result = await db.inventory.insert_one(m)
        med_ids.append(str(result.inserted_id))

    # 5. Seed Appointments
    print("4. Seeding Appointments...")
    doctor_name = "Test Doctor"
    for i, pid in enumerate(patient_ids):
        appt = {
            "patient_id": pid,
            "patient_name": patients[i]["name"],
            "doctor_name": doctor_name,
            "appointment_date": datetime.utcnow() + timedelta(days=1, hours=i),
            "status": "Scheduled",
            "notes": "Follow-up visit",
            "is_deleted": False,
            "created_at": datetime.utcnow(),
            "is_seed_data": True
        }
        await db.appointments.insert_one(appt)

    # 6. Seed Medical Records & Pharmacy Orders
    print("5. Seeding Medical Records & Orders...")
    for i in range(2): # First two patients
        pid = patient_ids[i]
        med_id = med_ids[i]
        
        record_doc = {
            "patient_id": pid,
            "diagnosis": f"Seasonal Flu {i+1}",
            "symptoms": "Fever, Cough",
            "prescription": "Rest and plenty of fluids.",
            "prescribed_medicines": [{"medicine_id": med_id, "quantity": 10, "dosage": "Twice daily", "duration": "5 days"}],
            "visit_date": datetime.utcnow() - timedelta(days=1),
            "created_by": "doctor@hospital.com",
            "is_deleted": False,
            "is_seed_data": True
        }
        # FIX: Correct collection name is medical_records
        result = await db.medical_records.insert_one(record_doc)
        record_id = str(result.inserted_id)
        
        # Pharmacy Order
        await db.pharmacy_orders.insert_one({
            "patient_id": pid,
            "patient_name": patients[i]["name"],
            "doctor_name": doctor_name,
            "medical_record_id": record_id,
            "items": [{
                "inventory_id": med_id,
                "item_name": medicines[i]["item_name"],
                "quantity": 10,
                "dosage": "Twice daily",
                "duration": "5 days"
            }],
            "status": "pending",
            "created_at": datetime.utcnow(),
            "is_deleted": False,
            "is_seed_data": True
        })

    # 7. Seed Queue
    print("6. Seeding Queue...")
    for i in range(3):
        pid = patient_ids[i]
        await db.queue.insert_one({
            "token_number": i + 1,
            "patient_id": pid,
            "patient_name": patients[i]["name"],
            "status": "waiting" if i > 0 else "in_progress",
            "triage_priority": "Normal (Green)",
            "created_at": datetime.utcnow(),
            "created_by": admin_email,
            "is_seed_data": True
        })

    print("--- Data Seeding Completed Successfully! ---")
    client.close()

if __name__ == "__main__":
    asyncio.run(seed_data())
