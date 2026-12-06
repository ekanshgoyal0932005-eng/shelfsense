from datetime import date, datetime, timedelta
from typing import Optional, Tuple


# Rule-based shelf-life estimates in days for grocery items (never used for medicines!)
CATEGORY_SHELF_LIFE_DAYS: dict[str, int] = {
    "Fruits & Vegetables": 6,
    "Dairy": 10,
    "Meat & Frozen": 30,
    "Bakery": 5,
    "Snacks": 60,
    "Beverages": 45,
    "Household": 365,
    "Other": 21,
}

# Granular product-specific overrides for smarter AI/rule-based expiry estimation
PRODUCT_SHELF_LIFE_RULES: list[Tuple[list[str], str, int, str]] = [
    (["spinach", "lettuce", "arugula", "greens", "kale", "herb", "cilantro", "basil"], "Fruits & Vegetables", 5, "Leafy greens typically stay fresh 4–6 days refrigerated"),
    (["berry", "berries", "strawberry", "blueberry", "raspberry", "avocado", "banana"], "Fruits & Vegetables", 4, "Soft fruit ripens quickly (3–5 days)"),
    (["apple", "orange", "lemon", "carrot", "potato", "onion", "garlic"], "Fruits & Vegetables", 14, "Hardy produce keeps 10–21 days"),
    (["tomato", "cucumber", "pepper", "broccoli", "mushroom"], "Fruits & Vegetables", 7, "Fresh vegetables keep ~7 days refrigerated"),
    (["milk", "oat milk", "almond milk", "cream", "half & half"], "Dairy", 9, "Fresh milk & dairy creamers stay best ~7–10 days"),
    (["yogurt", "kefir", "cottage cheese"], "Dairy", 14, "Cultured dairy typically keeps 12–16 days"),
    (["cheese", "cheddar", "mozzarella", "parmesan", "butter"], "Dairy", 28, "Cheeses and butter keep 3–5 weeks refrigerated"),
    (["egg", "eggs"], "Dairy", 21, "Fresh eggs stay good ~3 weeks refrigerated"),
    (["chicken", "beef", "pork", "salmon", "fish", "shrimp", "turkey"], "Meat & Frozen", 3, "Fresh meat/seafood should be used within 2–4 days or frozen"),
    (["frozen", "ice cream", "edamame", "peas"], "Meat & Frozen", 90, "Frozen foods keep ~3 months at 0°F"),
    (["bread", "sourdough", "bagel", "croissant", "muffin", "tortilla", "pita"], "Bakery", 5, "Fresh bakery items stay soft 4–6 days"),
    (["juice", "kombucha", "smoothie"], "Beverages", 10, "Fresh refrigerated beverages keep ~7–12 days"),
    (["coffee", "tea", "sparkling", "soda", "water", "oat latte"], "Beverages", 90, "Shelf-stable beverages keep 3+ months"),
    (["chips", "cracker", "granola", "nuts", "almond", "chocolate", "cookie", "popcorn"], "Snacks", 60, "Dry snacks stay crisp ~2 months"),
    (["paper", "soap", "detergent", "sponge", "tissue", "cleaner", "foil"], "Household", 365, "Household supplies have long shelf stability"),
]

MEDICINE_KEYWORDS = [
    "ibuprofen", "acetaminophen", "paracetamol", "tylenol", "advil", "aspirin",
    "cetirizine", "zyrtec", "loratadine", "claritin", "benadryl", "allergy",
    "vitamin", "supplement", "probiotic", "melatonin", "cough", "syrup",
    "lozenge", "bandage", "antiseptic", "ointment", "tablet", "capsule",
    "mg", "rx", "pharmacy", "antacid", "tums", "thermometer", "drops", "inhaler",
]


def classify_product(name: str) -> Tuple[str, str, int, str]:
    """Return (item_type, category, estimated_days, reason) from product name."""
    lower = name.lower()

    for kw in MEDICINE_KEYWORDS:
        if kw in lower:
            med_cat = "Other"
            if any(k in lower for k in ["ibuprofen", "acetaminophen", "paracetamol", "tylenol", "advil", "aspirin"]):
                med_cat = "Pain & Fever"
            elif any(k in lower for k in ["cetirizine", "zyrtec", "loratadine", "claritin", "benadryl", "allergy"]):
                med_cat = "Allergy"
            elif any(k in lower for k in ["vitamin", "supplement", "probiotic", "melatonin"]):
                med_cat = "Vitamins & Supplements"
            elif any(k in lower for k in ["cough", "syrup", "lozenge", "cold", "flu"]):
                med_cat = "Cold & Flu"
            elif any(k in lower for k in ["bandage", "antiseptic", "ointment"]):
                med_cat = "First Aid"
            elif any(k in lower for k in ["antacid", "tums", "digest"]):
                med_cat = "Digestive"
            return (
                "medicine",
                med_cat,
                0,
                "Medicine expiry dates are never estimated — please confirm the manufacturer's printed date.",
            )

    for keywords, category, days, reason in PRODUCT_SHELF_LIFE_RULES:
        if any(kw in lower for kw in keywords):
            return ("pantry", category, days, reason)

    return (
        "pantry",
        "Other",
        CATEGORY_SHELF_LIFE_DAYS["Other"],
        "Estimated using default pantry shelf-life rule (21 days)",
    )


def estimate_expiry_date(purchase_date_str: str, category: str, name: str = "") -> Tuple[Optional[str], str]:
    """Estimate grocery expiry date. Returns (iso_date, reason)."""
    item_type, detected_cat, days, reason = classify_product(name)
    if item_type == "medicine":
        return (None, reason)

    try:
        p_date = date.fromisoformat(purchase_date_str[:10])
    except ValueError:
        p_date = date.today()

    effective_days = days if name else CATEGORY_SHELF_LIFE_DAYS.get(category, 21)
    if category in CATEGORY_SHELF_LIFE_DAYS and detected_cat == "Other" and category != "Other":
        effective_days = CATEGORY_SHELF_LIFE_DAYS[category]
        reason = f"Estimated from {category} category baseline ({effective_days} days)"

    return ((p_date + timedelta(days=effective_days)).isoformat(), reason)


def compute_freshness(expiry_date_str: Optional[str], today: Optional[date] = None) -> dict:
    """Compute days remaining and freshness tier for an item."""
    ref = today or date.today()
    if not expiry_date_str:
        return {
            "days_remaining": None,
            "freshness": "unknown",
            "needs_confirmation": True,
        }

    try:
        exp = datetime.fromisoformat(expiry_date_str[:10]).date()
    except ValueError:
        return {
            "days_remaining": None,
            "freshness": "unknown",
            "needs_confirmation": True,
        }

    delta = (exp - ref).days
    if delta < 0:
        freshness = "expired"
    elif delta <= 1:
        freshness = "urgent"
    elif delta <= 3:
        freshness = "expiring_soon"
    else:
        freshness = "fresh"

    return {
        "days_remaining": delta,
        "freshness": freshness,
        "needs_confirmation": False,
    }
