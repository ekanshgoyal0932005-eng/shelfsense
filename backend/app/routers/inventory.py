from datetime import date, datetime, timezone
import uuid
from typing import Any, Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query

from app.database import db
from app.deps import get_current_user
from app.models import InventoryActionRequest, InventoryItemCreate, InventoryItemUpdate
from app.services.expiry import classify_product, compute_freshness, estimate_expiry_date

router = APIRouter(prefix="/api/items", tags=["inventory"])


def _enrich_item(item: dict[str, Any]) -> dict[str, Any]:
    freshness = compute_freshness(item.get("expiry_date"))
    threshold = float(item.get("low_stock_threshold") or 1.0)
    qty = float(item.get("quantity") or 0.0)
    return {
        **item,
        **freshness,
        "is_low_stock": item.get("status") == "active" and qty <= threshold,
    }


def _log_activity(user_id: str, kind: str, title: str, detail: str) -> None:
    db.collection("activities").insert_one(
        {
            "id": f"act-{uuid.uuid4().hex[:8]}",
            "user_id": user_id,
            "kind": kind,
            "title": title,
            "detail": detail,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
    )


@router.get("/barcode/{code}")
async def lookup_barcode(
    code: str,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Look up a packaged product via OpenFoodFacts without fabricating results on failure."""
    clean = "".join(ch for ch in code if ch.isdigit())
    if len(clean) < 6:
        raise HTTPException(status_code=400, detail="Enter a valid barcode (at least 6 digits).")

    url = f"https://world.openfoodfacts.org/api/v2/product/{clean}.json"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url, headers={"User-Agent": "ShelfSense/1.0"})
            data = resp.json()
    except Exception:
        return {
            "found": False,
            "barcode": clean,
            "error": "Could not reach OpenFoodFacts barcode database right now. Please enter item details manually.",
        }

    if data.get("status") != 1 or not data.get("product"):
        return {
            "found": False,
            "barcode": clean,
            "error": f"No product found for barcode {clean}. Please enter item details manually.",
        }

    prod = data["product"]
    name = (prod.get("product_name") or prod.get("generic_name") or "").strip()
    if not name:
        return {
            "found": False,
            "barcode": clean,
            "error": f"Barcode {clean} returned an incomplete listing. Please enter item name manually.",
        }

    brand = (prod.get("brands") or "").split(",")[0].strip()
    full_name = f"{brand} {name}".strip() if brand and brand.lower() not in name.lower() else name
    item_type, category, _, reason = classify_product(full_name)
    qty_text = (prod.get("quantity") or "unit").strip()

    return {
        "found": True,
        "barcode": clean,
        "name": full_name[:120],
        "item_type": item_type,
        "category": category,
        "unit": qty_text[:28] or "unit",
        "expiry_hint": reason,
        "source": "OpenFoodFacts",
    }


@router.get("")
def list_items(
    item_type: Optional[str] = Query(default=None),
    status: str = Query(default="active"),
    category: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    sort: str = Query(default="expiry_asc"),
    current_user: dict = Depends(get_current_user),
) -> dict:
    filt: dict[str, Any] = {"user_id": current_user["id"]}
    if item_type:
        filt["item_type"] = item_type
    if status and status != "all":
        if status == "history":
            filt["status"] = {"$in": ["consumed", "wasted", "disposed"]}
        else:
            filt["status"] = status
    if category and category != "All":
        filt["category"] = category

    rows = db.collection("items").find(filt)
    enriched = [_enrich_item(r) for r in rows]

    if search:
        q = search.strip().lower()
        enriched = [
            i for i in enriched
            if q in i.get("name", "").lower()
            or q in i.get("category", "").lower()
            or q in (i.get("merchant") or "").lower()
            or q in (i.get("notes") or "").lower()
        ]

    if sort == "expiry_asc":
        enriched.sort(key=lambda x: (x["days_remaining"] is None, x["days_remaining"] if x["days_remaining"] is not None else 9999))
    elif sort == "expiry_desc":
        enriched.sort(key=lambda x: (x["days_remaining"] is None, -(x["days_remaining"] if x["days_remaining"] is not None else -9999)))
    elif sort == "name":
        enriched.sort(key=lambda x: x.get("name", "").lower())
    elif sort == "newest":
        enriched.sort(key=lambda x: x.get("created_at", ""), reverse=True)

    return {"items": enriched, "count": len(enriched)}


@router.post("")
def create_item(
    payload: InventoryItemCreate,
    current_user: dict = Depends(get_current_user),
) -> dict:
    expiry_date = payload.expiry_date
    expiry_source = payload.expiry_source

    if payload.item_type == "medicine":
        # Never invent medicine expiry dates
        if not expiry_date:
            expiry_date = None
            expiry_source = "unknown"
        elif expiry_source in ("estimated", "manual"):
            expiry_source = "manufacturer"
    else:
        if not expiry_date:
            est_date, _ = estimate_expiry_date(payload.purchase_date, payload.category, payload.name)
            expiry_date = est_date
            expiry_source = "estimated"

    doc = {
        "id": f"{'med' if payload.item_type == 'medicine' else 'itm'}-{uuid.uuid4().hex[:8]}",
        "user_id": current_user["id"],
        "name": payload.name.strip(),
        "item_type": payload.item_type,
        "category": payload.category,
        "quantity": payload.quantity,
        "unit": payload.unit,
        "price": round(payload.price, 2),
        "purchase_date": payload.purchase_date[:10],
        "expiry_date": expiry_date[:10] if expiry_date else None,
        "expiry_source": expiry_source,
        "dosage_info": payload.dosage_info,
        "low_stock_threshold": payload.low_stock_threshold,
        "notes": payload.notes,
        "merchant": payload.merchant,
        "storage_location": payload.storage_location,
        "image_key": payload.image_key,
        "status": "active",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    db.collection("items").insert_one(doc)
    _log_activity(
        current_user["id"],
        "medicine_reminder" if doc["item_type"] == "medicine" and not doc["expiry_date"] else "item_added",
        f"Added {doc['name']}",
        f"{doc['category']} · {doc['quantity']} {doc['unit']}",
    )
    return {"item": _enrich_item(doc)}


@router.patch("/{item_id}")
def update_item(
    item_id: str,
    payload: InventoryItemUpdate,
    current_user: dict = Depends(get_current_user),
) -> dict:
    items_col = db.collection("items")
    existing = items_col.find_one({"id": item_id, "user_id": current_user["id"]})
    if not existing:
        raise HTTPException(status_code=404, detail="Item not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "expiry_date" in updates and updates["expiry_date"]:
        updates["expiry_date"] = updates["expiry_date"][:10]
        if existing.get("item_type") == "medicine" and "expiry_source" not in updates:
            updates["expiry_source"] = "manufacturer"
    elif "expiry_date" in updates and not updates["expiry_date"]:
        updates["expiry_date"] = None
        if existing.get("item_type") == "medicine":
            updates["expiry_source"] = "unknown"

    if "purchase_date" in updates and updates["purchase_date"]:
        updates["purchase_date"] = updates["purchase_date"][:10]

    if updates:
        items_col.update_one({"id": item_id, "user_id": current_user["id"]}, {"$set": updates})

    updated = items_col.find_one({"id": item_id, "user_id": current_user["id"]})
    assert updated is not None
    return {"item": _enrich_item(updated)}


@router.post("/{item_id}/consume")
def consume_item(
    item_id: str,
    payload: Optional[InventoryActionRequest] = None,
    current_user: dict = Depends(get_current_user),
) -> dict:
    items_col = db.collection("items")
    item = items_col.find_one({"id": item_id, "user_id": current_user["id"]})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found.")

    freshness = compute_freshness(item.get("expiry_date"))
    if item.get("item_type") == "medicine" and freshness["freshness"] == "expired":
        raise HTTPException(
            status_code=400,
            detail="Expired medicines must not be consumed. Please mark as safely disposed instead.",
        )

    req_qty = payload.quantity if payload and payload.quantity else None
    cur_qty = float(item.get("quantity") or 1.0)
    today_str = date.today().isoformat()

    if req_qty and req_qty < cur_qty:
        ratio = req_qty / cur_qty
        consumed_price = round(float(item.get("price") or 0.0) * ratio, 2)
        rem_price = round(max(0.0, float(item.get("price") or 0.0) - consumed_price), 2)
        items_col.update_one(
            {"id": item_id, "user_id": current_user["id"]},
            {"$set": {"quantity": round(cur_qty - req_qty, 2), "price": rem_price}},
        )
        clone = {
            **item,
            "id": f"hist-{uuid.uuid4().hex[:8]}",
            "quantity": req_qty,
            "price": consumed_price,
            "status": "consumed",
            "resolved_at": today_str,
        }
        items_col.insert_one(clone)
        _log_activity(
            current_user["id"],
            "item_consumed",
            f"Used {req_qty:g} {item.get('unit', '')} of {item['name']}".strip(),
            f"Saved ₹{consumed_price:.2f}",
        )
        updated = items_col.find_one({"id": item_id, "user_id": current_user["id"]})
        return {"item": _enrich_item(updated), "fully_consumed": False}

    items_col.update_one(
        {"id": item_id, "user_id": current_user["id"]},
        {"$set": {"status": "consumed", "resolved_at": today_str}},
    )
    saved_val = float(item.get("price") or 0.0)
    _log_activity(
        current_user["id"],
        "item_consumed",
        f"Consumed {item['name']}",
        f"Saved ₹{saved_val:.2f} before expiry" if item.get("item_type") == "pantry" else "Logged medicine usage",
    )
    updated = items_col.find_one({"id": item_id, "user_id": current_user["id"]})
    return {"item": _enrich_item(updated), "fully_consumed": True}


@router.post("/{item_id}/waste")
def waste_item(
    item_id: str,
    current_user: dict = Depends(get_current_user),
) -> dict:
    items_col = db.collection("items")
    item = items_col.find_one({"id": item_id, "user_id": current_user["id"]})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found.")

    new_status = "disposed" if item.get("item_type") == "medicine" else "wasted"
    today_str = date.today().isoformat()
    items_col.update_one(
        {"id": item_id, "user_id": current_user["id"]},
        {"$set": {"status": new_status, "resolved_at": today_str}},
    )
    _log_activity(
        current_user["id"],
        "item_wasted",
        f"{'Safely disposed' if new_status == 'disposed' else 'Marked wasted'}: {item['name']}",
        f"Value ₹{float(item.get('price') or 0):.2f}",
    )
    updated = items_col.find_one({"id": item_id, "user_id": current_user["id"]})
    return {"item": _enrich_item(updated)}


@router.delete("/{item_id}")
def delete_item(
    item_id: str,
    current_user: dict = Depends(get_current_user),
) -> dict:
    deleted = db.collection("items").delete_one({"id": item_id, "user_id": current_user["id"]})
    if not deleted:
        raise HTTPException(status_code=404, detail="Item not found.")
    return {"deleted": True, "id": item_id}
