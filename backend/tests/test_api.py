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


def test_shopping_list_and_household_endpoints():
    with TestClient(app) as c:
        # Shopping list add, check, restock
        add = c.post("/api/shopping", json={"name": "Organic Milk", "category": "Dairy", "estimated_price": 95})
        assert add.status_code == 200
        item_id = add.json()["item"]["id"]

        chk = c.patch(f"/api/shopping/{item_id}", json={"checked": True})
        assert chk.status_code == 200
        assert chk.json()["item"]["checked"] is True

        restock = c.post("/api/shopping/restock-checked")
        assert restock.status_code == 200
        assert restock.json()["restocked_count"] >= 1

        # Household invite endpoints
        hh = c.get("/api/settings/household")
        assert hh.status_code == 200
        assert hh.json()["household"]["invite_code"].startswith("SHLF-")

        # Barcode validation
        bad_bc = c.get("/api/items/barcode/123")
        assert bad_bc.status_code == 400
