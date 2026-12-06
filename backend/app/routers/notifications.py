from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends

from app.database import db
from app.deps import get_current_user
from app.services.expiry import compute_freshness

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


def _get_user_prefs(user_id: str) -> dict:
    return db.collection("settings").find_one({"user_id": user_id}) or {}


@router.get("")
def list_notifications(current_user: dict = Depends(get_current_user)) -> dict:
    rows = db.collection("notifications").find({"user_id": current_user["id"]})
    rows.sort(key=lambda n: n.get("created_at", ""), reverse=True)
    unread_count = sum(1 for n in rows if not n.get("read"))
    return {"notifications": rows, "unread_count": unread_count}


@router.post("/check")
def check_and_generate_notifications(current_user: dict = Depends(get_current_user)) -> dict:
    """Scan active inventory and generate live alerts respecting user preferences."""
    user_id = current_user["id"]
    prefs = _get_user_prefs(user_id)
    notif_col = db.collection("notifications")
    existing = notif_col.find({"user_id": user_id})
    existing_keys = {(n.get("category"), n.get("item_id")) for n in existing if not n.get("read")}

    items = db.collection("items").find({"user_id": user_id, "status": "active"})
    created: list[dict] = []
    now_iso = datetime.now(timezone.utc).isoformat()

    for item in items:
        f = compute_freshness(item.get("expiry_date"))
        days = f["days_remaining"]
        qty = float(item.get("quantity") or 0)
        threshold = float(item.get("low_stock_threshold") or 1)

        if item.get("item_type") == "medicine" and prefs.get("notify_medicine", True):
            if f["freshness"] == "unknown" and ("medicine_expiry", item["id"]) not in existing_keys:
                created.append({
                    "id": f"notif-{uuid.uuid4().hex[:8]}",
                    "user_id": user_id,
                    "category": "medicine_expiry",
                    "title": f"Confirm expiry: {item['name']}",
                    "message": "Manufacturer expiry date is unknown. Please confirm the printed date on packaging.",
                    "item_id": item["id"],
                    "read": False,
                    "created_at": now_iso,
                })
            elif days is not None and 0 <= days <= 7 and ("medicine_expiry", item["id"]) not in existing_keys:
                created.append({
                    "id": f"notif-{uuid.uuid4().hex[:8]}",
                    "user_id": user_id,
                    "category": "medicine_expiry",
                    "title": f"Medicine expiring soon: {item['name']}",
                    "message": f"Expires in {days} day(s) ({item.get('expiry_date')}).",
                    "item_id": item["id"],
                    "read": False,
                    "created_at": now_iso,
                })

        if days is not None:
            if days < 0 and prefs.get("notify_expired", True) and ("expired", item["id"]) not in existing_keys:
                created.append({
                    "id": f"notif-{uuid.uuid4().hex[:8]}",
                    "user_id": user_id,
                    "category": "expired",
                    "title": f"Expired: {item['name']}",
                    "message": f"Expired {abs(days)} day(s) ago. Review and remove or dispose safely.",
                    "item_id": item["id"],
                    "read": False,
                    "created_at": now_iso,
                })
            elif days in (0, 1) and prefs.get("notify_expiring_tomorrow", True) and ("expiring_tomorrow", item["id"]) not in existing_keys:
                when = "today" if days == 0 else "tomorrow"
                created.append({
                    "id": f"notif-{uuid.uuid4().hex[:8]}",
                    "user_id": user_id,
                    "category": "expiring_tomorrow",
                    "title": f"Expiring {when}: {item['name']}",
                    "message": f"Use {item['name']} {when} to avoid food waste.",
                    "item_id": item["id"],
                    "read": False,
                    "created_at": now_iso,
                })
            elif 2 <= days <= 3 and prefs.get("notify_three_days", True) and ("expiring_three_days", item["id"]) not in existing_keys:
                created.append({
                    "id": f"notif-{uuid.uuid4().hex[:8]}",
                    "user_id": user_id,
                    "category": "expiring_three_days",
                    "title": f"Use within {days} days: {item['name']}",
                    "message": f"{item['name']} expires on {item.get('expiry_date')}.",
                    "item_id": item["id"],
                    "read": False,
                    "created_at": now_iso,
                })

        if qty <= threshold and prefs.get("notify_low_stock", True) and ("low_inventory", item["id"]) not in existing_keys:
            created.append({
                "id": f"notif-{uuid.uuid4().hex[:8]}",
                "user_id": user_id,
                "category": "low_inventory",
                "title": f"Low stock: {item['name']}",
                "message": f"Only {qty:g} {item.get('unit', 'unit')} left in stock.",
                "item_id": item["id"],
                "read": False,
                "created_at": now_iso,
            })

    if created:
        notif_col.insert_many(created)

    rows = notif_col.find({"user_id": user_id})
    rows.sort(key=lambda n: n.get("created_at", ""), reverse=True)
    return {
        "new_alerts": created,
        "notifications": rows,
        "unread_count": sum(1 for n in rows if not n.get("read")),
    }


@router.post("/{notif_id}/read")
def mark_read(notif_id: str, current_user: dict = Depends(get_current_user)) -> dict:
    db.collection("notifications").update_one(
        {"id": notif_id, "user_id": current_user["id"]},
        {"$set": {"read": True}},
    )
    return {"ok": True}


@router.post("/read-all")
def mark_all_read(current_user: dict = Depends(get_current_user)) -> dict:
    db.collection("notifications").update_many(
        {"user_id": current_user["id"]},
        {"$set": {"read": True}},
    )
    return {"ok": True}


@router.delete("")
def clear_notifications(current_user: dict = Depends(get_current_user)) -> dict:
    db.collection("notifications").delete_many({"user_id": current_user["id"]})
    return {"cleared": True}
