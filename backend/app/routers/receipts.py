from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.database import db
from app.deps import get_current_user
from app.models import ReceiptCommitRequest, ReceiptScanResponse, ReceiptTextParseRequest
from app.services.expiry import estimate_expiry_date
from app.services.ocr import SAMPLE_RECEIPTS, ocr_service, parse_receipt_text

router = APIRouter(prefix="/api/receipts", tags=["receipts"])

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp", "pdf"}


@router.get("")
def list_receipts(current_user: dict = Depends(get_current_user)) -> dict:
    rows = db.collection("receipts").find({"user_id": current_user["id"]})
    rows.sort(key=lambda r: r.get("created_at", ""), reverse=True)
    return {"receipts": rows}


@router.get("/samples")
def list_samples() -> dict:
    return {
        "samples": [
            {"id": k, "label": v["label"], "merchant": v["merchant"]}
            for k, v in SAMPLE_RECEIPTS.items()
        ]
    }


@router.get("/sample/{sample_id}", response_model=ReceiptScanResponse)
def load_sample_receipt(sample_id: str) -> ReceiptScanResponse:
    return ocr_service.get_sample(sample_id)


@router.post("/scan", response_model=ReceiptScanResponse)
async def scan_receipt_file(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
) -> ReceiptScanResponse:
    filename = file.filename or "receipt.png"
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file format. Please upload JPG, PNG, WEBP, or PDF.",
        )

    content = await file.read()
    if len(content) == 0:
        return ReceiptScanResponse(
            success=False,
            provider="validation",
            error="Uploaded file is empty.",
        )
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 10MB upload limit.")

    return await ocr_service.scan_file(content, filename, file.content_type or "")


@router.post("/parse-text", response_model=ReceiptScanResponse)
def parse_ocr_text(
    payload: ReceiptTextParseRequest,
    current_user: dict = Depends(get_current_user),
) -> ReceiptScanResponse:
    return parse_receipt_text(
        raw_text=payload.raw_text,
        provider=payload.provider or "tesseract-client",
        is_sample=False,
    )


@router.post("/commit")
def commit_receipt_items(
    payload: ReceiptCommitRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    if not payload.items:
        raise HTTPException(status_code=400, detail="No items selected to add to inventory.")

    receipt_id = f"rcpt-{uuid.uuid4().hex[:8]}"
    now_iso = datetime.now(timezone.utc).isoformat()
    purchase_date = payload.purchase_date[:10]

    created_items = []
    for item in payload.items:
        expiry_date = item.expiry_date
        expiry_source = item.expiry_source

        if item.item_type == "medicine":
            if not expiry_date:
                expiry_date = None
                expiry_source = "unknown"
            elif expiry_source not in ("manufacturer", "manual"):
                expiry_source = "manufacturer"
        else:
            if not expiry_date:
                est_date, _ = estimate_expiry_date(purchase_date, item.category, item.name)
                expiry_date = est_date
                expiry_source = "estimated"

        doc = {
            "id": f"{'med' if item.item_type == 'medicine' else 'itm'}-{uuid.uuid4().hex[:8]}",
            "user_id": current_user["id"],
            "name": item.name.strip(),
            "item_type": item.item_type,
            "category": item.category,
            "quantity": item.quantity,
            "unit": item.unit,
            "price": round(item.price, 2),
            "purchase_date": purchase_date,
            "expiry_date": expiry_date[:10] if expiry_date else None,
            "expiry_source": expiry_source,
            "dosage_info": item.dosage_info,
            "low_stock_threshold": item.low_stock_threshold,
            "notes": item.notes,
            "merchant": payload.merchant,
            "receipt_id": receipt_id,
            "storage_location": "Medicine Cabinet" if item.item_type == "medicine" else "Pantry / Fridge",
            "status": "active",
            "created_at": now_iso,
        }
        created_items.append(doc)

    db.collection("items").insert_many(created_items)

    computed_total = payload.total_amount or round(sum(i["price"] * i["quantity"] for i in created_items), 2)
    receipt_doc = {
        "id": receipt_id,
        "user_id": current_user["id"],
        "merchant": payload.merchant,
        "purchase_date": purchase_date,
        "total_amount": round(computed_total, 2),
        "item_count": len(created_items),
        "provider": payload.provider,
        "is_sample": payload.is_sample,
        "created_at": now_iso,
    }
    db.collection("receipts").insert_one(receipt_doc)

    db.collection("activities").insert_one(
        {
            "id": f"act-{uuid.uuid4().hex[:8]}",
            "user_id": current_user["id"],
            "kind": "receipt_scanned",
            "title": f"Receipt scanned from {payload.merchant}",
            "detail": f"{len(created_items)} item(s) added (₹{computed_total:.2f})",
            "created_at": now_iso,
        }
    )

    return {
        "receipt": receipt_doc,
        "added_count": len(created_items),
        "items": created_items,
    }
