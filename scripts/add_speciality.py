import os, certifi
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

c = MongoClient(os.getenv("MONGODB_URL", "mongodb://localhost:27017"), tlsCAFile=certifi.where())
db = c["patient_db"]

r = db.users.update_one(
    {"email": "doctor@medcore.com"},
    {"$set": {"speciality": "General Medicine"}}
)
print(f"Updated {r.modified_count} doctor(s) with speciality")
