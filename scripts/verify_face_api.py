import requests
import os
import json

BASE_URL = "http://127.0.0.1:8000"
EMAIL = "admin@hospital.com" 
PASSWORD = "AdminPass123"

def login():
    try:
        response = requests.post(f"{BASE_URL}/login", data={"username": EMAIL, "password": PASSWORD})
        if response.status_code == 200:
            return response.json()['access_token']
        print(f"❌ Login error HTTP {response.status_code}")
        return None
    except Exception as e:
        print(f"❌ Login error: {e}")
        return None

def download_test_face():
    # Download a sample face image (from face_recognition github examples)
    url = "https://raw.githubusercontent.com/ageitgey/face_recognition/master/examples/biden.jpg"
    img_data = requests.get(url).content
    with open('test_face.jpg', 'wb') as handler:
        handler.write(img_data)
    print("✅ Downloaded test face image")

def test_face_api(token):
    print("\n--- Verifying Face Recognition System ---")
    headers = {"Authorization": f"Bearer {token}"}
    
    # 1. Create a dummy patient
    patient_data = {
        "name": "Face Test Patient",
        "age": 45,
        "gender": "Male",
        "contact_number": "1234567890",
        "address": "123 Test St",
        "weight": 75.0,
        "height": 180.0,
        "medical_history": "Dummy medical history for testing"
    }
    resp = requests.post(f"{BASE_URL}/add_patient", json=patient_data, headers=headers)
    if resp.status_code != 200:
        print(f"❌ Failed to create patient: {resp.text}")
        return
        
    patient_id_token = resp.json()["patient_id"]
    print(f"✅ Created dummy patient with ID: {patient_id_token}")
    
    # 2. Register Face
    print("\n1. Testing Face Registration...")
    try:
        with open('test_face.jpg', 'rb') as f:
            files = {'file': ('test_face.jpg', f, 'image/jpeg')}
            reg_resp = requests.post(
                f"{BASE_URL}/api/patients/{patient_id_token}/register_face",
                headers=headers,
                files=files
            )
            if reg_resp.status_code == 200:
                print("✅ Face registered successfully!")
            else:
                print(f"❌ Registration failed: {reg_resp.text}")
                return
    except Exception as e:
        print(f"❌ Error during registration: {e}")
        return
        
    # 3. Recognize Face
    print("\n2. Testing Face Recognition...")
    try:
        with open('test_face.jpg', 'rb') as f:
            files = {'file': ('test_face.jpg', f, 'image/jpeg')}
            rec_resp = requests.post(
                f"{BASE_URL}/api/patients/recognize",
                headers=headers,
                files=files
            )
            if rec_resp.status_code == 200:
                data = rec_resp.json()
                print("✅ Face recognized successfully!")
                print(f"   Matched Patient: {data['patient']['name']}")
                print(f"   Confidence: {data['confidence']}%")
            else:
                print(f"❌ Recognition failed: {rec_resp.text}")
    except Exception as e:
        print(f"❌ Error during recognition: {e}")
        
    # Cleanup 
    if os.path.exists('test_face.jpg'):
        os.remove('test_face.jpg')

if __name__ == "__main__":
    token = login()
    if token:
        download_test_face()
        test_face_api(token)
    else:
        print("❌ Login failed")
