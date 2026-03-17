import os
from pymongo import MongoClient
import certifi
from dotenv import load_dotenv

load_dotenv()

MONGO_URL = os.getenv("MONGODB_URL")
if not MONGO_URL:
    MONGO_URL = "mongodb://localhost:27017"

client = MongoClient(MONGO_URL, tlsCAFile=certifi.where())
db = client["patient_db"]

res = db.users.update_many(
    {}, 
    {"$set": {"is_deleted": False}}
)
print(f"Update complete! {res.modified_count} users modified.")
