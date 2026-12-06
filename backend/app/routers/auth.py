from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException, status

from app.database import db
from app.deps import get_current_user
from app.models import ForgotPasswordRequest, UserLoginRequest, UserSignupRequest
from app.security import create_access_token, hash_password, verify_password
from app.seed import seed_household_data

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _public_user(u: dict) -> dict:
    return {
        "id": u["id"],
        "name": u["name"],
        "email": u["email"],
        "household_name": u.get("household_name", "My Household"),
        "is_demo": bool(u.get("is_demo", False)),
    }


@router.post("/signup")
def signup(payload: UserSignupRequest) -> dict:
    users = db.collection("users")
    email = payload.email.strip().lower()
    if users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    user_id = f"usr-{uuid.uuid4().hex[:10]}"
    user_doc = {
        "id": user_id,
        "name": payload.name.strip(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "household_name": payload.household_name.strip() or "My Household",
        "is_demo": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    users.insert_one(user_doc)

    db.collection("settings").insert_one(
        {
            "user_id": user_id,
            "profile_name": user_doc["name"],
            "household_name": user_doc["household_name"],
            "household_size": 2,
            "currency": "USD",
            "notify_expiring_tomorrow": True,
            "notify_three_days": True,
            "notify_expired": True,
            "notify_low_stock": True,
            "notify_medicine": True,
            "notify_recipes": True,
            "browser_notifications_enabled": False,
            "reminder_hour": 9,
            "accent_theme": "sage",
            "reduced_motion": False,
        }
    )

    token = create_access_token(user_id)
    return {"access_token": token, "token_type": "bearer", "user": _public_user(user_doc)}


@router.post("/login")
def login(payload: UserLoginRequest) -> dict:
    seed_household_data("demo-user")
    users = db.collection("users")
    email = payload.email.strip().lower()
    user = users.find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user["id"])
    return {"access_token": token, "token_type": "bearer", "user": _public_user(user)}


@router.post("/demo")
def demo_session() -> dict:
    seed_household_data("demo-user")
    user = db.collection("users").find_one({"id": "demo-user"})
    if not user:
        raise HTTPException(status_code=500, detail="Demo account unavailable.")
    token = create_access_token("demo-user")
    return {"access_token": token, "token_type": "bearer", "user": _public_user(user)}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest) -> dict:
    email = payload.email.strip().lower()
    user = db.collection("users").find_one({"email": email})
    return {
        "accepted": True,
        "email_dispatched": False,
        "message": (
            f"Reset instructions prepared for {email}. "
            "Note: Outbound SMTP email delivery is not configured in local mode; "
            "connect an email provider (Resend/SendGrid) in production to send reset links."
        )
        if user
        else (
            "If an account exists for that email, reset instructions are prepared. "
            "Outbound SMTP delivery is disabled in local mode."
        ),
    }


@router.get("/me")
def me(current_user: dict = Depends(get_current_user)) -> dict:
    return {"user": _public_user(current_user)}
