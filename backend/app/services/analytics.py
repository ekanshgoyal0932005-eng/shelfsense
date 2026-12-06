from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Any
from app.services.expiry import compute_freshness


def _month_key(iso_str: Optional[str] if False else str) -> str:
    try:
        dt = datetime.fromisoformat(iso_str[:10]).date()
        return dt.strftime("%Y-%m")
    except Exception:
        return date.today().strftime("%Y-%m")


def _month_label(ym: str) -> str:
    try:
        dt = datetime.strptime(ym + "-01", "%Y-%m-%d").date()
        return dt.strftime("%b")
    except Exception:
        return ym


def compute_dashboard_and_analytics(
    items: list[dict[str, Any]],
    receipts: list[dict[str, Any]],
    activities: list[dict[str, Any]],
    period: str = "monthly",
) -> dict[str, Any]:
    today = date.today()
    active_items = [i for i in items if i.get("status") == "active"]
    consumed_items = [i for i in items if i.get("status") == "consumed"]
    wasted_items = [i for i in items if i.get("status") in ("wasted", "disposed")]

    # Expiry breakdown across active items
    expired_list = []
    today_list = []
    three_days_list = []
    fresh_list = []
    unknown_list = []

    enriched_active = []
    for item in active_items:
        f = compute_freshness(item.get("expiry_date"), today)
        enriched = {**item, **f}
        enriched_active.append(enriched)
        days = f["days_remaining"]
        if days is None:
            unknown_list.append(enriched)
        elif days < 0:
            expired_list.append(enriched)
        elif days == 0:
            today_list.append(enriched)
        elif days <= 3:
            three_days_list.append(enriched)
        else:
            fresh_list.append(enriched)

    # Financial metrics derived strictly from actual records
    money_saved = round(sum(float(i.get("price") or 0.0) for i in consumed_items), 2)
    money_lost = round(sum(float(i.get("price") or 0.0) for i in wasted_items), 2)
    # Also include currently expired active items as at-risk / expired value
    expired_active_value = round(sum(float(i.get("price") or 0.0) for i in expired_list), 2)

    current_month = today.strftime("%Y-%m")
    monthly_spending_receipts = sum(
        float(r.get("total_amount") or 0.0)
        for r in receipts
        if _month_key(r.get("purchase_date") or "") == current_month
    )
    # Also count direct manual purchases this month not tied to a receipt
    manual_month_spend = sum(
        float(i.get("price") or 0.0)
        for i in items
        if not i.get("receipt_id") and _month_key(i.get("purchase_date") or "") == current_month
    )
    monthly_spending = round(monthly_spending_receipts + manual_month_spend, 2)

    total_resolved = len(consumed_items) + len(wasted_items)
    waste_percentage = round((len(wasted_items) / total_resolved) * 100, 1) if total_resolved > 0 else 0.0

    # Priority items (expired, today, or within 4 days, plus medicines needing confirmation)
    priority_items = [
        i for i in enriched_active
        if (i["days_remaining"] is not None and i["days_remaining"] <= 4)
        or (i["item_type"] == "medicine" and i["freshness"] == "unknown")
    ]
    priority_items.sort(
        key=lambda x: (
            -1 if x["days_remaining"] is None else x["days_remaining"]
        )
    )

    # Category-wise savings & waste breakdown
    cat_stats: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"category": "", "saved": 0.0, "wasted": 0.0, "active": 0, "consumed_count": 0, "wasted_count": 0}
    )
    for item in items:
        cat = item.get("category") or "Other"
        entry = cat_stats[cat]
        entry["category"] = cat
        price = float(item.get("price") or 0.0)
        if item.get("status") == "consumed":
            entry["saved"] = round(entry["saved"] + price, 2)
            entry["consumed_count"] += 1
        elif item.get("status") in ("wasted", "disposed"):
            entry["wasted"] = round(entry["wasted"] + price, 2)
            entry["wasted_count"] += 1
        elif item.get("status") == "active":
            entry["active"] += 1

    category_breakdown = sorted(
        cat_stats.values(),
        key=lambda c: (c["saved"] + c["wasted"] + c["active"]),
        reverse=True,
    )

    # Time-series trend (monthly last 6 months or weekly last 6 weeks)
    trend_series: list[dict[str, Any]] = []
    if period == "weekly":
        for w in range(5, -1, -1):
            week_end = today - timedelta(days=w * 7)
            week_start = week_end - timedelta(days=6)
            label = week_start.strftime("%b %d")
            w_saved = 0.0
            w_wasted = 0.0
            w_spent = 0.0
            for item in consumed_items:
                d_str = (item.get("resolved_at") or item.get("purchase_date") or "")[:10]
                if week_start.isoformat() <= d_str <= week_end.isoformat():
                    w_saved += float(item.get("price") or 0.0)
            for item in wasted_items:
                d_str = (item.get("resolved_at") or item.get("purchase_date") or "")[:10]
                if week_start.isoformat() <= d_str <= week_end.isoformat():
                    w_wasted += float(item.get("price") or 0.0)
            for item in items:
                d_str = (item.get("purchase_date") or "")[:10]
                if week_start.isoformat() <= d_str <= week_end.isoformat():
                    w_spent += float(item.get("price") or 0.0)
            trend_series.append(
                {
                    "label": label,
                    "saved": round(w_saved, 2),
                    "wasted": round(w_wasted, 2),
                    "spent": round(w_spent, 2),
                }
            )
    else:
        # Monthly for the last 6 months
        months: list[str] = []
        y, m = today.year, today.month
        for _ in range(6):
            months.append(f"{y:04d}-{m:02d}")
            m -= 1
            if m == 0:
                m = 12
                y -= 1
        months.reverse()

        for ym in months:
            m_saved = sum(
                float(i.get("price") or 0.0)
                for i in consumed_items
                if _month_key(i.get("resolved_at") or i.get("purchase_date") or "") == ym
            )
            m_wasted = sum(
                float(i.get("price") or 0.0)
                for i in wasted_items
                if _month_key(i.get("resolved_at") or i.get("purchase_date") or "") == ym
            )
            m_spent = sum(
                float(i.get("price") or 0.0)
                for i in items
                if _month_key(i.get("purchase_date") or "") == ym
            )
            trend_series.append(
                {
                    "label": _month_label(ym),
                    "saved": round(m_saved, 2),
                    "wasted": round(m_wasted, 2),
                    "spent": round(m_spent, 2),
                }
            )

    # Smart suggestions grounded in real active items
    suggestions: list[dict[str, Any]] = []
    expiring_groceries = [
        i for i in priority_items
        if i["item_type"] == "pantry" and i["days_remaining"] is not None and 0 <= i["days_remaining"] <= 3
    ]
    if expiring_groceries:
        names = ", ".join(i["name"] for i in expiring_groceries[:2])
        suggestions.append(
            {
                "id": "sug-recipe",
                "title": f"Cook with {names} soon",
                "description": f"{len(expiring_groceries)} pantry item(s) expire within 3 days. Generate a quick rescue meal to save up to ₹{sum(float(i.get('price') or 0) for i in expiring_groceries):.2f}.",
                "action_label": "Open Smart Recipes",
                "route": "/recipes",
                "tone": "sage",
            }
        )

    meds_unconfirmed = [
        i for i in active_items
        if i["item_type"] == "medicine" and not i.get("expiry_date")
    ]
    if meds_unconfirmed:
        suggestions.append(
            {
                "id": "sug-med-confirm",
                "title": f"Confirm expiry on {meds_unconfirmed[0]['name']}",
                "description": f"{len(meds_unconfirmed)} medicine(s) do not have a confirmed manufacturer expiry date yet.",
                "action_label": "Review Medicines",
                "route": "/medicines",
                "tone": "lavender",
            }
        )

    if expired_list:
        suggestions.append(
            {
                "id": "sug-expired-clean",
                "title": f"Clear {len(expired_list)} expired item(s)",
                "description": "Review expired products in your pantry or medicine cabinet to keep freshness alerts accurate.",
                "action_label": "Inspect Pantry",
                "route": "/pantry",
                "tone": "peach",
            }
        )

    if not suggestions:
        suggestions.append(
            {
                "id": "sug-scan",
                "title": "Scan your next grocery run",
                "description": "Upload a grocery or pharmacy receipt to auto-classify products and estimate shelf life.",
                "action_label": "Scan Receipt",
                "route": "/scanner",
                "tone": "sage",
            }
        )

    savings_history = sorted(
        [
            {
                "id": i["id"],
                "name": i["name"],
                "category": i["category"],
                "status": i["status"],
                "amount": round(float(i.get("price") or 0.0), 2),
                "date": (i.get("resolved_at") or i.get("purchase_date") or "")[:10],
            }
            for i in (consumed_items + wasted_items)
        ],
        key=lambda x: x["date"],
        reverse=True,
    )[:20]

    return {
        "summary": {
            "total_items": len(active_items),
            "expiring_soon": len(today_list) + len(three_days_list),
            "items_saved": len(consumed_items),
            "money_saved": money_saved,
            "money_lost": money_lost,
            "expired_active_value": expired_active_value,
            "monthly_spending": monthly_spending,
            "waste_percentage": waste_percentage,
            "items_wasted": len(wasted_items),
        },
        "expiry_overview": {
            "expired": len(expired_list),
            "expiring_today": len(today_list),
            "within_3_days": len(three_days_list),
            "fresh": len(fresh_list),
            "unknown": len(unknown_list),
        },
        "priority_items": priority_items[:8],
        "recent_activity": sorted(activities, key=lambda a: a.get("created_at", ""), reverse=True)[:10],
        "suggestions": suggestions,
        "trend_series": trend_series,
        "category_breakdown": category_breakdown,
        "savings_history": savings_history,
    }
