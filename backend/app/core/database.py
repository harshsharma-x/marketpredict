"""MongoDB connection — single shared client."""
from __future__ import annotations

from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import MongoClient

MONGO_URL = "mongodb://localhost:27017"
DB_NAME = "marketpredict"

# Async client for FastAPI routes
async_client: AsyncIOMotorClient | None = None
db_connected = False


def get_async_db():
    if async_client is None:
        raise RuntimeError("Database not connected. MongoDB is required for this operation.")
    return async_client[DB_NAME]  # type: ignore[index]


def get_db():
    """Sync client — used only in startup/scripts."""
    client = MongoClient(MONGO_URL, serverSelectionTimeoutMS=3000)
    return client[DB_NAME]


async def connect_db():
    global async_client, db_connected
    try:
        async_client = AsyncIOMotorClient(MONGO_URL, serverSelectionTimeoutMS=3000)
        db = async_client[DB_NAME]
        # Create indexes
        await db.users.create_index("email", unique=True)
        await db.users.create_index("username", unique=True)
        await db.journal.create_index("user_id")
        await db.signals.create_index([("user_id", 1), ("created_at", -1)])
        await db.watchlists.create_index("user_id", unique=True)
        db_connected = True
        print("[DB] ✓ Connected to MongoDB")
    except Exception as e:
        db_connected = False
        print(f"[DB] ✗ Could not connect to MongoDB: {e}")
        print(f"[DB] Starting in demo mode — API available without persistence")


async def disconnect_db():
    global async_client
    if async_client:
        async_client.close()
        print("[DB] Disconnected from MongoDB")
