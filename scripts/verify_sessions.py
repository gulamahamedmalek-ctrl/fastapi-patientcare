
import urllib.request
import urllib.parse
import json
import http.cookiejar
import time

BASE_URL = "http://127.0.0.1:8000"
ADMIN_EMAIL = "admin@hospital.com"
ADMIN_PASSWORD = "AdminPass123"

def test_session_lifecycle():
    print("--- Verifying Session & Cookie Lifecycle ---")
    
    # 1. Login to get cookie and token
    print("1. Logging in...")
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    
    login_url = f"{BASE_URL}/login"
    login_data = urllib.parse.urlencode({"username": ADMIN_EMAIL, "password": ADMIN_PASSWORD}).encode()
    
    try:
        login_req = urllib.request.Request(login_url, data=login_data, method="POST")
        with opener.open(login_req) as response:
            res_body = json.loads(response.read().decode())
            print("✅ Login successful")
            
            # Check for cookie
            cookies = {cookie.name: cookie.value for cookie in cj}
            if "access_token" in cookies:
                print("✅ HTTPOnly Cookie 'access_token' received")
            else:
                print("❌ Cookie not found")
                return False

    except Exception as e:
        print(f"❌ Login failed: {e}")
        return False

    # 2. Test authenticated request using the cookie
    print("2. Testing authenticated request (/api/auth/me)...")
    me_url = f"{BASE_URL}/api/auth/me"
    try:
        me_req = urllib.request.Request(me_url)
        # We don't add the Authorization header; we rely on the cookie
        with opener.open(me_req) as response:
            res_body = json.loads(response.read().decode())
            if res_body.get("email") == ADMIN_EMAIL:
                print(f"✅ Authenticated as: {res_body.get('name')} ({res_body.get('role')})")
            else:
                print(f"❌ Unexpected identity: {res_body}")
                return False
    except Exception as e:
        print(f"❌ Authenticated request failed: {e}")
        return False

    # 3. Logout
    print("3. Logging out...")
    logout_url = f"{BASE_URL}/logout"
    try:
        logout_req = urllib.request.Request(logout_url, data=b'', method="POST")
        with opener.open(logout_req) as response:
            res_body = json.loads(response.read().decode())
            print(f"✅ Logout request successful. Debug: {res_body}")
            
            # Check if cookie was cleared (deleted)
            cookies = {cookie.name: cookie.value for cookie in cj}
            # Note: urllib's CookieJar might not reflect the deletion immediately 
            # if we don't look at the 'Set-Cookie' header, but we'll try a request next.
    except Exception as e:
        print(f"❌ Logout failed: {e}")
        return False

    # 4. Verify session is revoked (request should now fail)
    print("4. Verifying session revocation (request should fail)...")
    try:
        # Re-using the opener that HAD the cookie (if it wasn't cleared) 
        # or just trying the request again. 
        # The server side should have revoked it in the DB.
        with opener.open(me_req) as response:
            print("❌ Session NOT revoked! Request still succeeded.")
            return False
    except urllib.error.HTTPError as e:
        if e.code == 401:
            print("✅ Session successfully revoked! (Received 401 Unauthorized)")
        else:
            print(f"❌ Unexpected error code: {e.code}")
            return False
    except Exception as e:
        print(f"❌ Unexpected failure: {e}")
        return False

    print("--- Session Lifecycle Verified Successfully! ---")
    return True

if __name__ == "__main__":
    test_session_lifecycle()
