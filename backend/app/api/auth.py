"""Auth routes: register, login, profile, saved signals, watchlist."""
from __future__ import annotations

from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.database import get_async_db
from app.core.security import create_access_token, hash_password, verify_password, decode_token
from pydantic import BaseModel, EmailStr, Field

router = APIRouter(prefix="/api/auth", tags=["auth"])
bearer = HTTPBearer(auto_error=False)


# ── Schemas ────────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=30)
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(default="", max_length=80)


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class SaveSignalRequest(BaseModel):
    symbol: str
    timeframe: str
    signal: str
    confidence: float
    entry: float
    stop_loss: float
    take_profit: float
    risk_reward: float
    note: str = ""


class UpdateWatchlistRequest(BaseModel):
    symbols: list[str]


# ── Helpers ────────────────────────────────────────────────────────────────────

def _user_public(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "username": doc["username"],
        "email": doc["email"],
        "full_name": doc.get("full_name", ""),
        "created_at": doc.get("created_at", ""),
        "watchlist": doc.get("watchlist", []),
    }


async def _current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
):
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    payload = decode_token(credentials.credentials)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    db = get_async_db()
    user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


# ── Routes ─────────────────────────────────────────────────────────────────────

@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(body: RegisterRequest):
    db = get_async_db()
    if await db.users.find_one({"email": body.email.lower()}):
        raise HTTPException(status_code=400, detail="Email already registered")
    if await db.users.find_one({"username": body.username.lower()}):
        raise HTTPException(status_code=400, detail="Username taken")

    doc = {
        "username": body.username.lower(),
        "email": body.email.lower(),
        "full_name": body.full_name,
        "hashed_password": hash_password(body.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "watchlist": ["AAPL", "EURUSD", "XAUUSD"],
    }
    result = await db.users.insert_one(doc)
    doc["_id"] = result.inserted_id
    token = create_access_token({"sub": str(result.inserted_id)})
    return TokenResponse(access_token=token, user=_user_public(doc))


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    db = get_async_db()
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_password(body.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token({"sub": str(user["_id"])})
    return TokenResponse(access_token=token, user=_user_public(user))


@router.get("/me")
async def me(current_user: dict = Depends(_current_user)):
    return _user_public(current_user)


# ── Saved signals ──────────────────────────────────────────────────────────────

@router.post("/signals/save")
async def save_signal(body: SaveSignalRequest, current_user: dict = Depends(_current_user)):
    db = get_async_db()
    doc = {
        "user_id": str(current_user["_id"]),
        "created_at": datetime.now(timezone.utc).isoformat(),
        **body.model_dump(),
    }
    result = await db.signals.insert_one(doc)
    return {"id": str(result.inserted_id), "saved": True}


@router.get("/signals")
async def list_signals(current_user: dict = Depends(_current_user)):
    db = get_async_db()
    cursor = db.signals.find({"user_id": str(current_user["_id"])}).sort("created_at", -1).limit(50)
    docs = await cursor.to_list(length=50)
    for d in docs:
        d["id"] = str(d.pop("_id"))
    return docs


@router.delete("/signals/{signal_id}")
async def delete_signal(signal_id: str, current_user: dict = Depends(_current_user)):
    db = get_async_db()
    await db.signals.delete_one({"_id": ObjectId(signal_id), "user_id": str(current_user["_id"])})
    return {"deleted": True}


# ── Journal (user-scoped) ──────────────────────────────────────────────────────

@router.get("/journal")
async def user_journal(current_user: dict = Depends(_current_user)):
    db = get_async_db()
    cursor = db.journal.find({"user_id": str(current_user["_id"])}).sort("created_at", -1).limit(50)
    docs = await cursor.to_list(length=50)
    for d in docs:
        d["id"] = str(d.pop("_id"))
    return docs


@router.post("/journal")
async def user_journal_create(body: dict, current_user: dict = Depends(_current_user)):
    db = get_async_db()
    doc = {
        "user_id": str(current_user["_id"]),
        "created_at": datetime.now(timezone.utc).isoformat(),
        **body,
    }
    result = await db.journal.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


# ── Watchlist ─────────────────────────────────────────────────────────────────

@router.put("/watchlist")
async def update_watchlist(body: UpdateWatchlistRequest, current_user: dict = Depends(_current_user)):
    db = get_async_db()
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": {"watchlist": body.symbols[:30]}},
    )
    return {"watchlist": body.symbols[:30]}
