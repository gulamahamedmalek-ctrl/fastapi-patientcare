
import urllib.request
import urllib.parse
import json
import http.cookiejar
from datetime import datetime, timedelta

BASE_URL = "http://127.0.0.1:8000"
ADMIN_EMAIL = "admin@hospital.com"
ADMIN_PASSWORD = "AdminPass123"

cj = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
urllib.request.install_opener(opener)

def login(email, password):
    url = f"{BASE_URL}/login"
    data = urllib.parse.urlencode({"username": email, "password": password}).encode()
    try:
        req = urllib.request.Request(url, data=data, method="POST")
        with urllib.request.urlopen(req) as response:
            res_data = json.loads(response.read().decode())
            return res_data.get("access_token")
    except urllib.error.HTTPError as e:
        print(f"❌ Login error HTTP {e.code}: {e.read().decode()}")
        return None
    except Exception as e:
        print(f"❌ Login error: {e}")
        return None

import time

def add_medicine(name, quantity, expiry_days, token):
    url = f"{BASE_URL}/api/inventory/add"
    batch_num = f"BATCH-{name}-{quantity}-{expiry_days}-{int(time.time())}"
    data = json.dumps({
        "item_name": name,
        "category": "Tablet",
        "batch_number": batch_num,
        "expiry_date": (datetime.utcnow() + timedelta(days=expiry_days)).isoformat(),
        "unit_price": 10.0,
        "quantity": quantity,
        "low_stock_threshold": 5
    }).encode()
    req = urllib.request.Request(url, data=data, headers={
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {token}'
    }, method="POST")
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except urllib.error.HTTPError as e:
        print(f"❌ Add Medicine failed: {e.code} - {e.reason}")
    except Exception as e:
        print(f"❌ Add Medicine error: {e}")
    return None

def prescribe_medicine(patient_id, med_id, qty, token):
    url = f"{BASE_URL}/add_medical_record"
    data = json.dumps({
        "patient_id": patient_id,
        "diagnosis": "Test Diagnosis",
        "symptoms": "Headache",
        "prescription": "Take meds",
        "prescribed_medicines": [{"medicine_id": med_id, "quantity": qty}]
    }).encode()
    req = urllib.request.Request(url, data=data, headers={
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {token}'
    }, method="POST")
    try:
        with urllib.request.urlopen(req) as response:
            return True, response.status
    except urllib.error.HTTPError as e:
        return False, e.code # Return failure and error code
    except Exception as e:
        print(f"❌ Prescribe error: {e}")
        return False, 0

def create_patient(token):
    url = f"{BASE_URL}/add_patient"
    data = json.dumps({
        "name": "Hardening Patient",
        "age": 30,
        "weight": 70,
        "height": 175
    }).encode()
    req = urllib.request.Request(url, data=data, headers={
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {token}'
    }, method="POST")
    try:
        with urllib.request.urlopen(req) as response:
            res = json.loads(response.read().decode())
            return res.get("patient_id")
    except Exception as e:
        print(f"❌ Create Patient error: {e}")
        return None

def main():
    print("--- Verifying Inventory Hardening ---")
    
    token = login(ADMIN_EMAIL, ADMIN_PASSWORD)
    if not token:
        print("❌ Login failed")
        return

    patient_id = create_patient(token)
    if not patient_id:
        return

    # Test 1: Expiry Check
    print("\n1. Testing Expiry Check...")
    # Add expired medicine (expired yesterday)
    expired_med = add_medicine("ExpiredMeds", 100, -1, token) 
    if expired_med:
        med_id = expired_med["id"]
        success, status = prescribe_medicine(patient_id, med_id, 1, token)
        if not success and status == 400:
             print("✅ Blocked expired medicine (Correctly received 400).")
        else:
             print(f"❌ Failed: Allowed expired medicine or wrong error code (Status: {status}).")
    
    # Test 2: Insufficient Stock
    print("\n2. Testing Insufficient Stock...")
    low_stock_med = add_medicine("LowStockMeds", 5, 365, token)
    if low_stock_med:
        med_id = low_stock_med["id"]
        # Try to prescribe 10 (Available 5)
        success, status = prescribe_medicine(patient_id, med_id, 10, token)
        if not success and status == 400:
             print("✅ Blocked insufficient stock (Correctly received 400).")
        else:
             print(f"❌ Failed: Allowed insufficient stock (Status: {status}).")

    # Test 3: Valid Prescription
    print("\n3. Testing Valid Prescription...")
    valid_med = add_medicine("GoodMeds", 100, 365, token)
    if valid_med:
        med_id = valid_med["id"]
        success, status = prescribe_medicine(patient_id, med_id, 10, token)
        if success:
             print("✅ Valid prescription processed.")
        else:
             print(f"❌ Failed valid prescription (Status: {status}).")

if __name__ == "__main__":
    main()
