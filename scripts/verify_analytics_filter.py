
import urllib.request
import json

BASE_URL = "http://127.0.0.1:8000"

def verify_gender_filter():
    print("--- Verifying Analytics Gender Filter ---")
    url = f"{BASE_URL}/api/analytics/demographics"
    
    try:
        # Note: This requires an active session or the auth check disabled 
        # In this environment, I'll try it and if it fails due to auth I'll check logs
        # Alternatively, use a token from a login
        
        # 1. Login to get token
        login_url = f"{BASE_URL}/login"
        login_data = "username=admin@hospital.com&password=AdminPass123"
        login_req = urllib.request.Request(login_url, data=login_data.encode(), method="POST")
        login_req.add_header("Content-Type", "application/x-www-form-urlencoded")
        
        with urllib.request.urlopen(login_req) as login_res:
            res_body = json.loads(login_res.read().decode())
            token = res_body["access_token"]
            
        # 2. Call demographics
        req = urllib.request.Request(url)
        req.add_header("Authorization", f"Bearer {token}")
        
        with urllib.request.urlopen(req) as response:
            data = json.loads(response.read().decode())
            genders = [g["gender"] for g in data["gender"]]
            print(f"API Gender Categories: {genders}")
            
            invalid_genders = [g for g in genders if g not in ["Male", "Female"]]
            if not invalid_genders:
                print("✅ Success: Only Male and Female genders are present.")
            else:
                print(f"❌ Failure: Found invalid genders: {invalid_genders}")
                
    except Exception as e:
        print(f"❌ Error during verification: {e}")

if __name__ == "__main__":
    verify_gender_filter()
