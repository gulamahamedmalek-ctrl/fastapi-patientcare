
import urllib.request
import urllib.parse
import json
import http.cookiejar

BASE_URL = "http://127.0.0.1:8000"
ADMIN_EMAIL = "admin@hospital.com"
ADMIN_PASSWORD = "AdminPass123"

# Setup cookie jar
cj = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
urllib.request.install_opener(opener)

def login(email, password):
    url = f"{BASE_URL}/login"
    data = urllib.parse.urlencode({"username": email, "password": password}).encode()
    try:
        req = urllib.request.Request(url, data=data, method="POST")
        with urllib.request.urlopen(req) as response:
            if response.status == 200:
                print("✅ Login successful")
                return True
            else:
                print(f"❌ Login failed: {response.status}")
                return False
    except Exception as e:
        print(f"❌ Login error: {e}")
        return False

def get_audit_logs():
    url = f"{BASE_URL}/api/admin/audit_logs"
    try:
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req) as response:
            if response.status == 200:
                logs = json.loads(response.read().decode())
                logs_data = logs.get("data", [])
                print(f"✅ Success! Found {len(logs_data)} audit logs.")
                for log in logs_data[:5]:
                    target = log.get('target_id', 'N/A')
                    action = log.get('action', 'UNKNOWN')
                    user = log.get('user_email', 'UNKNOWN')
                    print(f" - {user} -> {action} (Target: {target})")
                return True
            else:
                print(f"❌ Failed to fetch logs: {response.status}")
                return False
    except urllib.error.HTTPError as e:
        print(f"❌ HTTP Error: {e.code} - {e.reason}")
    except Exception as e:
        print(f"❌ Error fetching logs: {e}")
    return False

if __name__ == "__main__":
    print("--- Verifying Audit Logging (urllib) ---")
    if login(ADMIN_EMAIL, ADMIN_PASSWORD):
        get_audit_logs()
