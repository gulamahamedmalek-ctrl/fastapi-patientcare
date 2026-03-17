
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
            return response.status == 200
    except Exception as e:
        print(f"❌ Login error: {e}")
        return False

def add_medicine(name, quantity):
    url = f"{BASE_URL}/api/inventory/add"
    batch_num = f"BATCH-{name}-{quantity}-{int(datetime.utcnow().timestamp())}"
    data = json.dumps({
        "item_name": name,
        "category": "Tablet",
        "batch_number": batch_num,
        "expiry_date": (datetime.utcnow() + timedelta(days=365)).isoformat(),
        "unit_price": 10.0,
        "quantity": quantity,
        "low_stock_threshold": 5
    }).encode()
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'}, method="POST")
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except Exception as e:
        print(f"❌ Add Medicine error: {e}")
        return None

def get_medicine_stock(med_id, name):
    url = f"{BASE_URL}/api/inventory?search={urllib.parse.quote(name)}"
    try:
        with urllib.request.urlopen(url) as response:
            res = json.loads(response.read().decode())
            meds = res.get("data", [])
            for m in meds:
                if m["_id"] == med_id:
                    return m["quantity"]
    except Exception as e:
        print(f"❌ Get Stock error: {e}")
    return None

def add_medical_record(patient_id, med_id, qty):
    url = f"{BASE_URL}/add_medical_record"
    data = json.dumps({
        "patient_id": patient_id,
        "diagnosis": "Test Diagnosis",
        "symptoms": "Headache",
        "prescription": "Take meds",
        "prescribed_medicines": [{"medicine_id": med_id, "quantity": qty}]
    }).encode()
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'}, method="POST")
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except Exception as e:
        print(f"❌ Prescribe error: {e}")
        return None

def fulfill_order(record_id):
    # Find the order for this record
    url_orders = f"{BASE_URL}/api/pharmacy/orders"
    try:
        with urllib.request.urlopen(url_orders) as response:
            res = json.loads(response.read().decode())
            orders = res.get("data", [])
            order_id = None
            for o in orders:
                if o.get("medical_record_id") == record_id:
                    order_id = o["_id"]
                    break
            
            if not order_id:
                print("❌ Pharmacy order not found for record")
                return False
                
            # Fulfill it
            url_fulfill = f"{BASE_URL}/api/pharmacy/orders/{order_id}/fulfill"
            req = urllib.request.Request(url_fulfill, data=b'', method="PUT")
            with urllib.request.urlopen(req) as response:
                return response.status == 200
    except Exception as e:
        print(f"❌ Fulfillment error: {e}")
        return False

def create_patient():
    url = f"{BASE_URL}/add_patient"
    data = json.dumps({
        "name": "Inventory Test Patient",
        "age": 30,
        "weight": 70,
        "height": 175
    }).encode()
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'}, method="POST")
    try:
        with urllib.request.urlopen(req) as response:
            res = json.loads(response.read().decode())
            return res.get("patient_id")
    except Exception as e:
        print(f"❌ Create Patient error: {e}")
        return None

def main():
    print("--- Verifying Inventory System ---")
    
    if not login(ADMIN_EMAIL, ADMIN_PASSWORD):
        print("❌ Login failed")
        return

    print("1. Adding 'Paracetamol' (Stock: 100)...")
    med = add_medicine("Paracetamol", 100)
    if not med:
        return
    med_id = med["id"]
    print(f"✅ Medicine Added. ID: {med_id}")

    print("2. Creating Test Patient...")
    patient_id = create_patient()
    if not patient_id:
        return
    print(f"✅ Patient Created. ID: {patient_id}")

    print("3. Prescribing 10 units...")
    record = add_medical_record(patient_id, med_id, 10)
    if record:
        record_id = record["record_id"]
        print(f"✅ Prescription successful. Record ID: {record_id}")
        
        print("3.5 Fulfilling Order...")
        if fulfill_order(record_id):
            print("✅ Order fulfilled.")
        else:
            print("❌ Order fulfillment failed.")
            return
    else:
        print("❌ Prescription failed.")
        return

    print("4. Checking Stock (Should be 90)...")
    stock = get_medicine_stock(med_id, "Paracetamol")
    if stock == 90:
        print(f"✅ Stock verified: {stock}")
    else:
        print(f"❌ Stock mismatch: Expected 90, got {stock}")

if __name__ == "__main__":
    main()
