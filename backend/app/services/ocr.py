import base64
import io
import json
import re
import uuid
from datetime import date, datetime
from typing import Optional
import httpx
from PIL import Image
from pypdf import PdfReader

from app.config import get_settings
from app.models import ExtractedReceiptItem, ReceiptScanResponse
from app.services.expiry import classify_product, estimate_expiry_date


SAMPLE_RECEIPTS: dict[str, dict] = {
    "trader_joes": {
        "label": "FreshBasket Grocery Receipt (Sample)",
        "merchant": "FreshBasket Supermart",
        "purchase_date": date.today().isoformat(),
        "raw_text": (
            "FRESHBASKET SUPERMART #142\n"
            f"DATE: {date.today().strftime('%d/%m/%Y')}\n"
            "ORGANIC BABY SPINACH         ₹85.00\n"
            "STRAWBERRIES 250G           ₹180.00\n"
            "WHOLE GRAIN SOURDOUGH       ₹160.00\n"
            "GREEK PLAIN YOGURT          ₹220.00\n"
            "PASTURE RAISED EGGS 12CT    ₹140.00\n"
            "OAT MILK BARISTA BLEND      ₹210.00\n"
            "CHICKEN BREAST FILLETS      ₹340.00\n"
            "SUBTOTAL                   ₹1335.00\n"
            "GST                           ₹0.00\n"
            "TOTAL                      ₹1335.00\n"
        ),
    },
    "pharmacy_care": {
        "label": "Neighborhood Pharmacy Receipt (Sample)",
        "merchant": "Cedar Care Pharmacy",
        "purchase_date": date.today().isoformat(),
        "raw_text": (
            "CEDAR CARE PHARMACY\n"
            f"DATE: {date.today().strftime('%d/%m/%Y')}\n"
            "IBUPROFEN 200MG 50CT         ₹65.00\n"
            "CETIRIZINE 10MG ALLERGY     ₹110.00\n"
            "VITAMIN D3 2000IU 60CT      ₹399.00\n"
            "SPARKLING ELECTROLYTE WATER  ₹60.00\n"
            "SUBTOTAL                    ₹634.00\n"
            "GST                          ₹31.70\n"
            "TOTAL                       ₹665.70\n"
        ),
    },
}


IGNORE_LINE_KEYWORDS = [
    "subtotal", "sub-total", "total", "tax", "vat", "gst", "hst", "cash", "change",
    "visa", "mastercard", "amex", "debit", "credit", "card", "auth", "approved",
    "thank you", "receipt", "store", "tel:", "phone", "www.", "http", "balance",
    "discount", "savings", "member", "loyalty", "qty", "price", "amount", "date",
    "time", "cashier", "register", "trans", "order",
]

DATE_PATTERNS = [
    r"\b(20\d{2}[-/]\d{1,2}[-/]\d{1,2})\b",
    r"\b(\d{1,2}[-/]\d{1,2}[-/](?:20)?\d{2})\b",
]


def _normalize_date(raw: str) -> Optional[str]:
    for fmt in ("%Y-%m-%d", "%Y/%m/%d", "%m/%d/%Y", "%m-%d-%Y", "%d/%m/%Y", "%m/%d/%y"):
        try:
            dt = datetime.strptime(raw.strip(), fmt).date()
            if 2020 <= dt.year <= 2035:
                return dt.isoformat()
        except ValueError:
            continue
    return None


def _clean_item_name(raw_name: str) -> str:
    cleaned = re.sub(r"\s{2,}", " ", raw_name).strip(" .:-#*")
    cleaned = re.sub(r"^\d+\s*[xX×]\s*", "", cleaned).strip()
    if cleaned.isupper():
        cleaned = cleaned.title()
    return cleaned


def _extract_qty_and_unit(raw_name: str) -> tuple[float, str]:
    m = re.match(r"^\s*(\d+(?:\.\d+)?)\s*[xX×]\s+", raw_name)
    if m:
        return float(m.group(1)), "unit"
    m_ct = re.search(r"\b(\d+)\s*(?:ct|pk|pack|pcs)\b", raw_name, re.I)
    if m_ct:
        return 1.0, f"pack ({m_ct.group(1)}ct)"
    m_oz = re.search(r"\b(\d+(?:\.\d+)?)\s*(oz|lb|kg|g|ml|l)\b", raw_name, re.I)
    if m_oz:
        return 1.0, f"{m_oz.group(1)}{m_oz.group(2).lower()}"
    return 1.0, "unit"


def _extract_dosage_info(name: str) -> Optional[str]:
    m = re.search(r"\b(\d+(?:\.\d+)?\s*(?:mg|mcg|iu|ml))\b", name, re.I)
    return m.group(1).upper() if m else None


def parse_receipt_text(
    raw_text: str,
    provider: str = "local",
    is_sample: bool = False,
) -> ReceiptScanResponse:
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
    if not lines:
        return ReceiptScanResponse(
            success=False,
            provider=provider,
            is_sample=is_sample,
            raw_text=raw_text,
            error="No readable text was detected in the receipt. Please upload a clearer image or PDF, or add items manually.",
        )

    merchant: Optional[str] = None
    merchant_detected = False
    for ln in lines[:5]:
        if any(ch.isalpha() for ch in ln) and not re.search(r"date|time|tel|receipt|invoice", ln, re.I):
            candidate = re.sub(r"#\d+.*$", "", ln).strip(" -*:")
            if len(candidate) >= 3:
                merchant = candidate.title() if candidate.isupper() else candidate
                merchant_detected = True
                break

    purchase_date: Optional[str] = None
    purchase_date_detected = False
    for ln in lines:
        for pat in DATE_PATTERNS:
            m = re.search(pat, ln)
            if m:
                norm = _normalize_date(m.group(1))
                if norm:
                    purchase_date = norm
                    purchase_date_detected = True
                    break
        if purchase_date_detected:
            break

    effective_date = purchase_date or date.today().isoformat()

    total_amount: Optional[float] = None
    total_detected = False
    items: list[ExtractedReceiptItem] = []

    price_line_re = re.compile(r"^(.+?)\s+(?:[₹\$£€]|Rs\.?|INR)?\s*(\d{1,5}(?:[.,]\d{2}))\s*[A-Z]?\s*$")

    for ln in lines:
        lower = ln.lower()
        if any(kw in lower for kw in IGNORE_LINE_KEYWORDS):
            if "total" in lower and "subtotal" not in lower:
                m_tot = re.search(r"(?:[₹\$£€]|Rs\.?|INR)?\s*(\d{1,6}[.,]\d{2})", ln)
                if m_tot:
                    try:
                        total_amount = float(m_tot.group(1).replace(",", "."))
                        total_detected = True
                    except ValueError:
                        pass
            continue

        m = price_line_re.match(ln)
        if not m:
            continue

        raw_name, raw_price = m.group(1), m.group(2)
        if not any(ch.isalpha() for ch in raw_name) or len(raw_name.strip()) < 2:
            continue

        try:
            price = float(raw_price.replace(",", "."))
        except ValueError:
            continue

        if price <= 0 or price > 50000:
            continue

        qty, unit = _extract_qty_and_unit(raw_name)
        name = _clean_item_name(raw_name)
        item_type, category, _, reason = classify_product(name)
        est_expiry, exp_reason = estimate_expiry_date(effective_date, category, name)

        if item_type == "medicine":
            expiry_source = "unknown"
            est_expiry = None
            exp_reason = reason
            dosage_info = _extract_dosage_info(name)
        else:
            expiry_source = "estimated"
            dosage_info = None

        items.append(
            ExtractedReceiptItem(
                temp_id=str(uuid.uuid4())[:8],
                name=name,
                quantity=qty,
                unit=unit,
                price=round(price, 2),
                item_type=item_type,  # type: ignore[arg-type]
                category=category,
                estimated_expiry_date=est_expiry,
                expiry_source=expiry_source,  # type: ignore[arg-type]
                expiry_reason=exp_reason,
                confidence=0.92 if is_sample else 0.81,
                name_detected=True,
                price_detected=True,
                dosage_info=dosage_info,
            )
        )

    if not items:
        return ReceiptScanResponse(
            success=False,
            provider=provider,
            is_sample=is_sample,
            merchant=merchant,
            merchant_detected=merchant_detected,
            purchase_date=purchase_date,
            purchase_date_detected=purchase_date_detected,
            total_amount=total_amount,
            total_detected=total_detected,
            raw_text=raw_text,
            items=[],
            error=(
                "OCR completed, but no valid receipt line items with prices were detected. "
                "Please try a sharper, well-lit receipt photo, test a sample receipt, or add items manually."
            ),
        )

    if total_amount is None:
        total_amount = round(sum(i.price * i.quantity for i in items), 2)
        total_detected = False

    warnings: list[str] = []
    if not purchase_date_detected:
        warnings.append("Purchase date was not found on the receipt; defaulted to today's date (Estimated).")
    if any(i.item_type == "medicine" for i in items):
        warnings.append("Medicine items require manual confirmation of the manufacturer's printed expiry date.")

    return ReceiptScanResponse(
        success=True,
        provider=provider,
        is_sample=is_sample,
        merchant=merchant or "Unknown Merchant",
        merchant_detected=merchant_detected,
        purchase_date=effective_date,
        purchase_date_detected=purchase_date_detected,
        total_amount=total_amount,
        total_detected=total_detected,
        raw_text=raw_text,
        items=items,
        warnings=warnings,
    )


class OcrService:
    """Modular OCR gateway supporting external APIs, PDF extraction, and client-side Tesseract."""

    async def scan_file(self, content: bytes, filename: str, content_type: str) -> ReceiptScanResponse:
        settings = get_settings()
        ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""

        if ext == "pdf" or content_type == "application/pdf":
            return self._scan_pdf(content)

        # Validate image file integrity with Pillow
        try:
            img = Image.open(io.BytesIO(content))
            img.verify()
        except Exception:
            return ReceiptScanResponse(
                success=False,
                provider="validation",
                error="The uploaded file is not a valid JPG, PNG, WEBP image or PDF document.",
            )

        # Check configured external OCR / Vision providers first
        if settings.ocr_space_api_key:
            return await self._scan_with_ocr_space(content, filename, settings.ocr_space_api_key)

        if settings.openai_api_key and settings.ocr_provider == "openai":
            return await self._scan_with_openai(content, content_type, settings.openai_api_key)

        return ReceiptScanResponse(
            success=False,
            provider="backend-local",
            error=(
                "No external backend OCR API key is configured. "
                "Use the built-in browser OCR engine (Tesseract.js) or configure OCR_SPACE_API_KEY / OPENAI_API_KEY."
            ),
        )

    def _scan_pdf(self, content: bytes) -> ReceiptScanResponse:
        try:
            reader = PdfReader(io.BytesIO(content))
            extracted = "\n".join((page.extract_text() or "") for page in reader.pages).strip()
            if not extracted:
                return ReceiptScanResponse(
                    success=False,
                    provider="pypdf",
                    error="This PDF does not contain selectable text (it may be a scanned image PDF). Please upload as PNG/JPG for OCR.",
                )
            return parse_receipt_text(extracted, provider="pypdf", is_sample=False)
        except Exception as exc:
            return ReceiptScanResponse(
                success=False,
                provider="pypdf",
                error=f"Unable to read PDF receipt: {exc}",
            )

    async def _scan_with_ocr_space(self, content: bytes, filename: str, api_key: str) -> ReceiptScanResponse:
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(
                    "https://api.ocr.space/parse/image",
                    data={"apikey": api_key, "isTable": "true", "OCREngine": "2"},
                    files={"file": (filename, content)},
                )
                payload = resp.json()
            if payload.get("IsErroredOnProcessing"):
                return ReceiptScanResponse(
                    success=False,
                    provider="ocr.space",
                    error=str(payload.get("ErrorMessage") or "OCR.space failed to process the image."),
                )
            parsed_results = payload.get("ParsedResults") or []
            raw_text = "\n".join(r.get("ParsedText", "") for r in parsed_results).strip()
            return parse_receipt_text(raw_text, provider="ocr.space", is_sample=False)
        except Exception as exc:
            return ReceiptScanResponse(
                success=False,
                provider="ocr.space",
                error=f"External OCR request failed: {exc}",
            )

    async def _scan_with_openai(self, content: bytes, content_type: str, api_key: str) -> ReceiptScanResponse:
        b64 = base64.b64encode(content).decode("utf-8")
        mime = content_type or "image/jpeg"
        prompt = (
            "Extract the merchant, purchase_date (YYYY-MM-DD), total_amount, and line items "
            "from this receipt as JSON: {merchant, purchase_date, total_amount, items: [{name, quantity, price}]}. "
            "If unreadable, return {error: 'unreadable'}."
        )
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={
                        "model": "gpt-4o-mini",
                        "response_format": {"type": "json_object"},
                        "messages": [
                            {
                                "role": "user",
                                "content": [
                                    {"type": "text", "text": prompt},
                                    {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
                                ],
                            }
                        ],
                    },
                )
                data = resp.json()
            raw = data["choices"][0]["message"]["content"]
            parsed = json.loads(raw)
            if parsed.get("error"):
                return ReceiptScanResponse(
                    success=False,
                    provider="openai-vision",
                    error="Vision OCR could not read items from this receipt image.",
                )
            lines = [
                f"{parsed.get('merchant') or 'Store'}",
                f"DATE: {parsed.get('purchase_date') or date.today().isoformat()}",
            ]
            for it in parsed.get("items", []):
                lines.append(f"{it.get('name', 'Item')} {float(it.get('price', 0)):.2f}")
            if parsed.get("total_amount"):
                lines.append(f"TOTAL {float(parsed['total_amount']):.2f}")
            return parse_receipt_text("\n".join(lines), provider="openai-vision", is_sample=False)
        except Exception as exc:
            return ReceiptScanResponse(
                success=False,
                provider="openai-vision",
                error=f"OpenAI Vision OCR failed: {exc}",
            )

    def get_sample(self, sample_id: str) -> ReceiptScanResponse:
        sample = SAMPLE_RECEIPTS.get(sample_id)
        if not sample:
            return ReceiptScanResponse(
                success=False,
                provider="sample",
                error=f"Unknown sample receipt '{sample_id}'.",
            )
        return parse_receipt_text(sample["raw_text"], provider="sample-demo", is_sample=True)


ocr_service = OcrService()
