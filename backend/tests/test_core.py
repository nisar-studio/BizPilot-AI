import os
import sys
import types
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend/ is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.models import InventoryMovement, Product  # noqa: E402


@pytest.fixture()
def test_db(tmp_path):
    db_file = tmp_path / "test_bizpilot.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    yield TestingSessionLocal, engine
    app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture()
def client(test_db, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "")
    SessionCls, _ = test_db
    db = SessionCls()
    # Seed baseline products for testing
    db.add_all(
        [
            Product(
                sku="KVR-SHRT-BLU-M",
                name="Kaveri Classic Cotton Shirt",
                category="Shirts",
                colour="Blue",
                size="M",
                unit_price=1200.0,
                stock_on_hand=12,
                reserved_quantity=0,
                supplier_lead_days=4,
                active=True,
            ),
            Product(
                sku="KVR-SHRT-NVY-M",
                name="Kaveri Linen Formal Shirt",
                category="Shirts",
                colour="Navy Blue",
                size="M",
                unit_price=1350.0,
                stock_on_hand=30,
                reserved_quantity=0,
                supplier_lead_days=3,
                active=True,
            ),
            Product(
                sku="KVR-KRTA-RED-L",
                name="Festive Silk Blend Kurta",
                category="Kurtas",
                colour="Red",
                size="L",
                unit_price=1800.0,
                stock_on_hand=25,
                reserved_quantity=0,
                supplier_lead_days=5,
                active=True,
            ),
            Product(
                sku="KVR-SARE-GLD-FS",
                name="Mysore Silk Festive Saree",
                category="Sarees",
                colour="Gold",
                size="Free Size",
                unit_price=4500.0,
                stock_on_hand=6,
                reserved_quantity=0,
                supplier_lead_days=6,
                active=True,
            ),
        ]
    )
    db.commit()
    db.close()

    with TestClient(app) as c:
        yield c


def test_health_and_products_crud(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["ai_mode"] == "MOCK_DEMO"
    assert body["ai_model"] == "openai/gpt-oss-120b"
    assert body["business_name"] == "Kaveri Vastra Retail"

    # List products
    prod_res = client.get("/api/products")
    assert prod_res.status_code == 200
    assert len(prod_res.json()) == 4

    # Create product
    create_res = client.post(
        "/api/products",
        json={
            "sku": "KVR-SHRT-WHT-L",
            "name": "Pure Cotton White Shirt",
            "category": "Shirts",
            "colour": "White",
            "size": "L",
            "unit_price": 1100,
            "stock_on_hand": 18,
            "reserved_quantity": 2,
            "supplier_lead_days": 3,
            "active": True,
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["available_quantity"] == 16

    # Duplicate SKU blocked
    dup_res = client.post(
        "/api/products",
        json={
            "sku": "KVR-SHRT-WHT-L",
            "name": "Dup",
            "category": "Shirts",
            "colour": "White",
            "size": "L",
            "unit_price": 1000,
        },
    )
    assert dup_res.status_code == 409

    # Update product
    upd_res = client.put(f"/api/products/{created['id']}", json={"stock_on_hand": 22})
    assert upd_res.status_code == 200
    assert upd_res.json()["available_quantity"] == 20


def test_agent_intake_multilingual_shortfall_duplicate_and_clarification(client):
    # 1. Missing quantity -> clarifying question, no draft created
    clarify_res = client.post(
        "/api/agent/intake",
        json={"customer_name": "Karthik", "message": "Do you have silk sarees?"},
    )
    assert clarify_res.status_code == 200
    clarify_data = clarify_res.json()
    assert clarify_data["clarifying_question"]
    assert clarify_data["quotation_preview"] is None
    assert clarify_data["approval_request"] is None

    # 2. English bulk order with shortfall (12 available vs 20 requested)
    intake_res = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Ananya Sharma",
            "customer_phone": "+91 98450 11223",
            "message": "I need 20 blue shirts, size M, by Friday.",
        },
    )
    assert intake_res.status_code == 200
    data = intake_res.json()
    assert data["ai_mode"] == "MOCK_DEMO"
    assert data["ai_warning"]
    assert data["extracted_order"]["quantity"] == 20
    assert data["extracted_order"]["colour"] == "Blue"
    assert data["extracted_order"]["size"] == "M"
    assert data["stock_findings"]["shortfall"] == 8
    assert data["proposed_solutions"]["partial_fulfilment"]["immediate_dispatch_quantity"] == 12
    assert data["proposed_solutions"]["supplier_replenishment_draft"]["shortfall_quantity"] == 8
    assert data["delivery_estimate"]["is_guaranteed"] is False
    # Bulk discount (20 >= 15): subtotal 24000, 5% disc = 1200, taxable = 22800, 5% GST = 1140, total = 23940
    assert data["quotation_preview"]["subtotal"] == 24000.0
    assert data["quotation_preview"]["discount"] == 1200.0
    assert data["quotation_preview"]["tax"] == 1140.0
    assert data["quotation_preview"]["total"] == 23940.0
    assert data["duplicate_warning"]["is_duplicate"] is False
    assert data["approval_request"]["status"] == "PENDING"

    # Stock must NOT be touched yet
    products = {p["sku"]: p for p in client.get("/api/products").json()}
    assert products["KVR-SHRT-BLU-M"]["stock_on_hand"] == 12
    assert products["KVR-SHRT-BLU-M"]["reserved_quantity"] == 0

    # 3. Duplicate within 72h
    dup_res = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Ananya Sharma",
            "customer_phone": "+91 98450 11223",
            "message": "I need 20 blue shirts, size M, by Friday.",
        },
    )
    assert dup_res.status_code == 200
    assert dup_res.json()["duplicate_warning"]["is_duplicate"] is True

    # 4. Kannada intake
    kn_res = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Raghavendra",
            "message": "ನನಗೆ 10 ನೀಲಿ ಶರ್ಟ್ M ಸೈಜ್ ಬೇಕು",
        },
    )
    assert kn_res.status_code == 200
    kn_data = kn_res.json()
    assert kn_data["extracted_order"]["language"] == "kn"
    assert kn_data["extracted_order"]["quantity"] == 10
    assert kn_data["extracted_order"]["colour"] == "Blue"

    # 5. Hindi intake
    hi_res = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Priya",
            "message": "मुझे 15 लाल कुर्ता L साइज चाहिए",
        },
    )
    assert hi_res.status_code == 200
    hi_data = hi_res.json()
    assert hi_data["extracted_order"]["language"] == "hi"
    assert hi_data["extracted_order"]["quantity"] == 15
    assert hi_data["extracted_order"]["colour"] == "Red"


def test_full_order_lifecycle_approve_send_confirm_dispatch_and_reject(client, test_db):
    # Create intake for 10 blue shirts (in stock: 12 available)
    intake = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Meera Krishnan",
            "customer_phone": "+91 99000 12345",
            "message": "Need 10 blue shirts size M",
        },
    ).json()
    approval_id = intake["approval_request"]["id"]
    quotation_id = intake["quotation_preview"]["quotation_id"]
    order_id = intake["quotation_preview"]["order_id"]

    # Cannot send quotation before approval
    pre_send = client.post(f"/api/quotations/{quotation_id}/send-demo")
    assert pre_send.status_code == 400

    # Approve with owner edit: change qty from 10 to 8 and add notes
    approve_res = client.post(
        f"/api/approvals/{approval_id}/approve",
        json={"edited_quantity": 8, "notes": "Verified stock for weekend pickup"},
    )
    assert approve_res.status_code == 200
    approved = approve_res.json()
    # 8 * 1200 = 9600, no bulk disc, 5% GST = 480, total = 10080
    assert approved["quotation"]["subtotal"] == 9600.0
    assert approved["quotation"]["total"] == 10080.0
    assert approved["quotation"]["status"] == "APPROVED"
    assert approved["order"]["status"] == "APPROVED"

    # Double approve blocked with 409
    double_approve = client.post(f"/api/approvals/{approval_id}/approve", json={})
    assert double_approve.status_code == 409

    # Send demo succeeds now
    send_res = client.post(f"/api/quotations/{quotation_id}/send-demo")
    assert send_res.status_code == 200
    assert send_res.json()["quotation"]["status"] == "SENT"

    # Mock pdf_service in memory to verify PDF endpoint contract without creating forbidden file
    captured = {}
    mock_pdf_mod = types.ModuleType("app.services.pdf_service")

    def fake_pdf(data_dict):
        captured.update(data_dict)
        return b"%PDF-1.4\n%MockPDF\n"

    mock_pdf_mod.generate_quotation_pdf = fake_pdf
    sys.modules["app.services.pdf_service"] = mock_pdf_mod
    try:
        pdf_res = client.get(f"/api/quotations/{quotation_id}/pdf")
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.content.startswith(b"%PDF")
        for expected_key in (
            "business_name",
            "business_address",
            "business_gstin",
            "quotation_number",
            "order_number",
            "status",
            "created_date",
            "valid_until",
            "estimated_delivery_date",
            "customer_name",
            "customer_phone",
            "items",
            "subtotal",
            "discount",
            "tax",
            "total",
        ):
            assert expected_key in captured
    finally:
        sys.modules.pop("app.services.pdf_service", None)

    # Customer confirm -> reserves 8 units
    confirm_res = client.post(f"/api/orders/{order_id}/customer-confirm")
    assert confirm_res.status_code == 200
    assert confirm_res.json()["status"] == "CONFIRMED"

    prods = {p["sku"]: p for p in client.get("/api/products").json()}
    assert prods["KVR-SHRT-BLU-M"]["stock_on_hand"] == 12
    assert prods["KVR-SHRT-BLU-M"]["reserved_quantity"] == 8
    assert prods["KVR-SHRT-BLU-M"]["available_quantity"] == 4

    # Dispatch -> deducts stock_on_hand to 4, releases reserved_quantity to 0
    dispatch_res = client.post(f"/api/orders/{order_id}/dispatch")
    assert dispatch_res.status_code == 200
    assert dispatch_res.json()["status"] == "DISPATCHED"

    prods = {p["sku"]: p for p in client.get("/api/products").json()}
    assert prods["KVR-SHRT-BLU-M"]["stock_on_hand"] == 4
    assert prods["KVR-SHRT-BLU-M"]["reserved_quantity"] == 0
    assert prods["KVR-SHRT-BLU-M"]["available_quantity"] == 4

    # Dashboard summary reflects live DB metrics
    dash = client.get("/api/dashboard/summary").json()
    assert dash["total_orders"] == 1
    assert dash["todays_sales"] == 10080.0
    assert dash["pending_approvals"] == 0
    assert dash["low_stock_count"] >= 2  # Mysore Silk (6) + Kaveri Blue Shirt (4)

    # Reject flow leaves stock untouched and blocks double reject
    intake2 = client.post(
        "/api/agent/intake",
        json={"customer_name": "Vikram", "message": "Need 5 red kurtas size L"},
    ).json()
    rej_id = intake2["approval_request"]["id"]
    rej_res = client.post(f"/api/approvals/{rej_id}/reject", json={"notes": "Price mismatch"})
    assert rej_res.status_code == 200
    assert rej_res.json()["approval"]["status"] == "REJECTED"
    assert client.post(f"/api/approvals/{rej_id}/reject", json={}).status_code == 409

    prods = {p["sku"]: p for p in client.get("/api/products").json()}
    assert prods["KVR-KRTA-RED-L"]["stock_on_hand"] == 25
    assert prods["KVR-KRTA-RED-L"]["reserved_quantity"] == 0

    # Verify inventory movements were recorded
    SessionCls, _ = test_db
    db = SessionCls()
    movements = db.query(InventoryMovement).all()
    db.close()
    types_seen = {m.movement_type for m in movements}
    assert "RESERVE" in types_seen
    assert "DISPATCH" in types_seen


def test_seed_idempotency(test_db):
    SessionCls, _ = test_db
    from app.data.seed_data import SEED_CUSTOMERS, SEED_PRODUCTS, SEED_RECENT_ORDERS
    import seed as seed_module

    db = SessionCls()
    try:
        first = seed_module.seed_database(db)
        assert first["products_created"] == len(SEED_PRODUCTS)
        assert first["customers_created"] == len(SEED_CUSTOMERS)
        assert first["orders_created"] == len(SEED_RECENT_ORDERS)

        second = seed_module.seed_database(db)
        assert second["products_created"] == 0
        assert second["customers_created"] == 0
        assert second["orders_created"] == 0
    finally:
        db.close()


def test_groq_structured_output_and_fallback(monkeypatch):
    import json
    import httpx
    from app.services.ai_service import (
        GROQ_CHAT_COMPLETIONS_URL,
        extract_order_intent_with_groq,
    )

    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")
    monkeypatch.setenv("GROQ_MODEL", "openai/gpt-oss-120b")

    captured = {}

    class FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "choices": [
                    {
                        "message": {
                            "content": json.dumps(
                                {
                                    "customer_name": "Ananya Sharma",
                                    "product_name": "Cotton Shirt",
                                    "product_category": "Shirts",
                                    "colour": "Blue",
                                    "size": "M",
                                    "quantity": 10,
                                    "requested_delivery_date": None,
                                    "language": "en",
                                    "special_instructions": None,
                                    "missing_fields": [],
                                    "clarifying_question": None,
                                }
                            )
                        }
                    }
                ]
            }

    def fake_post(url, headers=None, json=None, timeout=None):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        return FakeResp()

    monkeypatch.setattr(httpx, "post", fake_post)
    intent, mode, warning = extract_order_intent_with_groq("I need 10 blue cotton shirts M")
    assert mode == "GROQ_LIVE"
    assert warning is None
    assert intent.quantity == 10
    assert intent.colour == "Blue"
    assert captured["url"] == GROQ_CHAT_COMPLETIONS_URL
    assert captured["json"]["model"] == "openai/gpt-oss-120b"
    assert captured["json"]["temperature"] == 0.1
    rf = captured["json"]["response_format"]
    assert rf["type"] == "json_schema"
    assert rf["json_schema"]["strict"] is True
    assert rf["json_schema"]["schema"]["additionalProperties"] is False
    assert len(rf["json_schema"]["schema"]["required"]) == 11

    # On Groq HTTP failure, cleanly falls back to MOCK_DEMO with warning
    def failing_post(*args, **kwargs):
        raise httpx.ConnectError("Groq unreachable")

    monkeypatch.setattr(httpx, "post", failing_post)
    fb_intent, fb_mode, fb_warning = extract_order_intent_with_groq("Need 5 blue shirts size M")
    assert fb_mode == "MOCK_DEMO"
    assert fb_warning and "MOCK_DEMO" in fb_warning
    assert fb_intent.quantity == 5


def test_ui_api_serialization_contracts(client):
    # 1. /api/products includes stock_status matching Inventory.jsx thresholds
    client.post(
        "/api/products",
        json={
            "sku": "KVR-ZERO-S",
            "name": "Out of Stock Test Kurta",
            "category": "Kurtas",
            "colour": "Green",
            "size": "S",
            "unit_price": 999.0,
            "stock_on_hand": 0,
            "reserved_quantity": 0,
            "supplier_lead_days": 3,
            "active": True,
        },
    )
    prods = {p["sku"]: p for p in client.get("/api/products").json()}
    assert prods["KVR-SHRT-BLU-M"]["stock_status"] == "IN_STOCK"   # 12 avail
    assert prods["KVR-SARE-GLD-FS"]["stock_status"] == "LOW_STOCK" # 6 avail
    assert prods["KVR-ZERO-S"]["stock_status"] == "OUT_OF_STOCK"   # 0 avail

    # 2. /api/approvals includes risk banner fields for both sufficient and shortfall orders
    suf_res = client.post(
        "/api/agent/intake",
        json={"customer_name": "Kavya", "message": "Need 5 blue shirts size M"},
    ).json()
    short_res = client.post(
        "/api/agent/intake",
        json={"customer_name": "Kavya", "message": "Need 20 blue shirts size M tomorrow"},
    ).json()

    approvals = {a["id"]: a["details"] for a in client.get("/api/approvals").json()}
    suf_details = approvals[suf_res["approval_request"]["id"]]
    assert suf_details["stock_status"] == "SUFFICIENT"
    assert suf_details["is_duplicate"] is False
    assert suf_details["duplicate_message"] is None
    assert suf_details["delivery_feasible"] is True
    assert suf_details["replenishment_draft"] is None

    short_details = approvals[short_res["approval_request"]["id"]]
    assert short_details["stock_status"] == "INSUFFICIENT"
    assert short_details["is_duplicate"] is False
    assert short_details["delivery_feasible"] is False
    assert isinstance(short_details["replenishment_draft"], str) and short_details["replenishment_draft"]

    # 3. /api/orders returns total_quantity and quotation_status ("SENT" after send-demo)
    app_id = suf_res["approval_request"]["id"]
    qtn_id = suf_res["quotation_preview"]["quotation_id"]
    ord_id = suf_res["quotation_preview"]["order_id"]

    assert client.post(f"/api/approvals/{app_id}/approve", json={}).status_code == 200
    assert client.post(f"/api/quotations/{qtn_id}/send-demo").status_code == 200

    orders = {o["id"]: o for o in client.get("/api/orders").json()}
    ord_obj = orders[ord_id]
    assert ord_obj["total_quantity"] == 5
    assert ord_obj["status"] == "APPROVED"
    assert ord_obj["quotation_status"] == "SENT"
