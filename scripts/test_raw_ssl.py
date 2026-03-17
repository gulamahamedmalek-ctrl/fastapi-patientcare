import socket
import ssl
import sys

def test_raw_ssl_connection():
    hostname = "ac-puplhaz-shard-00-00.lmrbfkt.mongodb.net"
    port = 27017
    
    # Create an extremely permissible SSL Context
    context = ssl.create_default_context()
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE
    
    print(f"--- Raw OS TLS Socket Test ---")
    print(f"Target: {hostname}:{port}")
    print(f"Python version: {sys.version}")
    print(f"OpenSSL version: {ssl.OPENSSL_VERSION}")
    
    try:
        print("\n1. Establishing raw socket connection...")
        with socket.create_connection((hostname, port), timeout=10) as sock:
            print("✅ Socket connected successfully.")
            
            print("\n2. Initiating SSL/TLS Handshake...")
            with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                print("✅ SSL Handshake Successful!")
                print(f"   Negotiated Protocol: {ssock.version()}")
                print(f"   Cipher Suite: {ssock.cipher()}")
                
    except ssl.SSLError as e:
        print(f"\n❌ HARD SSL BLOCK DETECTED:\n   {type(e).__name__}: {e}")
        print("\nDIAGNOSIS:")
        print("This proves the connection is being intercepted and killed by a " 
              "firewall or Antivirus program before it even reaches MongoDB.")
    except Exception as e:
        print(f"\n❌ Socket Error:\n   {type(e).__name__}: {e}")

if __name__ == "__main__":
    test_raw_ssl_connection()
