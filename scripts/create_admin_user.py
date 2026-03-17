
import os
from pymongo import MongoClient
from dotenv import load_dotenv
from passlib.context import CryptContext
from datetime import datetime

load_dotenv()

MONGO_URL = os.getenv("MONGODB_URL")
if not MONGO_URL:
    print("❌ MONGODB_URL not found!")
    exit(1)

client = MongoClient(MONGO_URL)
db = client["patient_db"]
users_collection = db["users"]

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def create_admin():
    print("--- Create Admin User ---")
    name = input("Name: ").strip()
    email = input("Email: ").strip()
    password = input("Password: ").strip()
    
    if not (name and email and password):
        print("❌ All fields are required.")
        return

    if users_collection.find_one({"email": email}):
        print("❌ User already exists.")
        return

    hashed_pw = pwd_context.hash(password)
    
    user_data = {
        "name": name,
        "email": email,
        "password": hashed_pw,
        "mobile": "0000000000", # Placeholder
        "role": "admin",
        "created_at": datetime.utcnow(),
        "email_verified": True
    }
    
    users_collection.insert_one(user_data)
    print(f"✅ Admin user {email} created successfully!")

if __name__ == "__main__":
    create_admin()
