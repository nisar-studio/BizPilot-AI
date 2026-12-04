from datetime import date, datetime, timedelta
import json
from typing import Optional
import uuid

from sqlalchemy.orm import Session

from app.config import (
    get_bulk_discount_rate,
    get_bulk_discount_threshold,
    get_default_tax_rate,
)
from app.database import utcnow
from app.models.models import (
    ActivityLog,
    Approval,
    Customer,
    Order,
    OrderItem,
    Product,
    Quotation,
)
from app.schemas.schemas import ExtractedOrderIntent
from app.services.ai_service import extract_order_intent_with_groq


def serialize_product(product: Product) -> dict:
    avail = int(product.available_quantity)
    if avail <= 0:
        stock_status = "OUT_OF_STOCK"
    elif avail <= 10:
        stock_status = "LOW_STOCK"
    else:
        stock_status = "IN_STOCK"

    return {
        "id": product.id,
        "sku": product.sku,
        "name": product.name,
        "category": product.category,
        "colour": product.colour,
        "size": product.size,
        "unit_price": round(float(product.unit_price), 2),
        "stock_on_hand": int(product.stock_on_hand),
        "reserved_quantity": int(product.reserved_quantity),
        "available_quantity": avail,
        "stock_status": stock_status,
        "supplier_lead_days": int(product.supplier_lead_days),
        "active": bool(product.active),
    }


def _parse_iso_date(date_str: Optional[str]) -> Optional[date]:
    if not date_str:
        return None
    try:
        return date.fromisoformat(date_str.strip()[:10])
    except ValueError:
        return None


# Tool 1: extract_order_intent
def extract_order_intent(message: str, customer_name: Optional[str] = None) -> dict:
    """Tool 1: Extract structured order intent using Groq AI (or labelled MOCK_DEMO fallback)."""
    intent, ai_mode, ai_warning = extract_order_intent_with_groq(
        message=message, customer_name=customer_name
    )
    return {
        "intent": intent,
        "ai_mode": ai_mode,
        "ai_warning": ai_warning,
    }


# Tool 2: search_products
def search_products(
    db: Session,
    product_name: Optional[str] = None,
    category: Optional[str] = None,
    colour: Optional[str] = None,
    size: Optional[str] = None,
) -> list[dict]:
    """Tool 2: Deterministic SQLAlchemy product search with weighted attribute scoring."""
    products = db.query(Product).filter(Product.active.is_(True)).all()
    if not products:
        return []

    p_name_l = (product_name or "").strip().lower()
    cat_l = (category or "").strip().lower()
    col_l = (colour or "").strip().lower()
    size_l = (size or "").strip().lower()

    scored: list[tuple[int, Product]] = []
    for prod in products:
        score = 0
        prod_name_l = prod.name.lower()
        prod_cat_l = prod.category.lower()
        prod_col_l = prod.colour.lower()
        prod_size_l = prod.size.lower()

        if cat_l:
            if cat_l == prod_cat_l or cat_l in prod_cat_l or prod_cat_l in cat_l:
                score += 30
            elif cat_l.rstrip("s") in prod_name_l or cat_l.rstrip("s") in prod_cat_l:
                score += 20

        if p_name_l:
            if p_name_l in prod_name_l:
                score += 30
            else:
                tokens = [t for t in p_name_l.split() if len(t) > 2]
                matched_tokens = sum(1 for t in tokens if t in prod_name_l or t in prod_cat_l)
                score += matched_tokens * 12

        if col_l:
            if col_l == prod_col_l:
                score += 25
            elif col_l in prod_col_l or prod_col_l in col_l:
                score += 18

        if size_l:
            if size_l == prod_size_l:
                score += 20
            elif size_l in prod_size_l:
                score += 10

        # Require at least category/name relevance if category or name was supplied
        if (cat_l or p_name_l) and score < 12:
            continue
        if not (cat_l or p_name_l or col_l or size_l):
            score = 1

        if score > 0:
            # Slight tie-breaker for available stock
            stock_bonus = 1 if prod.available_quantity > 0 else 0
            scored.append((score * 10 + stock_bonus, prod))

    scored.sort(key=lambda item: (-item[0], -item[1].available_quantity, item[1].id))
    results = []
    for raw_score, prod in scored:
        item = serialize_product(prod)
        item["match_score"] = raw_score
        results.append(item)
    return results


# Tool 3: check_inventory
def check_inventory(db: Session, product_id: int, requested_quantity: int) -> dict:
    """Tool 3: Deterministic inventory availability check against DB stock."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        return {
            "found": False,
            "product_id": product_id,
            "status": "NOT_FOUND",
            "available_quantity": 0,
            "requested_quantity": requested_quantity,
            "fulfillable_quantity": 0,
            "shortfall": requested_quantity,
            "in_stock": False,
        }

    available = product.available_quantity
    fulfillable = min(available, requested_quantity)
    shortfall = max(0, requested_quantity - available)
    if available >= requested_quantity:
        status = "IN_STOCK"
    elif available > 0:
        status = "PARTIAL_STOCK"
    else:
        status = "OUT_OF_STOCK"

    return {
        "found": True,
        "product_id": product.id,
        "sku": product.sku,
        "product_name": product.name,
        "category": product.category,
        "colour": product.colour,
        "size": product.size,
        "unit_price": round(float(product.unit_price), 2),
        "stock_on_hand": int(product.stock_on_hand),
        "reserved_quantity": int(product.reserved_quantity),
        "available_quantity": available,
        "supplier_lead_days": int(product.supplier_lead_days),
        "requested_quantity": requested_quantity,
        "fulfillable_quantity": fulfillable,
        "shortfall": shortfall,
        "in_stock": available >= requested_quantity,
        "status": status,
    }


# Tool 4: detect_duplicate_order
def detect_duplicate_order(
    db: Session,
    customer_id: Optional[int],
    product_id: int,
    quantity: int,
    window_hours: int = 72,
) -> dict:
    """Tool 4: Check if the same customer placed a matching order within the last 72h."""
    if not customer_id:
        return {"is_duplicate": False, "matching_orders": [], "warning": None}

    cutoff = utcnow() - timedelta(hours=window_hours)
    recent_orders = (
        db.query(Order)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .filter(
            Order.customer_id == customer_id,
            Order.created_at >= cutoff,
            Order.status != "REJECTED",
            OrderItem.product_id == product_id,
            OrderItem.quantity == quantity,
        )
        .order_by(Order.created_at.desc())
        .all()
    )

    if not recent_orders:
        return {"is_duplicate": False, "matching_orders": [], "warning": None}

    matches = [
        {
            "order_id": o.id,
            "order_number": o.order_number,
            "status": o.status,
            "created_at": o.created_at.isoformat(),
        }
        for o in recent_orders
    ]
    latest = matches[0]
    warning = (
        f"Possible duplicate order detected: matching order {latest['order_number']} "
        f"({latest['status']}) for {quantity} units was created within the last {window_hours}h. "
        f"Flagged for owner review."
    )
    return {
        "is_duplicate": True,
        "matching_orders": matches,
        "warning": warning,
    }


# Tool 5: find_alternative_products
def find_alternative_products(
    db: Session,
    target_product: Optional[Product] = None,
    category: Optional[str] = None,
    size: Optional[str] = None,
    colour: Optional[str] = None,
    required_quantity: int = 1,
    limit: int = 4,
) -> list[dict]:
    """Tool 5: Find in-stock alternative products matching category, size, colour, and price."""
    query = db.query(Product).filter(Product.active.is_(True))
    if target_product is not None:
        query = query.filter(Product.id != target_product.id)

    candidates = [p for p in query.all() if p.available_quantity > 0]
    if not candidates:
        return []

    ref_cat = (category or (target_product.category if target_product else "") or "").lower()
    ref_size = (size or (target_product.size if target_product else "") or "").lower()
    ref_colour = (colour or (target_product.colour if target_product else "") or "").lower()
    ref_price = float(target_product.unit_price) if target_product else None

    ranked: list[tuple[float, dict]] = []
    for prod in candidates:
        score = 0.0
        reasons = []
        if ref_cat and prod.category.lower() == ref_cat:
            score += 40
            reasons.append("same category")
        if ref_size and prod.size.lower() == ref_size:
            score += 30
            reasons.append("same size")
        if ref_colour and (ref_colour in prod.colour.lower() or prod.colour.lower() in ref_colour):
            score += 20
            reasons.append("matching colour")
        if prod.available_quantity >= required_quantity:
            score += 25
            reasons.append("can fulfil full quantity")
        if ref_price and ref_price > 0:
            price_diff_ratio = abs(float(prod.unit_price) - ref_price) / ref_price
            score += max(0.0, 15.0 * (1.0 - min(price_diff_ratio, 1.0)))

        if score <= 0:
            continue

        item = serialize_product(prod)
        item["can_fulfil_full"] = prod.available_quantity >= required_quantity
        item["match_reason"] = ", ".join(reasons) if reasons else "in-stock catalog alternative"
        ranked.append((score, item))

    ranked.sort(key=lambda pair: (-pair[0], -pair[1]["available_quantity"]))
    return [item for _, item in ranked[:limit]]


# Tool 6: estimate_delivery_date
def estimate_delivery_date(
    product: Product,
    requested_quantity: int,
    requested_delivery_date: Optional[str] = None,
) -> dict:
    """Tool 6: Deterministic delivery estimate (never guaranteed)."""
    today = date.today()
    available = product.available_quantity
    shortfall = max(0, requested_quantity - available)
    dispatch_transit_days = 2

    if shortfall == 0:
        total_days = dispatch_transit_days
        est_date = today + timedelta(days=total_days)
        reason = (
            f"All {requested_quantity} units are currently available in stock "
            f"({available} available). Estimated {dispatch_transit_days} days for packing and delivery, "
            f"subject to owner approval and customer confirmation."
        )
    else:
        lead_days = max(1, int(product.supplier_lead_days or 3))
        total_days = lead_days + dispatch_transit_days
        est_date = today + timedelta(days=total_days)
        reason = (
            f"Only {available} of {requested_quantity} units are available now (shortfall: {shortfall}). "
            f"Supplier replenishment takes ~{lead_days} days plus {dispatch_transit_days} days for dispatch. "
            f"Partial dispatch of {available} units may be possible earlier if approved."
        )

    req_date_obj = _parse_iso_date(requested_delivery_date)
    meets_requested: Optional[bool] = None
    if req_date_obj is not None:
        meets_requested = est_date <= req_date_obj

    return {
        "estimated_delivery_date": est_date.isoformat(),
        "requested_delivery_date": req_date_obj.isoformat() if req_date_obj else requested_delivery_date,
        "meets_requested_date": meets_requested,
        "lead_time_days": total_days,
        "is_guaranteed": False,
        "reason": reason,
    }


# Tool 7: calculate_quotation
def calculate_quotation(
    unit_price: float,
    quantity: int,
    discount_override: Optional[float] = None,
) -> dict:
    """Tool 7: Deterministic quotation calculation using DB unit price, bulk discount, and GST."""
    qty = max(1, int(quantity))
    price = round(float(unit_price), 2)
    subtotal = round(price * qty, 2)

    bulk_threshold = get_bulk_discount_threshold()
    bulk_rate = get_bulk_discount_rate()
    tax_rate = get_default_tax_rate()

    bulk_applied = False
    if discount_override is not None:
        discount = round(max(0.0, min(subtotal, float(discount_override))), 2)
    elif qty >= bulk_threshold:
        discount = round(subtotal * bulk_rate, 2)
        bulk_applied = True
    else:
        discount = 0.0

    taxable_amount = round(max(0.0, subtotal - discount), 2)
    tax = round(taxable_amount * tax_rate, 2)
    total = round(taxable_amount + tax, 2)

    return {
        "unit_price": price,
        "quantity": qty,
        "subtotal": subtotal,
        "discount": discount,
        "bulk_discount_applied": bulk_applied,
        "bulk_discount_threshold": bulk_threshold,
        "bulk_discount_rate": bulk_rate,
        "tax_rate": tax_rate,
        "tax": tax,
        "total": total,
    }


def _generate_doc_number(prefix: str) -> str:
    stamp = datetime.now().strftime("%Y%m%d")
    suffix = uuid.uuid4().hex[:6].upper()
    return f"{prefix}-{stamp}-{suffix}"


# Tool 8: create_quotation_draft
def create_quotation_draft(
    db: Session,
    customer: Customer,
    product: Product,
    quantity: int,
    pricing: dict,
    estimated_delivery_date_val: Optional[date],
    requested_delivery_date_val: Optional[date],
    source_message: str,
) -> tuple[Order, OrderItem, Quotation]:
    """Tool 8: Persist draft Order, OrderItem, and Quotation in PENDING_APPROVAL without deducting stock."""
    order = Order(
        customer_id=customer.id,
        order_number=_generate_doc_number("ORD"),
        status="PENDING_APPROVAL",
        requested_delivery_date=requested_delivery_date_val,
        estimated_delivery_date=estimated_delivery_date_val,
        source_message=source_message,
    )
    db.add(order)
    db.flush()

    order_item = OrderItem(
        order_id=order.id,
        product_id=product.id,
        quantity=quantity,
        unit_price=float(product.unit_price),
    )
    db.add(order_item)

    quotation = Quotation(
        order_id=order.id,
        quotation_number=_generate_doc_number("QTN"),
        subtotal=pricing["subtotal"],
        discount=pricing["discount"],
        tax=pricing["tax"],
        total=pricing["total"],
        status="PENDING_APPROVAL",
        valid_until=date.today() + timedelta(days=7),
    )
    db.add(quotation)
    db.flush()

    return order, order_item, quotation


# Tool 9: create_approval_request
def create_approval_request(
    db: Session,
    entity_type: str,
    entity_id: int,
    action_type: str,
    details: dict,
) -> Approval:
    """Tool 9: Create a PENDING Approval record and log the activity."""
    approval = Approval(
        entity_type=entity_type,
        entity_id=entity_id,
        action_type=action_type,
        status="PENDING",
        details=json.dumps(details, default=str),
    )
    db.add(approval)
    db.flush()

    log = ActivityLog(
        action="APPROVAL_CREATED",
        description=(
            f"Approval #{approval.id} ({action_type}) created for {entity_type} #{entity_id}."
        ),
    )
    db.add(log)
    db.flush()

    return approval
