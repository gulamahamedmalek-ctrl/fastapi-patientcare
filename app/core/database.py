from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING
import os
import certifi
from dotenv import load_dotenv
import threading
import asyncio

load_dotenv()

MONGODB_URL = os.getenv("MONGODB_URL")
if not MONGODB_URL:
    MONGODB_URL = "mongodb://localhost:27017"

# Database configuration
_client = None

def get_client():
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(
            MONGODB_URL,
            tlsCAFile=certifi.where(),
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
            maxPoolSize=10
        )
    return _client

def get_db():
    return get_client()["patient_db"]

# ── Module-level __getattr__ for lazy collection access ──
# This ensures collections are bound to the event loop that first accesses them.
def __getattr__(name):
    collections = {
        "users_collection": "users",
        "patients_collection": "patients",
        "email_verification_collection": "email_verification",
        "medical_records_collection": "medical_records",
        "appointments_collection": "appointments",
        "audit_logs_collection": "audit_logs",
        "inventory_collection": "inventory",
        "queue_collection": "queue",
        "invoices_collection": "invoices",
        "pharmacy_orders_collection": "pharmacy_orders",
        "lab_requests_collection": "lab_requests",
        "sessions_collection": "sessions"
    }
    if name in collections:
        return get_db()[collections[name]]
    raise AttributeError(f"module {__name__} has no attribute {name}")

# ── Database Indexes ──
async def _create_indexes():
    try:
        db = get_db()
        await db["users"].create_index([("email", ASCENDING)], unique=True, sparse=True)
        await db["patients"].create_index([("is_deleted", ASCENDING), ("name", ASCENDING)])
        await db["appointments"].create_index([("is_deleted", ASCENDING), ("appointment_date", ASCENDING)])
        await db["medical_records"].create_index([("patient_id", ASCENDING)])
        await db["inventory"].create_index([("is_deleted", ASCENDING), ("item_name", ASCENDING)])
        await db["queue"].create_index([("created_at", ASCENDING), ("status", ASCENDING)])
        await db["invoices"].create_index([("is_deleted", ASCENDING), ("patient_id", ASCENDING)])
        await db["pharmacy_orders"].create_index([("is_deleted", ASCENDING), ("status", ASCENDING)])
        await db["lab_requests"].create_index([("is_deleted", ASCENDING), ("status", ASCENDING)])
        await db["audit_logs"].create_index([("timestamp", ASCENDING)])
        await db["sessions"].create_index([("expires_at", ASCENDING)], expireAfterSeconds=0)
        await db["sessions"].create_index([("user_email", ASCENDING)])
    except Exception as e:
        print(f"Warning: Could not create indexes: {e}")

# Run index creation in the existing event loop if possible
def start_index_creation():
    try:
        loop = asyncio.get_event_loop()
        if loop.is_running():
            loop.create_task(_create_indexes())
        else:
            # If no loop is running, the first async request will trigger it?
            # Actually, we can just spawn a thread or wait until startup.
            threading.Thread(target=lambda: asyncio.run(_create_indexes()), daemon=True).start()
    except Exception:
        threading.Thread(target=lambda: asyncio.run(_create_indexes()), daemon=True).start()

# We will call start_index_creation from main.py startup
# to ensure it uses the correct event loop.
# start_index_creation()
