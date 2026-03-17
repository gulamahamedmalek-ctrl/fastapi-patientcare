import logging
from datetime import datetime
from app.core.database import audit_logs_collection

logger = logging.getLogger("medcore.audit")

async def log_audit(user_email: str, action: str, target_id: str = None, details: dict = None):
    """Log critical actions to database with proper logging"""
    try:
        log_entry = {
            "user_email": user_email,
            "action": action,
            "target_id": target_id,
            "details": details,
            "timestamp": datetime.utcnow()
        }
        await audit_logs_collection.insert_one(log_entry)
        logger.info(f"Audit: {user_email} -> {action} [{target_id}]")
    except Exception as e:
        logger.error(f"Failed to log audit: {str(e)}")
