from collections import defaultdict
from typing import Any, Optional
from fastapi import APIRouter, Depends, Query

from app.database import db
from app.deps import get_current_user
from app.services.analytics import compute_dashboard_and_analytics
from app.services.expiry import compute_freshness

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/overview")
def get_overview(
    period: str = Query(default="monthly", pattern="^(monthly|weekly)$"),
    current_user: dict = Depends(get_current_user),
) -> dict:
    user_id = current_user["id"]
    items = db.collection("items").find({"user_id": user_id})
    receipts = db.collection("receipts").find({"user_id": user_id})
    activities = db.collection("activities").find({"user_id": user_id})
    return compute_dashboard_and_analytics(items, receipts, activities, period=period)


@router.get("/calendar")
def get_calendar_events(
    item_type: str = Query(default="all", pattern="^(all|pantry|medicine)$"),
    month: Optional[str] = Query(default=None),
    current_user: dict = Depends(get_current_user),
) -> dict:
    filt: dict[str, Any] = {"user_id": current_user["id"], "status": "active"}
    if item_type != "all":
        filt["item_type"] = item_type

    items = db.collection("items").find(filt)
    by_date: dict[str, list[dict[str, Any]]] = defaultdict(list)
    unconfirmed_medicines: list[dict[str, Any]] = []

    for item in items:
        exp = item.get("expiry_date")
        freshness = compute_freshness(exp)
        enriched = {**item, **freshness}
        if not exp:
            if item.get("item_type") == "medicine":
                unconfirmed_medicines.append(enriched)
            continue
        if month and not exp.startswith(month):
            # Include upcoming reminders outside month in separate list; still keep full map for calendar
            pass
        by_date[exp[:10]].append(enriched)

    upcoming = []
    for date_key in sorted(by_date.keys()):
        for it in by_date[date_key]:
            if it["days_remaining"] is not None and it["days_remaining"] <= 7:
                upcoming.append(it)

    return {
        "events_by_date": dict(by_date),
        "upcoming": upcoming,
        "unconfirmed_medicines": unconfirmed_medicines,
    }
