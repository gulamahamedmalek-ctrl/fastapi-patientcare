from pymongo import MongoClient
import os
import certifi
from dotenv import load_dotenv
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError

load_dotenv()

MONGODB_URL = os.getenv("MONGODB_URL")

# Construct the literal URI from the nodes identified in the error logs
LITERAL_URI = "mongodb://malekibrahim608_db_user:Patient%40123@ac-puplhaz-shard-00-00.lmrbfkt.mongodb.net:27017,ac-puplhaz-shard-00-01.lmrbfkt.mongodb.net:27017,ac-puplhaz-shard-00-02.lmrbfkt.mongodb.net:27017/?ssl=true&replicaSet=atlas-puplhaz-shard-0&authSource=admin&retryWrites=true&w=majority"

print("--- MongoDB Connection Test ---")

# Test 1: Literal Connection String
try:
    print("\n1. Testing Literal Connection String (Non-SRV)...")
    client1 = MongoClient(LITERAL_URI, serverSelectionTimeoutMS=5000)
    client1.admin.command('ping')
    print("✅ Literal Connection Successful!")
except ServerSelectionTimeoutError as e:
    print(f"❌ Literal Connection Failed (Timeout):\n   {e}")
except Exception as e:
    print(f"❌ Literal Connection Failed (Other):\n   {e}")

# Test 2: Literal Connection String + Certifi
try:
    print("\n2. Testing Literal Connection + Certifi...")
    client2 = MongoClient(LITERAL_URI, tlsCAFile=certifi.where(), serverSelectionTimeoutMS=5000)
    client2.admin.command('ping')
    print("✅ Secure Literal Connection Successful!")
except ServerSelectionTimeoutError as e:
    print(f"❌ Secure Literal Connection Failed (Timeout):\n   {e}")
except Exception as e:
    print(f"❌ Secure Literal Connection Failed (Other):\n   {e}")

# Test 3: Standard Connection (What we currently have in app)
try:
    print("\n3. Testing Default Connection (SRV)...")
    client3 = MongoClient(MONGODB_URL, serverSelectionTimeoutMS=5000)
    client3.admin.command('ping')
    print("✅ Default Connection Successful!")
except Exception as e:
    print(f"❌ Default Connection Failed:\n   {e}")
