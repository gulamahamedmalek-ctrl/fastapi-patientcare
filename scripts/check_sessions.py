
import asyncio
from app.core.database import sessions_collection

async def check_sessions():
    print("--- Session Collection Content ---")
    cursor = sessions_collection.find({})
    sessions = await cursor.to_list(length=100)
    for s in sessions:
        print(f"ID: {s['_id']}, User: {s['user_email']}, Active: {s['is_active']}, Expires: {s['expires_at']}")
    print(f"Total: {len(sessions)}")

if __name__ == "__main__":
    asyncio.run(check_sessions())
