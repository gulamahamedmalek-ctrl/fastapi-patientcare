import requests
import os
from dotenv import load_dotenv

BASE_URL = "http://127.0.0.1:8000"

# Use known DB credentials for tests
EMAIL = "admin@hospital.com" 
PASSWORD = "AdminPass123"

def login():
    try:
        response = requests.post(f"{BASE_URL}/login", data={"username": EMAIL, "password": PASSWORD})
        if response.status_code == 200:
            return response.json()['access_token']
        print(f"❌ Login error HTTP {response.status_code}: {response.json().get('detail', 'Unknown')}")
        return None
    except Exception as e:
        print(f"❌ Login error: {e}")
        return None

def test_ai_symptom_checker(token):
    print("\n--- Verifying AI Symptom Checker ---")
    headers = {"Authorization": f"Bearer {token}"}
    
    test_cases = [
        "I have a severe, crushing chest pain that radiates to my left arm, and I am sweating profusely.",
        "I have had a mild, scratchy throat and a runny nose for about 2 days.",
        "My vision is getting blurry occasionally and I feel very thirsty all the time."
    ]
    
    for i, symptoms in enumerate(test_cases):
        print(f"\nTest Case {i+1}: {symptoms}")
        response = requests.post(
            f"{BASE_URL}/api/ai/symptom_checker",
            headers=headers,
            json={"symptoms": symptoms}
        )
        
        if response.status_code == 200:
            data = response.json()
            print(f"✅ AI Response Received!")
            print(f"--- Analysis ---\n{data['analysis']}\n----------------")
        else:
            print(f"❌ API Failed HTTP {response.status_code}: {response.text}")
            
if __name__ == "__main__":
    token = login()
    if token:
        test_ai_symptom_checker(token)
    else:
        print("❌ Login failed")
