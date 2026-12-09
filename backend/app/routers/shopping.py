from datetime import date, datetime, timezone
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.database import db
from app.deps import get_current_user
from app.services.expiry import classify_product, estimate_expiry_date

router = APIRouter(prefix="/api/shopping", tags=["shopping"])


class ShoppingItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    category: str = "Other"
    item_type: str = "pantry"
    quantity: float = Field(default=1.0, gt=0)
    unit: str = "unit"
    estimated_price: float = Field(default=0.0, ge=0)
    source: str = "manual"


class ShoppingItemUpdate(BaseModel):
    checked: Optional[bool] = None
    quantity: Optional[float] = Field(default=None, gt=0)
    estimated_price: Optional[float] = Field(default=None, ge=0)
    name: Optional[str] = None


@router.get("")
def list_shopping_items(current_user: dict = Depends(get_current_user)) -> dict:
    user_id = current_user["id"]
    rows = db.collection("shopping_list").find({"user_id": user_id})
    rows.sort(key=lambda r: (bool(r.get("checked")), r.get("created_at", "")))

    # Compute live restock suggestions from low-stock active items or recently consumed/wasted items
    existing_names = {r.get("name", "").strip().lower() for r in rows}
    all_items = db.collection("items").find({"user_id": user_id})
    suggestions: list[dict] = []
    seen_sug: set[str] = set()

    for it in all_items:
        nm = it.get("name", "").strip()
        key = nm.lower()
        if not nm or key in existing_names or key in seen_sug:
            continue
        qty = float(it.get("quantity") or 0)
        threshold = float(it.get("low_stock_threshold") or 1)
        is_low = it.get("status") == "active" and qty <= threshold
        is_used_up = it.get("status") in ("consumed", "wasted", "disposed")
        if is_low or is_used_up:
            seen_sug.add(key)
            suggestions.append(
                {
                    "source_item_id": it["id"],
                    "name": nm,
                    "category": it.get("category", "Other"),
                    "item_type": it.get("item_type", "pantry"),
                    "quantity": 1,
                    "unit": it.get("unit", "unit"),
                    "estimated_price": round(float(it.get("price") or 0), 2),
                    "reason": "Low stock" if is_low else f"Recently {it.get('status')}",
                }
            )

    return {"items": rows, "suggestions": suggestions[:8]}


@router.post("")
def add_shopping_item(
    payload: ShoppingItemCreate,
    current_user: dict = Depends(get_current_user),
) -> dict:
    doc = {
        "id": f"shp-{uuid.uuid4().hex[:8]}",
        "user_id": current_user["id"],
        "name": payload.name.strip(),
        "category": payload.category,
        "item_type": payload.item_type,
        "quantity": payload.quantity,
        "unit": payload.unit,
        "estimated_price": round(payload.estimated_price, 2),
        "checked": False,
        "source": payload.source,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    db.collection("shopping_list").insert_one(doc)
    return {"item": doc}


@router.post("/sync-low-stock")
def sync_low_stock_to_list(current_user: dict = Depends(get_current_user)) -> dict:
    user_id = current_user["id"]
    col = db.collection("shopping_list")
    existing_names = {r.get("name", "").strip().lower() for r in col.find({"user_id": user_id})}
    active_items = db.collection("items").find({"user_id": user_id, "status": "active"})

    added: list[dict] = []
    now_iso = datetime.now(timezone.utc).isoformat()
    for it in active_items:
        qty = float(it.get("quantity") or 0)
        threshold = float(it.get("low_stock_threshold") or 1)
        nm = it.get("name", "").strip()
        if qty <= threshold and nm and nm.lower() not in existing_names:
            existing_names.add(nm.lower())
            doc = {
                "id": f"shp-{uuid.uuid4().hex[:8]}",
                "user_id": user_id,
                "name": nm,
                "category": it.get("category", "Other"),
                "item_type": it.get("item_type", "pantry"),
                "quantity": 1,
                "unit": it.get("unit", "unit"),
                "estimated_price": round(float(it.get("price") or 0), 2),
                "checked": False,
                "source": "low_stock_sync",
                "created_at": now_iso,
            }
            added.append(doc)

    if added:
        col.insert_many(added)
    return {"added_count": len(added), "added": added}


@router.patch("/{item_id}")
def update_shopping_item(
    item_id: str,
    payload: ShoppingItemUpdate,
    current_user: dict = Depends(get_current_user),
) -> dict:
    col = db.collection("shopping_list")
    existing = col.find_one({"id": item_id, "user_id": current_user["id"]})
    if not existing:
        raise HTTPException(status_code=404, detail="Shopping item not found.")

    updates = payload.model_dump(exclude_unset=True)
    if updates:
        col.update_one({"id": item_id, "user_id": current_user["id"]}, {"$set": updates})
    updated = col.find_one({"id": item_id, "user_id": current_user["id"]})
    return {"item": updated}


@router.post("/restock-checked")
def restock_checked_items(current_user: dict = Depends(get_current_user)) -> dict:
    user_id = current_user["id"]
    col = db.collection("shopping_list")
    checked_rows = col.find({"user_id": user_id, "checked": True})
    if not checked_rows:
        raise HTTPException(status_code=400, detail="Check off at least one purchased item to restock.")

    today_str = date.today().isoformat()
    now_iso = datetime.now(timezone.utc).isoformat()
    created_items: list[dict] = []

    for row in checked_rows:
        name = row["name"]
        item_type = row.get("item_type", "pantry")
        category = row.get("category") or classify_product(name)[1]

        if item_type == "medicine":
            expiry_date = None
            expiry_source = "unknown"
        else:
            est_date, _ = estimate_expiry_date(today_str, category, name)
            expiry_date = est_date
            expiry_source = "estimated"

        created_items.append(
            {
                "id": f"{'med' if item_type == 'medicine' else 'itm'}-{uuid.uuid4().hex[:8]}",
                "user_id": user_id,
                "name": name,
                "item_type": item_type,
                "category": category,
                "quantity": float(row.get("quantity") or 1),
                "unit": row.get("unit") or "unit",
                "price": round(float(row.get("estimated_price") or 0), 2),
                "purchase_date": today_str,
                "expiry_date": expiry_date,
                "expiry_source": expiry_source,
                "low_stock_threshold": 5 if item_type == "medicine" else 1,
                "storage_location": "Medicine Cabinet" if item_type == "medicine" else "Pantry / Fridge",
                "status": "active",
                "created_at": now_iso,
            }
        )

    db.collection("items").insert_many(created_items)
    col.delete_many({"user_id": user_id, "checked": True})

    db.collection("activities").insert_one(
        {
            "id": f"act-{uuid.uuid4().hex[:8]}",
            "user_id": user_id,
            "kind": "item_added",
            "title": f"Restocked {len(created_items)} item(s) from Shopping List",
            "detail": ", ".join(i["name"] for i in created_items[:3]),
            "created_at": now_iso,
        }
    )

    return {"restocked_count": len(created_items), "items": created_items}


@router.delete("/{item_id}")
def delete_shopping_item(
    item_id: str,
    current_user: dict = Depends(get_current_user),
) -> dict:
    deleted = db.collection("shopping_list").delete_one({"id": item_id, "user_id": current_user["id"]})
    if not deleted:
        raise HTTPException(status_code=404, detail="Shopping item not found.")
    return {"deleted": True}
