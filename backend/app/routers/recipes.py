from datetime import date, datetime, timezone
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, Query

from app.database import db
from app.deps import get_current_user
from app.models import RecipeMarkUsedRequest
from app.services.expiry import compute_freshness
from app.services.recipes import recipe_service

router = APIRouter(prefix="/api/recipes", tags=["recipes"])


@router.get("")
def get_smart_recipes(
    filters: Optional[str] = Query(default=None),
    current_user: dict = Depends(get_current_user),
) -> dict:
    items = db.collection("items").find({"user_id": current_user["id"], "status": "active"})
    filter_list = [f.strip() for f in filters.split(",") if f.strip()] if filters else []
    recipes = recipe_service.generate_recipes(items, filter_list)
    return {"recipes": recipes}


@router.post("/mark-used")
def mark_recipe_ingredients_used(
    payload: RecipeMarkUsedRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    items_col = db.collection("items")
    today_str = date.today().isoformat()
    consumed_names: list[str] = []
    saved_total = 0.0

    for item_id in payload.item_ids:
        item = items_col.find_one({"id": item_id, "user_id": current_user["id"], "status": "active"})
        if not item or item.get("item_type") != "pantry":
            continue
        freshness = compute_freshness(item.get("expiry_date"))
        if freshness["days_remaining"] is not None and freshness["days_remaining"] < 0:
            continue
        items_col.update_one(
            {"id": item_id, "user_id": current_user["id"]},
            {"$set": {"status": "consumed", "resolved_at": today_str}},
        )
        consumed_names.append(item["name"])
        saved_total += float(item.get("price") or 0.0)

    if consumed_names:
        db.collection("activities").insert_one(
            {
                "id": f"act-{uuid.uuid4().hex[:8]}",
                "user_id": current_user["id"],
                "kind": "item_consumed",
                "title": f"Cooked {payload.recipe_title}",
                "detail": f"Used {len(consumed_names)} pantry item(s) · Saved ₹{saved_total:.2f}",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )

    return {
        "used_count": len(consumed_names),
        "consumed_items": consumed_names,
        "saved_amount": round(saved_total, 2),
    }
