import urllib.request
import urllib.parse
import json
import http.cookiejar

BASE_URL = "http://127.0.0.1:8000"
ADMIN_EMAIL = "admin@hospital.com"
ADMIN_PASSWORD = "AdminPass123"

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

def generate_token(token, patient_id, name):
    url = f"{BASE_URL}/api/queue/generate"
    data = json.dumps({
        "patient_id": patient_id,
        "patient_name": name
    }).encode()
    req = urllib.request.Request(url, data=data, headers={
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {token}'
    }, method="POST")
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except urllib.error.HTTPError as e:
        print(f"❌ Generate Token failed: {e.code} - {e.read().decode()}")
    return None

def call_next(token):
    url = f"{BASE_URL}/api/queue/call_next"
    req = urllib.request.Request(url, data=b'', headers={
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {token}'
    }, method="POST")
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except urllib.error.HTTPError as e:
        print(f"❌ Call Next failed: {e.code} - {e.read().decode()}")
    return None

def update_status(token_id, status, token):
    url = f"{BASE_URL}/api/queue/status/{token_id}?status={status}"
    req = urllib.request.Request(url, data=b'', headers={
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {token}'
    }, method="PUT")
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except urllib.error.HTTPError as e:
        print(f"❌ Update Status failed: {e.code} - {e.read().decode()}")
    return None

def get_live_queue():
    url = f"{BASE_URL}/api/queue/live"
    req = urllib.request.Request(url)
    try:
         with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except Exception as e:
        print(f"❌ Get Live Queue failed: {e}")
        return None

def create_patient(token, name):
    url = f"{BASE_URL}/add_patient"
    data = json.dumps({
        "name": name,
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
    print("--- Verifying Smart Queue System ---")
    
    token = login(ADMIN_EMAIL, ADMIN_PASSWORD)
    if not token:
        print("❌ Login failed")
        return

    # Create dummy patients
    p1 = create_patient(token, "Queue Patient A")
    p2 = create_patient(token, "Queue Patient B")
    p3 = create_patient(token, "Queue Patient C")

    if not (p1 and p2 and p3):
        print("❌ Failed to create patients")
        return

    # 1. Generate Tokens
    print("\n1. Generating Tokens...")
    t1 = generate_token(token, p1, "Queue Patient A")
    t2 = generate_token(token, p2, "Queue Patient B")
    t3 = generate_token(token, p3, "Queue Patient C")
    
    if t1 and t2 and t3:
        print(f"✅ Generated tokens: #{t1['token_number']}, #{t2['token_number']}, #{t3['token_number']}")
    else:
        print("❌ Failed to generate all tokens")
        return

    # 2. Check Live Queue
    print("\n2. Checking Live Queue (Initial)...")
    live = get_live_queue()
    if live and len(live["upcoming"]) == 3 and len(live["serving"]) == 0:
         print("✅ Live queue shows 3 upcoming, 0 serving")
    else:
         print(f"❌ Live queue incorrect: {live}")

    # 3. Call Next
    print("\n3. Calling Next Patient...")
    called = call_next(token)
    if called and called["token_number"] == t1["token_number"]:
        print(f"✅ Called expected next patient: #{called['token_number']} ({called['patient_name']})")
    else:
        print(f"❌ Call Next failed or returned wrong patient: {called}")
        
    # 4. Check Live Queue Again
    print("\n4. Checking Live Queue (After Call)...")
    live = get_live_queue()
    if live and len(live["upcoming"]) == 2 and len(live["serving"]) == 1:
         print("✅ Live queue updated successfully (1 serving, 2 upcoming)")
    else:
         print(f"❌ Live queue incorrect: {live}")

    # 5. Complete Token
    print("\n5. Completing Visit...")
    update_status(called["_id"], "completed", token)
    
    live = get_live_queue()
    if live and len(live["serving"]) == 0:
        print("✅ Visit completed successfully, dropped from serving")
    else:
        print("❌ Failed to complete visit")

if __name__ == "__main__":
    main()
