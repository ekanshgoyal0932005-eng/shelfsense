from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_and_demo_seed():
    with TestClient(app) as c:
        res = c.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        inv = c.get("/api/items?item_type=pantry")
        assert inv.status_code == 200
        assert len(inv.json()["items"]) > 0

        meds = c.get("/api/items?item_type=medicine")
        assert meds.status_code == 200
        med_items = meds.json()["items"]
        # Ensure unknown medicine expiry is not invented
        vitd = [m for m in med_items if "Vitamin D3" in m["name"]][0]
        assert vitd["expiry_date"] is None
        assert vitd["expiry_source"] == "unknown"


def test_ocr_never_fakes_empty_scan():
    with TestClient(app) as c:
        res = c.post("/api/receipts/parse-text", json={"raw_text": "blurred random text without prices"})
        assert res.status_code == 200
        body = res.json()
        assert body["success"] is False
        assert len(body["items"]) == 0
        assert body["error"]


def test_sample_receipt_and_recipes_exclude_expired_and_medicines():
    with TestClient(app) as c:
        sample = c.get("/api/receipts/sample/trader_joes")
        assert sample.status_code == 200
        assert sample.json()["success"] is True
        assert sample.json()["is_sample"] is True
        assert len(sample.json()["items"]) >= 5

        recipes = c.get("/api/recipes")
        assert recipes.status_code == 200
        for rec in recipes.json()["recipes"]:
            for mi in rec["matched_items"]:
                assert mi["days_remaining"] is None or mi["days_remaining"] >= 0
