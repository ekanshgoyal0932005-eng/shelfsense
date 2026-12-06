from typing import Any
from fastapi import Header, HTTPException, status
from app.database import db
from app.security import decode_access_token
from app.seed import seed_household_data


def get_current_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Resolve authenticated user, or fall back to seeded Demo Household when unauthenticated."""
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        user_id = decode_access_token(token)
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session expired or invalid token.",
            )
        user = db.collection("users").find_one({"id": user_id})
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account not found.",
            )
        return user

    # Default demo household session (explicitly labeled is_demo=True)
    seed_household_data("demo-user")
    demo_user = db.collection("users").find_one({"id": "demo-user"})
    if not demo_user:
        raise HTTPException(status_code=500, detail="Demo user initialization failed.")
    return demo_user
