from contextlib import asynccontextmanager
from datetime import date
import json
from typing import Optional

from fastapi import Body, Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, joinedload

from app.agents.orchestrator import run_intake_orchestrator
from app.agents.tools import calculate_quotation, serialize_product
from app.config import (
    get_business_address,
    get_business_gstin,
    get_business_name,
    get_cors_origins,
    get_groq_api_key,
    get_groq_model,
)
from app.database import Base, engine, get_db, utcnow
from app.models.models import (
    ActivityLog,
    Approval,
    InventoryMovement,
    Order,
    OrderItem,
    Product,
    Quotation,
)
from app.schemas.schemas import (
    AgentIntakeRequest,
    ApprovalDecisionRequest,
    ProductCreate,
    ProductUpdate,
)

LOW_STOCK_THRESHOLD = 10


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="BizPilot AI API",
    description="Intelligent business operations partner for Kaveri Vastra Retail.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _serialize_order(order: Order) -> dict:
    items = []
    for item in order.items:
        prod = item.product
        items.append(
            {
                "id": item.id,
                "product_id": item.product_id,
                "sku": prod.sku if prod else None,
                "product_name": prod.name if prod else f"Product #{item.product_id}",
                "category": prod.category if prod else None,
                "colour": prod.colour if prod else None,
                "size": prod.size if prod else None,
                "quantity": int(item.quantity),
                "unit_price": round(float(item.unit_price), 2),
                "line_total": round(float(item.unit_price) * int(item.quantity), 2),
            }
        )

    latest_qtn = order.quotations[-1] if order.quotations else None
    total_amount = (
        round(float(latest_qtn.total), 2)
        if latest_qtn
        else round(sum(i["line_total"] for i in items), 2)
    )

    return {
        "id": order.id,
        "order_number": order.order_number,
        "customer_id": order.customer_id,
        "customer_name": order.customer.name if order.customer else "Walk-in Customer",
        "customer_phone": order.customer.phone if order.customer else None,
        "preferred_language": order.customer.preferred_language if order.customer else "en",
        "status": order.status,
        "requested_delivery_date": (
            order.requested_delivery_date.isoformat() if order.requested_delivery_date else None
        ),
        "estimated_delivery_date": (
            order.estimated_delivery_date.isoformat() if order.estimated_delivery_date else None
        ),
        "source_message": order.source_message,
        "created_at": order.created_at.isoformat() if order.created_at else None,
        "items": items,
        "total_quantity": sum(i["quantity"] for i in items),
        "total_amount": total_amount,
        "quotation_id": latest_qtn.id if latest_qtn else None,
        "quotation_number": latest_qtn.quotation_number if latest_qtn else None,
        "quotation_status": latest_qtn.status if latest_qtn else None,
    }


def _serialize_quotation(qtn: Quotation) -> dict:
    order = qtn.order
    customer = order.customer if order else None
    items = []
    if order:
        for item in order.items:
            prod = item.product
            items.append(
                {
                    "product_id": item.product_id,
                    "sku": prod.sku if prod else None,
                    "product_name": prod.name if prod else f"Product #{item.product_id}",
                    "colour": prod.colour if prod else None,
                    "size": prod.size if prod else None,
                    "quantity": int(item.quantity),
                    "unit_price": round(float(item.unit_price), 2),
                    "line_total": round(float(item.unit_price) * int(item.quantity), 2),
                }
            )

    return {
        "id": qtn.id,
        "order_id": qtn.order_id,
        "order_number": order.order_number if order else None,
        "order_status": order.status if order else None,
        "quotation_number": qtn.quotation_number,
        "customer_name": customer.name if customer else "Walk-in Customer",
        "customer_phone": customer.phone if customer else None,
        "subtotal": round(float(qtn.subtotal), 2),
        "discount": round(float(qtn.discount), 2),
        "tax": round(float(qtn.tax), 2),
        "total": round(float(qtn.total), 2),
        "status": qtn.status,
        "valid_until": qtn.valid_until.isoformat() if qtn.valid_until else None,
        "estimated_delivery_date": (
            order.estimated_delivery_date.isoformat()
            if order and order.estimated_delivery_date
            else None
        ),
        "created_at": qtn.created_at.isoformat() if qtn.created_at else None,
        "items": items,
    }


def _parse_details_json(raw: Optional[str]) -> dict:
    if not raw:
        return {}
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else {"raw": parsed}
    except (ValueError, TypeError):
        return {"raw": raw}


def _serialize_approval(approval: Approval) -> dict:
    return {
        "id": approval.id,
        "entity_type": approval.entity_type,
        "entity_id": approval.entity_id,
        "action_type": approval.action_type,
        "status": approval.status,
        "details": _parse_details_json(approval.details),
        "created_at": approval.created_at.isoformat() if approval.created_at else None,
        "decided_at": approval.decided_at.isoformat() if approval.decided_at else None,
    }


@app.get("/api/health")
def health_check():
    api_key = get_groq_api_key()
    return {
        "status": "ok",
        "business_name": get_business_name(),
        "ai_mode": "GROQ_LIVE" if api_key else "MOCK_DEMO",
        "ai_model": get_groq_model(),
        "database": "connected",
    }


@app.get("/api/dashboard/summary")
def dashboard_summary(db: Session = Depends(get_db)):
    now = utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    orders = (
        db.query(Order)
        .options(
            joinedload(Order.customer),
            joinedload(Order.items).joinedload(OrderItem.product),
            joinedload(Order.quotations),
        )
        .order_by(Order.created_at.desc())
        .all()
    )

    total_orders = len(orders)

    todays_sales = 0.0
    for order in orders:
        if order.created_at and order.created_at >= today_start:
            if order.status in ("APPROVED", "CONFIRMED", "DISPATCHED"):
                if order.quotations:
                    todays_sales += float(order.quotations[-1].total)
                else:
                    todays_sales += sum(float(i.unit_price) * i.quantity for i in order.items)

    pending_approvals = (
        db.query(Approval).filter(Approval.status == "PENDING").count()
    )

    active_products = db.query(Product).filter(Product.active.is_(True)).all()
    low_stock_products = [
        p for p in active_products if p.available_quantity <= LOW_STOCK_THRESHOLD
    ]
    low_stock_products.sort(key=lambda p: (p.available_quantity, p.name))

    inventory_alerts = [
        {
            **serialize_product(p),
            "severity": "OUT_OF_STOCK" if p.available_quantity == 0 else "LOW_STOCK",
        }
        for p in low_stock_products
    ]

    recent_orders = []
    for order in orders[:8]:
        serialized = _serialize_order(order)
        items_summary = ", ".join(
            f"{it['quantity']} x {it['product_name']}" for it in serialized["items"]
        )
        recent_orders.append(
            {
                "id": serialized["id"],
                "order_number": serialized["order_number"],
                "customer_name": serialized["customer_name"],
                "status": serialized["status"],
                "total_amount": serialized["total_amount"],
                "estimated_delivery_date": serialized["estimated_delivery_date"],
                "created_at": serialized["created_at"],
                "items_summary": items_summary,
            }
        )

    logs = (
        db.query(ActivityLog)
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .limit(8)
        .all()
    )
    ai_activity_summary = [
        {
            "id": log.id,
            "action": log.action,
            "description": log.description,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        }
        for log in logs
    ]

    return {
        "business_name": get_business_name(),
        "total_orders": total_orders,
        "todays_sales": round(todays_sales, 2),
        "pending_approvals": pending_approvals,
        "low_stock_count": len(low_stock_products),
        "low_stock_threshold": LOW_STOCK_THRESHOLD,
        "recent_orders": recent_orders,
        "inventory_alerts": inventory_alerts,
        "ai_activity_summary": ai_activity_summary,
    }


@app.get("/api/products")
def list_products(
    active_only: bool = False,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Product)
    if active_only:
        query = query.filter(Product.active.is_(True))
    products = query.order_by(Product.id.asc()).all()
    if search:
        q = search.strip().lower()
        products = [
            p
            for p in products
            if q in p.name.lower()
            or q in p.sku.lower()
            or q in p.category.lower()
            or q in p.colour.lower()
        ]
    return [serialize_product(p) for p in products]


@app.post("/api/products", status_code=201)
def create_product(payload: ProductCreate, db: Session = Depends(get_db)):
    existing = db.query(Product).filter(Product.sku == payload.sku.strip()).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"SKU '{payload.sku}' already exists.")

    product = Product(
        sku=payload.sku.strip(),
        name=payload.name.strip(),
        category=payload.category.strip(),
        colour=payload.colour.strip(),
        size=payload.size.strip(),
        unit_price=round(float(payload.unit_price), 2),
        stock_on_hand=payload.stock_on_hand,
        reserved_quantity=min(payload.reserved_quantity, payload.stock_on_hand),
        supplier_lead_days=payload.supplier_lead_days,
        active=payload.active,
    )
    db.add(product)
    db.flush()

    if product.stock_on_hand > 0:
        db.add(
            InventoryMovement(
                product_id=product.id,
                movement_type="RESTOCK",
                quantity=product.stock_on_hand,
                reference_id=f"INIT-{product.sku}",
            )
        )
    db.add(
        ActivityLog(
            action="PRODUCT_CREATED",
            description=f"Added SKU {product.sku} ({product.name}) with {product.stock_on_hand} units.",
        )
    )
    db.commit()
    db.refresh(product)
    return serialize_product(product)


@app.put("/api/products/{product_id}")
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    update_data = payload.model_dump(exclude_unset=True)
    if "sku" in update_data and update_data["sku"] != product.sku:
        dup = db.query(Product).filter(Product.sku == update_data["sku"]).first()
        if dup:
            raise HTTPException(status_code=409, detail=f"SKU '{update_data['sku']}' already exists.")

    old_stock = product.stock_on_hand
    for field, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(product, field, value)

    if product.stock_on_hand != old_stock:
        diff = product.stock_on_hand - old_stock
        db.add(
            InventoryMovement(
                product_id=product.id,
                movement_type="RESTOCK" if diff > 0 else "ADJUSTMENT",
                quantity=abs(diff),
                reference_id=f"MANUAL-EDIT-{product.sku}",
            )
        )

    db.add(
        ActivityLog(
            action="PRODUCT_UPDATED",
            description=f"Updated product {product.sku} ({product.name}).",
        )
    )
    db.commit()
    db.refresh(product)
    return serialize_product(product)


@app.get("/api/orders")
def list_orders(db: Session = Depends(get_db)):
    orders = (
        db.query(Order)
        .options(
            joinedload(Order.customer),
            joinedload(Order.items).joinedload(OrderItem.product),
            joinedload(Order.quotations),
        )
        .order_by(Order.created_at.desc(), Order.id.desc())
        .all()
    )
    return [_serialize_order(o) for o in orders]


@app.get("/api/orders/{order_id}")
def get_order(order_id: int, db: Session = Depends(get_db)):
    order = (
        db.query(Order)
        .options(
            joinedload(Order.customer),
            joinedload(Order.items).joinedload(OrderItem.product),
            joinedload(Order.quotations),
        )
        .filter(Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    return _serialize_order(order)


@app.post("/api/agent/intake")
def agent_intake(payload: AgentIntakeRequest, db: Session = Depends(get_db)):
    return run_intake_orchestrator(db, payload)


@app.get("/api/approvals")
def list_approvals(db: Session = Depends(get_db)):
    approvals = (
        db.query(Approval)
        .order_by(Approval.created_at.desc(), Approval.id.desc())
        .all()
    )
    # Surface PENDING approvals first while preserving recency within each group
    approvals.sort(key=lambda a: (0 if a.status == "PENDING" else 1))
    return [_serialize_approval(a) for a in approvals]


@app.post("/api/approvals/{approval_id}/approve")
def approve_request(
    approval_id: int,
    decision: ApprovalDecisionRequest = Body(default=ApprovalDecisionRequest()),
    db: Session = Depends(get_db),
):
    approval = db.query(Approval).filter(Approval.id == approval_id).first()
    if not approval:
        raise HTTPException(status_code=404, detail="Approval request not found.")
    if approval.status != "PENDING":
        raise HTTPException(
            status_code=409,
            detail=f"Approval #{approval_id} has already been decided ({approval.status}).",
        )

    details = _parse_details_json(approval.details)

    quotation: Optional[Quotation] = None
    order: Optional[Order] = None
    if approval.entity_type == "QUOTATION":
        quotation = db.query(Quotation).filter(Quotation.id == approval.entity_id).first()
        if quotation:
            order = quotation.order
    elif approval.entity_type == "ORDER":
        order = db.query(Order).filter(Order.id == approval.entity_id).first()
        if order and order.quotations:
            quotation = order.quotations[-1]

    if not order or not quotation:
        raise HTTPException(status_code=404, detail="Linked order or quotation not found.")

    primary_item = order.items[0] if order.items else None
    if primary_item:
        if decision.edited_product_id is not None:
            new_prod = (
                db.query(Product).filter(Product.id == decision.edited_product_id).first()
            )
            if not new_prod:
                raise HTTPException(status_code=404, detail="Edited product not found.")
            primary_item.product_id = new_prod.id
            primary_item.unit_price = float(new_prod.unit_price)
            details["product_id"] = new_prod.id
            details["sku"] = new_prod.sku
            details["product_name"] = new_prod.name
            details["unit_price"] = round(float(new_prod.unit_price), 2)

        if decision.edited_quantity is not None:
            primary_item.quantity = int(decision.edited_quantity)
            details["quantity"] = int(decision.edited_quantity)

        # Deterministic repricing from DB product price
        pricing = calculate_quotation(
            unit_price=float(primary_item.unit_price),
            quantity=int(primary_item.quantity),
            discount_override=decision.edited_discount,
        )
        quotation.subtotal = pricing["subtotal"]
        quotation.discount = pricing["discount"]
        quotation.tax = pricing["tax"]
        quotation.total = pricing["total"]

        details["subtotal"] = pricing["subtotal"]
        details["discount"] = pricing["discount"]
        details["tax"] = pricing["tax"]
        details["total"] = pricing["total"]

    if decision.edited_delivery_date:
        try:
            parsed_delivery = date.fromisoformat(decision.edited_delivery_date.strip()[:10])
        except ValueError as exc:
            raise HTTPException(
                status_code=400,
                detail="edited_delivery_date must be in YYYY-MM-DD format.",
            ) from exc
        order.estimated_delivery_date = parsed_delivery
        details["estimated_delivery_date"] = parsed_delivery.isoformat()

    if decision.notes:
        details["owner_notes"] = decision.notes

    quotation.status = "APPROVED"
    order.status = "APPROVED"
    approval.status = "APPROVED"
    approval.decided_at = utcnow()
    approval.details = json.dumps(details, default=str)

    db.add(
        ActivityLog(
            action="APPROVAL_APPROVED",
            description=(
                f"Owner approved {quotation.quotation_number} / {order.order_number} "
                f"(Total ₹{quotation.total:,.2f})."
            ),
        )
    )
    db.commit()
    db.refresh(approval)
    db.refresh(quotation)
    db.refresh(order)

    return {
        "approval": _serialize_approval(approval),
        "quotation": _serialize_quotation(quotation),
        "order": _serialize_order(order),
    }


@app.post("/api/approvals/{approval_id}/reject")
def reject_request(
    approval_id: int,
    decision: ApprovalDecisionRequest = Body(default=ApprovalDecisionRequest()),
    db: Session = Depends(get_db),
):
    approval = db.query(Approval).filter(Approval.id == approval_id).first()
    if not approval:
        raise HTTPException(status_code=404, detail="Approval request not found.")
    if approval.status != "PENDING":
        raise HTTPException(
            status_code=409,
            detail=f"Approval #{approval_id} has already been decided ({approval.status}).",
        )

    details = _parse_details_json(approval.details)
    if decision.notes:
        details["owner_notes"] = decision.notes

    quotation: Optional[Quotation] = None
    order: Optional[Order] = None
    if approval.entity_type == "QUOTATION":
        quotation = db.query(Quotation).filter(Quotation.id == approval.entity_id).first()
        if quotation:
            order = quotation.order
    elif approval.entity_type == "ORDER":
        order = db.query(Order).filter(Order.id == approval.entity_id).first()
        if order and order.quotations:
            quotation = order.quotations[-1]

    if quotation:
        quotation.status = "REJECTED"
    if order:
        order.status = "REJECTED"

    # Explicitly NO stock deduction on reject
    approval.status = "REJECTED"
    approval.decided_at = utcnow()
    approval.details = json.dumps(details, default=str)

    db.add(
        ActivityLog(
            action="APPROVAL_REJECTED",
            description=(
                f"Owner rejected approval #{approval_id}"
                + (f" ({quotation.quotation_number})" if quotation else "")
                + ". No stock deducted."
            ),
        )
    )
    db.commit()
    db.refresh(approval)

    return {
        "approval": _serialize_approval(approval),
        "quotation": _serialize_quotation(quotation) if quotation else None,
        "order": _serialize_order(order) if order else None,
    }


@app.get("/api/quotations")
def list_quotations(db: Session = Depends(get_db)):
    quotations = (
        db.query(Quotation)
        .options(
            joinedload(Quotation.order).joinedload(Order.customer),
            joinedload(Quotation.order).joinedload(Order.items).joinedload(OrderItem.product),
        )
        .order_by(Quotation.created_at.desc(), Quotation.id.desc())
        .all()
    )
    return [_serialize_quotation(q) for q in quotations]


@app.get("/api/quotations/{quotation_id}/pdf")
def download_quotation_pdf(quotation_id: int, db: Session = Depends(get_db)):
    quotation = (
        db.query(Quotation)
        .options(
            joinedload(Quotation.order).joinedload(Order.customer),
            joinedload(Quotation.order).joinedload(Order.items).joinedload(OrderItem.product),
        )
        .filter(Quotation.id == quotation_id)
        .first()
    )
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found.")

    try:
        from app.services.pdf_service import generate_quotation_pdf
    except ImportError as exc:
        raise HTTPException(
            status_code=501,
            detail="PDF service (app.services.pdf_service) is not yet available.",
        ) from exc

    order = quotation.order
    customer = order.customer if order else None
    items = []
    if order:
        for item in order.items:
            prod = item.product
            items.append(
                {
                    "sku": prod.sku if prod else "",
                    "name": prod.name if prod else f"Product #{item.product_id}",
                    "product_name": prod.name if prod else f"Product #{item.product_id}",
                    "colour": prod.colour if prod else "",
                    "size": prod.size if prod else "",
                    "quantity": int(item.quantity),
                    "unit_price": round(float(item.unit_price), 2),
                    "line_total": round(float(item.unit_price) * int(item.quantity), 2),
                }
            )

    data_dict = {
        "business_name": get_business_name(),
        "business_address": get_business_address(),
        "business_gstin": get_business_gstin(),
        "quotation_number": quotation.quotation_number,
        "order_number": order.order_number if order else "",
        "status": quotation.status,
        "created_date": quotation.created_at.date().isoformat() if quotation.created_at else "",
        "valid_until": quotation.valid_until.isoformat() if quotation.valid_until else "",
        "estimated_delivery_date": (
            order.estimated_delivery_date.isoformat()
            if order and order.estimated_delivery_date
            else ""
        ),
        "customer_name": customer.name if customer else "Walk-in Customer",
        "customer_phone": customer.phone if customer and customer.phone else "",
        "items": items,
        "subtotal": round(float(quotation.subtotal), 2),
        "discount": round(float(quotation.discount), 2),
        "tax": round(float(quotation.tax), 2),
        "total": round(float(quotation.total), 2),
    }

    pdf_result = generate_quotation_pdf(data_dict)
    if hasattr(pdf_result, "getvalue"):
        pdf_bytes = pdf_result.getvalue()
    elif isinstance(pdf_result, bytearray):
        pdf_bytes = bytes(pdf_result)
    else:
        pdf_bytes = pdf_result

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{quotation.quotation_number}.pdf"'
        },
    )


@app.post("/api/quotations/{quotation_id}/send-demo")
def send_quotation_demo(quotation_id: int, db: Session = Depends(get_db)):
    quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found.")

    if quotation.status == "SENT":
        raise HTTPException(
            status_code=409,
            detail=f"Quotation {quotation.quotation_number} has already been sent.",
        )
    if quotation.status != "APPROVED":
        raise HTTPException(
            status_code=400,
            detail=(
                f"Quotation {quotation.quotation_number} must be APPROVED before sending "
                f"(current status: {quotation.status})."
            ),
        )

    quotation.status = "SENT"
    db.add(
        ActivityLog(
            action="QUOTATION_SENT_DEMO",
            description=(
                f"Sent quotation {quotation.quotation_number} to customer in demo mode."
            ),
        )
    )
    db.commit()
    db.refresh(quotation)

    return {
        "message": f"Quotation {quotation.quotation_number} marked as SENT (demo).",
        "quotation": _serialize_quotation(quotation),
    }


@app.post("/api/orders/{order_id}/customer-confirm")
def customer_confirm_order(order_id: int, db: Session = Depends(get_db)):
    try:
        order = (
            db.query(Order)
            .options(joinedload(Order.items).joinedload(OrderItem.product))
            .filter(Order.id == order_id)
            .first()
        )
        if not order:
            raise HTTPException(status_code=404, detail="Order not found.")

        if order.status in ("CONFIRMED", "DISPATCHED"):
            raise HTTPException(
                status_code=409,
                detail=f"Order {order.order_number} is already {order.status}.",
            )
        if order.status != "APPROVED":
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Order {order.order_number} must be APPROVED before customer confirmation "
                    f"(current status: {order.status})."
                ),
            )

        for item in order.items:
            product = (
                db.query(Product).filter(Product.id == item.product_id).first()
            )
            if not product:
                raise HTTPException(status_code=404, detail=f"Product #{item.product_id} not found.")
            if product.available_quantity < item.quantity:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        f"Insufficient available stock for {product.sku} ({product.name}): "
                        f"available {product.available_quantity}, required {item.quantity}."
                    ),
                )

        for item in order.items:
            product = db.query(Product).filter(Product.id == item.product_id).first()
            product.reserved_quantity += item.quantity
            db.add(
                InventoryMovement(
                    product_id=product.id,
                    movement_type="RESERVE",
                    quantity=item.quantity,
                    reference_id=order.order_number,
                )
            )

        order.status = "CONFIRMED"
        db.add(
            ActivityLog(
                action="ORDER_CUSTOMER_CONFIRMED",
                description=f"Customer confirmed {order.order_number}; stock reserved.",
            )
        )
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    db.refresh(order)
    return _serialize_order(order)


@app.post("/api/orders/{order_id}/dispatch")
def dispatch_order(order_id: int, db: Session = Depends(get_db)):
    try:
        order = (
            db.query(Order)
            .options(joinedload(Order.items).joinedload(OrderItem.product))
            .filter(Order.id == order_id)
            .first()
        )
        if not order:
            raise HTTPException(status_code=404, detail="Order not found.")

        if order.status == "DISPATCHED":
            raise HTTPException(
                status_code=409,
                detail=f"Order {order.order_number} has already been DISPATCHED.",
            )
        if order.status != "CONFIRMED":
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Order {order.order_number} must be CONFIRMED before dispatch "
                    f"(current status: {order.status})."
                ),
            )

        for item in order.items:
            product = db.query(Product).filter(Product.id == item.product_id).first()
            if not product:
                raise HTTPException(status_code=404, detail=f"Product #{item.product_id} not found.")
            if product.stock_on_hand < item.quantity:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        f"Insufficient stock_on_hand for {product.sku}: "
                        f"on hand {product.stock_on_hand}, required {item.quantity}."
                    ),
                )

        for item in order.items:
            product = db.query(Product).filter(Product.id == item.product_id).first()
            product.stock_on_hand -= item.quantity
            product.reserved_quantity = max(0, product.reserved_quantity - item.quantity)
            db.add(
                InventoryMovement(
                    product_id=product.id,
                    movement_type="DISPATCH",
                    quantity=item.quantity,
                    reference_id=order.order_number,
                )
            )

        order.status = "DISPATCHED"
        db.add(
            ActivityLog(
                action="ORDER_DISPATCHED",
                description=f"Order {order.order_number} dispatched; stock deducted and reservation released.",
            )
        )
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    db.refresh(order)
    return _serialize_order(order)
