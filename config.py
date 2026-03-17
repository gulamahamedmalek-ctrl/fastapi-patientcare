import os

class Settings:
    # Security
    SECRET_KEY = os.getenv("SECRET_KEY", "ibrahimmalek12345")
    ALGORITHM = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES = 30
    
    # Database
    MONGODB_URL = os.getenv("MONGODB_URL", "mongodb+srv://ibrahim:ibrahim@cluster0.avakf0a.mongodb.net/?appName=Cluster0")
    DATABASE_NAME = "patient_db"
    
    # Email (optional - can leave empty)
    SMTP_SERVER = os.getenv("SMTP_SERVER", "smtp.gmail.com")
    SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
    EMAIL_ADDRESS = os.getenv("EMAIL_ADDRESS", "")
    EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD", "")

settings = Settings()