import os
from pymongo import MongoClient
import certifi
from dotenv import load_dotenv
from passlib.context import CryptContext
from datetime import datetime

load_dotenv()

MONGO_URL = os.getenv("MONGODB_URL")
if not MONGO_URL:
    MONGO_URL = "mongodb://localhost:27017"

client = MongoClient(MONGO_URL, tlsCAFile=certifi.where())
db = client["patient_db"]
users_collection = db["users"]

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

TEST_USERS = [
    {
        "name": "Dr. Sarah Smith",
        "email": "doctor@medcore.com",
        "password": "password123",
        "role": "doctor",
        "speciality": "General Medicine"
    },
    {
        "name": "Jane Doe (Reception)",
        "email": "receptionist@medcore.com",
        "password": "password123",
        "role": "receptionist"
    },
    {
        "name": "Nurse Kelly",
        "email": "nurse@medcore.com",
        "password": "password123",
        "role": "nurse"
    },
    {
        "name": "Pharm. Mike",
        "email": "pharmacist@medcore.com",
        "password": "password123",
        "role": "pharmacist"
    }
]

def create_test_users():
    print("--- Creating Test Staff Users ---")
    
    for u in TEST_USERS:
        if users_collection.find_one({"email": u["email"]}):
            print(f"[!] User {u['email']} already exists. Skipping.")
            continue
            
        hashed_pw = pwd_context.hash(u["password"])
        
        user_data = {
            "name": u["name"],
            "email": u["email"],
            "password": hashed_pw,
            "mobile": "0000000000",
            "role": u["role"],
            "speciality": u.get("speciality"),
            "created_at": datetime.utcnow(),
            "email_verified": True,
            "is_deleted": False
        }
        
        users_collection.insert_one(user_data)
        print(f"[*] {u['role'].capitalize()} user '{u['email']}' created successfully (password: {u['password']})")

if __name__ == "__main__":
    create_test_users()
