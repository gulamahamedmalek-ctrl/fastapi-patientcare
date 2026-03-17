"""
Email utility for sending OTPs via Gmail SMTP.

Requires two environment variables:
    SMTP_EMAIL    - Your Gmail address (e.g. yourname@gmail.com)
    SMTP_PASSWORD - A Gmail App Password (NOT your regular password)

To create a Gmail App Password:
1. Go to https://myaccount.google.com/apppasswords
2. Select "Mail" and your device
3. Copy the 16-character password
4. Add it to your .env file as SMTP_PASSWORD
"""

import smtplib
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from dotenv import load_dotenv

load_dotenv()

SMTP_EMAIL = os.getenv("EMAIL_ADDRESS", "")
SMTP_PASSWORD = os.getenv("EMAIL_PASSWORD", "")
SMTP_SERVER = os.getenv("SMTP_SERVER", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))


def send_otp_email(to_email: str, otp_code: str, purpose: str = "verification") -> bool:
    """
    Send a 6-digit OTP to the given email address via Gmail SMTP.
    
    Args:
        to_email: Recipient email address
        otp_code: The 6-digit OTP code
        purpose: Either 'verification', 'login', or 'reset'
    
    Returns:
        True if sent successfully, False otherwise
    """
    if not SMTP_EMAIL or not SMTP_PASSWORD:
        print(f"⚠️  SMTP not configured. OTP for {to_email}: {otp_code}")
        return False

    subject_map = {
        "verification": "MedCore — Verify Your Email",
        "login": "MedCore — Your Login Code",
        "reset": "MedCore — Password Reset Code",
        "approval": "MedCore — Your Account Has Been Approved!",
    }

    subject = subject_map.get(purpose, "MedCore — Your OTP Code")

    if purpose == "approval":
        html_body = f"""
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <div style="text-align: center; margin-bottom: 24px;">
            <div style="display: inline-block; background: #2563eb; color: white; padding: 12px 16px; border-radius: 12px; font-size: 20px; font-weight: bold;">
                🏥 MedCore
            </div>
        </div>
        
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 32px; text-align: center;">
            <h2 style="color: #166534; margin: 0 0 12px 0; font-size: 22px;">✅ Account Approved!</h2>
            <p style="color: #15803d; margin: 0 0 20px 0; font-size: 14px;">
                Your MedCore registration has been approved by the administrator.
            </p>
            <p style="color: #166534; font-size: 14px; margin: 0;">
                You can now <strong>log in</strong> to the system using your registered email and password.
            </p>
        </div>
        
        <p style="color: #94a3b8; text-align: center; font-size: 11px; margin-top: 20px;">
            MedCore Hospital Management System
        </p>
    </div>
    """
    else:
        html_body = f"""
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <div style="text-align: center; margin-bottom: 24px;">
            <div style="display: inline-block; background: #2563eb; color: white; padding: 12px 16px; border-radius: 12px; font-size: 20px; font-weight: bold;">
                🏥 MedCore
            </div>
        </div>
        
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; text-align: center;">
            <h2 style="color: #1e293b; margin: 0 0 8px 0; font-size: 20px;">Your Verification Code</h2>
            <p style="color: #64748b; margin: 0 0 24px 0; font-size: 14px;">
                Use this code to {
                    'verify your email and complete registration' if purpose == 'verification' 
                    else 'log in to your account' if purpose == 'login'
                    else 'reset your password'
                }.
            </p>
            
            <div style="background: white; border: 2px solid #2563eb; border-radius: 12px; padding: 20px; display: inline-block; min-width: 200px;">
                <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #2563eb; font-family: monospace;">
                    {otp_code}
                </span>
            </div>
            
            <p style="color: #94a3b8; margin: 24px 0 0 0; font-size: 12px;">
                This code expires in <strong>5 minutes</strong>. Do not share it with anyone.
            </p>
        </div>
        
        <p style="color: #94a3b8; text-align: center; font-size: 11px; margin-top: 20px;">
            If you didn't request this code, please ignore this email.
        </p>
    </div>
    """

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"MedCore HMS <{SMTP_EMAIL}>"
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html"))

    # Try SSL (port 465) first, then TLS (port 587)
    try:
        try:
            with smtplib.SMTP_SSL(SMTP_SERVER, 465) as server:
                server.login(SMTP_EMAIL, SMTP_PASSWORD)
                server.sendmail(SMTP_EMAIL, to_email, msg.as_string())
        except Exception:
            with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
                server.ehlo()
                server.starttls()
                server.ehlo()
                server.login(SMTP_EMAIL, SMTP_PASSWORD)
                server.sendmail(SMTP_EMAIL, to_email, msg.as_string())
        print(f"✅ OTP email sent to {to_email}")
        return True
    except smtplib.SMTPAuthenticationError:
        print(f"❌ SMTP Auth Failed for {SMTP_EMAIL}. You need a Gmail App Password, NOT your regular password.")
        print(f"   Get one at: https://myaccount.google.com/apppasswords")
        return False
    except Exception as e:
        print(f"❌ Failed to send email to {to_email}: {e}")
        print(f"   Using email: {SMTP_EMAIL}, server: {SMTP_SERVER}")
        return False
