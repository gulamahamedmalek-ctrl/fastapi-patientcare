
import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

MONGO_URL = os.getenv("MONGODB_URL")
if not MONGO_URL:
    print("❌ MONGODB_URL not found in environment variables!")
    exit(1)

client = MongoClient(MONGO_URL)
db = client["patient_db"]
users_collection = db["users"]

def set_admin(email):
    user = users_collection.find_one({"email": email})
    if not user:
        print(f"❌ User with email {email} not found.")
        return

    result = users_collection.update_one(
        {"email": email},
        {"$set": {"role": "admin"}}
    )
    
    if result.modified_count > 0:
        print(f"✅ User {email} promoted to ADMIN successfully.")
    else:
        print(f"⚠️ User {email} was already Admin or update failed.")

def list_users():
    print("\n--- Current Users ---")
    users = list(users_collection.find({}, {"email": 1, "name": 1, "role": 1}))
    if not users:
        print("No users found.")
        return False
    
    for i, user in enumerate(users):
        role = user.get("role", "N/A (defaults to doctor)")
        print(f"{i+1}. {user['email']} ({user['name']}) - Role: {role}")
    print("---------------------\n")
    return True

if __name__ == "__main__":
    if list_users():
        email = input("Enter email to promote to Admin (or press Enter to skip): ").strip()
        if email:
            set_admin(email)
        else:
            print("No email entered.")
