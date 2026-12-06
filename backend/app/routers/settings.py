from fastapi import APIRouter, Depends

from app.database import db
from app.deps import get_current_user
from app.models import SettingsUpdateRequest
from app.seed import seed_household_data

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
def get_user_settings(current_user: dict = Depends(get_current_user)) -> dict:
    user_id = current_user["id"]
    doc = db.collection("settings").find_one({"user_id": user_id})
    if not doc:
        doc = {
            "user_id": user_id,
            "profile_name": current_user.get("name", "Maya Lin"),
            "household_name": current_user.get("household_name", "My Household"),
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
        db.collection("settings").insert_one(doc)
    return {"settings": doc}


@router.patch("")
def update_user_settings(
    payload: SettingsUpdateRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    user_id = current_user["id"]
    updates = payload.model_dump(exclude_unset=True)
    if updates:
        db.collection("settings").update_one({"user_id": user_id}, {"$set": updates})
        user_updates = {}
        if "profile_name" in updates:
            user_updates["name"] = updates["profile_name"]
        if "household_name" in updates:
            user_updates["household_name"] = updates["household_name"]
        if user_updates:
            db.collection("users").update_one({"id": user_id}, {"$set": user_updates})

    doc = db.collection("settings").find_one({"user_id": user_id})
    return {"settings": doc}


@router.post("/reset-demo")
def reset_demo(current_user: dict = Depends(get_current_user)) -> dict:
    seed_household_data(current_user["id"], force=True)
    return {"reset": True}


@router.get("/export")
def export_data(current_user: dict = Depends(get_current_user)) -> dict:
    user_id = current_user["id"]
    return {
        "user": {
            "name": current_user.get("name"),
            "email": current_user.get("email"),
            "household_name": current_user.get("household_name"),
        },
        "settings": db.collection("settings").find_one({"user_id": user_id}),
        "items": db.collection("items").find({"user_id": user_id}),
        "receipts": db.collection("receipts").find({"user_id": user_id}),
        "activities": db.collection("activities").find({"user_id": user_id}),
    }


@router.delete("/clear-inventory")
def clear_inventory(current_user: dict = Depends(get_current_user)) -> dict:
    user_id = current_user["id"]
    db.collection("items").delete_many({"user_id": user_id})
    db.collection("receipts").delete_many({"user_id": user_id})
    db.collection("activities").delete_many({"user_id": user_id})
    db.collection("notifications").delete_many({"user_id": user_id})
    return {"cleared": True}
