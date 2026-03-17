
import asyncio
from app.core.database import patients_collection

async def check():
    genders = await patients_collection.distinct("gender")
    print(f"Unique Genders: {genders}")

if __name__ == "__main__":
    asyncio.run(check())
