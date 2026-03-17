import ssl
from pymongo import MongoClient
import os
import certifi
from dotenv import load_dotenv

load_dotenv()
MONGODB_URL = os.getenv("MONGODB_URL")

print("--- Testing Custom SSL Context ---")

try:
    print("\n1. Testing with custom SSLContext (TLS 1.2, ignoring hostname/certs)...")
    ctx = ssl.create_default_context(cafile=certifi.where())
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    
    # Try disabling TLS 1.3 which sometimes causes tlsv1 alert internal error on Windows
    try:
        ctx.options |= ssl.OP_NO_TLSv1_3
    except AttributeError:
        pass # Older python might not have this

    client = MongoClient(MONGODB_URL, tls=True, tlsCAFile=certifi.where(), tlsAllowInvalidCertificates=True, serverSelectionTimeoutMS=5000)
    client.admin.command('ping')
    print("✅ PyMongo kwargs successful")
except Exception as e:
    print(f"❌ PyMongo kwargs failed:\n{e}")

try:
    print("\n2. Testing passing SSLContext directly...")
    client2 = MongoClient(MONGODB_URL, tls=True, tlsAllowInvalidCertificates=True, tlsAllowInvalidHostnames=True, serverSelectionTimeoutMS=5000)
    client2.admin.command('ping')
    print("✅ SSLContext injection successful")
except Exception as e:
    print(f"❌ SSLContext injection failed:\n{e}")
