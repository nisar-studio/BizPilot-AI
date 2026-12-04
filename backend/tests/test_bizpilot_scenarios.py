from datetime import date, timedelta
import sys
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
from app.models.models import InventoryMovement, Order, Product, Quotation  # noqa: E402
from seed import seed_database  # noqa: E402


@pytest.fixture()
def scenario_env(tmp_path, monkeypatch):
    """Create a fresh isolated SQLite test database seeded with Kaveri Vastra Retail fixtures."""
    monkeypatch.setenv("GROQ_API_KEY", "")
    db_file = tmp_path / "bizpilot_scenarios.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    # Seed using real app.data.seed_data (SHRT-BLU-M has stock_on_hand=17, reserved=2, available=15)
    db = TestingSessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, TestingSessionLocal

    app.dependency_overrides.clear()
    engine.dispose()


def _get_product_by_sku(client: TestClient, sku: str) -> dict:
    products = client.get("/api/products").json()
    for p in products:
        if p["sku"] == sku:
            return p
    raise AssertionError(f"SKU {sku} not found")


def test_1_sufficient_stock_drafts_order_quote_approval_without_stock_change(scenario_env):
    """Test 1: Request 10 blue shirts, size M (15 available) -> draft + pending approval, stock unchanged."""
    client, _ = scenario_env
    before = _get_product_by_sku(client, "SHRT-BLU-M")
    assert before["stock_on_hand"] == 17
    assert before["reserved_quantity"] == 2
    assert before["available_quantity"] == 15

    res = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Ramesh Shetty",
            "customer_phone": "+919845011223",
            "message": "I need 10 blue shirts, size M.",
        },
    )
    assert res.status_code == 200
    body = res.json()

    assert body["stock_findings"]["sku"] == "SHRT-BLU-M"
    assert body["stock_findings"]["status"] == "IN_STOCK"
    assert body["stock_findings"]["shortfall"] == 0
    assert body["quotation_preview"]["status"] == "PENDING_APPROVAL"
    assert body["quotation_preview"]["subtotal"] == 7990.0
    assert body["approval_request"]["status"] == "PENDING"

    # Stock must remain untouched prior to customer confirmation
    after = _get_product_by_sku(client, "SHRT-BLU-M")
    assert after["stock_on_hand"] == 17
    assert after["reserved_quantity"] == 2
    assert after["available_quantity"] == 15


def test_2_stock_shortage_reports_partial_replenishment_and_alternatives(scenario_env):
    """Test 2: Request 20 blue shirts, size M (15 available) -> shortage + partial + replenishment + alternatives."""
    client, _ = scenario_env

    res = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Meenakshi Textiles",
            "customer_phone": "+919845044556",
            "message": "I need 20 blue shirts, size M, by Friday.",
        },
    )
    assert res.status_code == 200
    body = res.json()

    assert body["stock_findings"]["sku"] == "SHRT-BLU-M"
    assert body["stock_findings"]["status"] == "PARTIAL_STOCK"
    assert body["stock_findings"]["available_quantity"] == 15
    assert body["stock_findings"]["shortfall"] == 5

    proposed = body["proposed_solutions"]
    assert proposed["partial_fulfilment"]["immediate_dispatch_quantity"] == 15
    assert proposed["partial_fulfilment"]["backorder_quantity"] == 5
    assert proposed["supplier_replenishment_draft"]["shortfall_quantity"] == 5
    assert proposed["supplier_replenishment_draft"]["suggested_reorder_quantity"] >= 5
    assert len(body["alternatives"]) >= 1


def test_3_duplicate_order_flagged_for_owner_review(scenario_env):
    """Test 3: Same customer submits duplicate order -> duplicate warning flagged for owner review."""
    client, _ = scenario_env

    # Priya Nair already has a seeded CONFIRMED order for 2 x SHRT-BLU-M from 5 hours ago
    res = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Priya Nair",
            "customer_phone": "+919845022334",
            "message": "Please confirm 2 Classic Blue Cotton Shirts in size M for delivery in 2 days.",
        },
    )
    assert res.status_code == 200
    body = res.json()

    assert body["duplicate_warning"]["is_duplicate"] is True
    assert len(body["duplicate_warning"]["matching_orders"]) >= 1
    assert "duplicate" in body["duplicate_warning"]["warning"].lower()
    assert body["approval_request"]["action_type"] == "REVIEW_DUPLICATE_AND_QUOTATION"
    assert "DUPLICATE" in body["required_owner_action"]


def test_4_unavailable_size_suggests_alternatives(scenario_env):
    """Test 4: Requested size unavailable -> alternative products/sizes suggested."""
    client, _ = scenario_env

    # Case A: XL exists in catalog with 0 stock (SHRT-BLU-XL)
    res_xl = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Arjun Deshmukh",
            "customer_phone": "+919845033445",
            "message": "Bhai, 5 Classic Blue Cotton Shirts size XL mein chahiye urgent.",
        },
    )
    assert res_xl.status_code == 200
    body_xl = res_xl.json()
    assert body_xl["stock_findings"]["sku"] == "SHRT-BLU-XL"
    assert body_xl["stock_findings"]["status"] == "OUT_OF_STOCK"
    assert body_xl["stock_findings"]["available_quantity"] == 0
    alt_skus_xl = {alt["sku"] for alt in body_xl["alternatives"]}
    assert "SHRT-BLU-M" in alt_skus_xl or "SHRT-BLU-L" in alt_skus_xl

    # Case B: XXL does not exist in catalog at all -> SIZE_UNAVAILABLE + in-stock sizes suggested
    res_xxl = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Arjun Deshmukh",
            "message": "I need 5 blue shirts, size XXL.",
        },
    )
    assert res_xxl.status_code == 200
    body_xxl = res_xxl.json()
    assert body_xxl["stock_findings"]["status"] == "SIZE_UNAVAILABLE"
    assert len(body_xxl["alternatives"]) >= 1
    assert any(a["sku"] in ("SHRT-BLU-M", "SHRT-BLU-L") for a in body_xxl["alternatives"])


def test_5_early_delivery_date_returns_non_guaranteed_estimate(scenario_env):
    """Test 5: Requested delivery date too early -> realistic non-guaranteed estimate with explanation."""
    client, _ = scenario_env
    tomorrow = (date.today() + timedelta(days=1)).isoformat()

    res = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Ramesh Shetty",
            "customer_phone": "+919845011223",
            "message": f"ತುರ್ತಾಗಿ ನಾಳೆ ಬೆಳಗ್ಗೆಯೊಳಗೆ M ಸೈಜ್‌ನಲ್ಲಿ 20 ನೀಲಿ ಶರ್ಟ್‌ಗಳು ಬೇಕು ({tomorrow}).",
        },
    )
    assert res.status_code == 200
    body = res.json()

    delivery = body["delivery_estimate"]
    assert delivery is not None
    assert delivery["is_guaranteed"] is False
    assert delivery["meets_requested_date"] is False
    assert delivery["estimated_delivery_date"] > tomorrow
    assert "shortfall" in delivery["reason"].lower() or "lead" in delivery["reason"].lower()


def test_6_owner_rejects_quotation_no_stock_deduction_and_409_on_replay(scenario_env):
    """Test 6: Owner rejects quotation -> no confirmed order, no stock deduction, second reject/approve returns 409."""
    client, SessionCls = scenario_env
    before = _get_product_by_sku(client, "SHRT-BLU-L")
    assert before["stock_on_hand"] == 22
    assert before["reserved_quantity"] == 0

    intake = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Meenakshi Textiles",
            "message": "Please prepare a quote for 5 Classic Blue Cotton Shirts in size L.",
        },
    ).json()
    approval_id = intake["approval_request"]["id"]
    order_id = intake["quotation_preview"]["order_id"]
    quotation_id = intake["quotation_preview"]["quotation_id"]

    rej_res = client.post(
        f"/api/approvals/{approval_id}/reject",
        json={"notes": "Customer requested lower margin than allowed."},
    )
    assert rej_res.status_code == 200
    rej_body = rej_res.json()
    assert rej_body["approval"]["status"] == "REJECTED"
    assert rej_body["quotation"]["status"] == "REJECTED"
    assert rej_body["order"]["status"] == "REJECTED"

    # Stock unchanged
    after = _get_product_by_sku(client, "SHRT-BLU-L")
    assert after["stock_on_hand"] == 22
    assert after["reserved_quantity"] == 0

    # Double execution blocked with 409 for both reject and approve
    assert client.post(f"/api/approvals/{approval_id}/reject", json={}).status_code == 409
    assert client.post(f"/api/approvals/{approval_id}/approve", json={}).status_code == 409

    # Confirm in DB order is REJECTED (not CONFIRMED) and quotation is REJECTED
    db = SessionCls()
    try:
        db_order = db.query(Order).filter(Order.id == order_id).first()
        db_qtn = db.query(Quotation).filter(Quotation.id == quotation_id).first()
        assert db_order.status == "REJECTED"
        assert db_qtn.status == "REJECTED"
    finally:
        db.close()


def test_7_customer_confirms_approved_quotation_reserves_stock_and_logs_movement(scenario_env):
    """Test 7: Customer confirms approved quotation -> stock reserved and RESERVE movement recorded."""
    client, SessionCls = scenario_env

    intake = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Ramesh Shetty",
            "customer_phone": "+919845011223",
            "message": "Need 10 Classic Blue Cotton Shirts size M.",
        },
    ).json()
    approval_id = intake["approval_request"]["id"]
    quotation_id = intake["quotation_preview"]["quotation_id"]
    order_id = intake["quotation_preview"]["order_id"]

    # Owner approves
    app_res = client.post(f"/api/approvals/{approval_id}/approve", json={})
    assert app_res.status_code == 200
    assert app_res.json()["order"]["status"] == "APPROVED"

    # Send demo quotation
    send_res = client.post(f"/api/quotations/{quotation_id}/send-demo")
    assert send_res.status_code == 200
    assert send_res.json()["quotation"]["status"] == "SENT"

    # Customer confirms order
    conf_res = client.post(f"/api/orders/{order_id}/customer-confirm")
    assert conf_res.status_code == 200
    conf_order = conf_res.json()
    assert conf_order["status"] == "CONFIRMED"

    # SHRT-BLU-M started at stock_on_hand=17, reserved=2 -> now reserved=12, available=5, on_hand=17
    prod = _get_product_by_sku(client, "SHRT-BLU-M")
    assert prod["stock_on_hand"] == 17
    assert prod["reserved_quantity"] == 12
    assert prod["available_quantity"] == 5

    db = SessionCls()
    try:
        reserve_moves = (
            db.query(InventoryMovement)
            .filter(
                InventoryMovement.reference_id == conf_order["order_number"],
                InventoryMovement.movement_type == "RESERVE",
            )
            .all()
        )
        assert len(reserve_moves) == 1
        assert reserve_moves[0].quantity == 10
    finally:
        db.close()


def test_8_owner_dispatches_order_updates_stock_and_logs_dispatch_movement(scenario_env):
    """Test 8: Owner dispatches order -> stock_on_hand decreases, reserved_quantity decreases, DISPATCH movement recorded."""
    client, SessionCls = scenario_env

    # Create, approve, and customer-confirm an order for 10 x SHRT-BLU-M
    intake = client.post(
        "/api/agent/intake",
        json={
            "customer_name": "Ramesh Shetty",
            "customer_phone": "+919845011223",
            "message": "Need 10 Classic Blue Cotton Shirts size M.",
        },
    ).json()
    approval_id = intake["approval_request"]["id"]
    order_id = intake["quotation_preview"]["order_id"]

    assert client.post(f"/api/approvals/{approval_id}/approve", json={}).status_code == 200
    conf_res = client.post(f"/api/orders/{order_id}/customer-confirm")
    assert conf_res.status_code == 200
    order_number = conf_res.json()["order_number"]

    # Before dispatch: stock_on_hand=17, reserved_quantity=12
    pre = _get_product_by_sku(client, "SHRT-BLU-M")
    assert pre["stock_on_hand"] == 17
    assert pre["reserved_quantity"] == 12

    # Dispatch order
    disp_res = client.post(f"/api/orders/{order_id}/dispatch")
    assert disp_res.status_code == 200
    assert disp_res.json()["status"] == "DISPATCHED"

    # After dispatch: stock_on_hand=7, reserved_quantity=2, available=5
    post = _get_product_by_sku(client, "SHRT-BLU-M")
    assert post["stock_on_hand"] == 7
    assert post["reserved_quantity"] == 2
    assert post["available_quantity"] == 5

    # Verify DISPATCH movement logged
    db = SessionCls()
    try:
        disp_moves = (
            db.query(InventoryMovement)
            .filter(
                InventoryMovement.reference_id == order_number,
                InventoryMovement.movement_type == "DISPATCH",
            )
            .all()
        )
        assert len(disp_moves) == 1
        assert disp_moves[0].quantity == 10
    finally:
        db.close()
