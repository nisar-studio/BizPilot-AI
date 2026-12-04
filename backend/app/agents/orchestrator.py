from datetime import date
from typing import Optional

from sqlalchemy.orm import Session

from app.agents.tools import (
    calculate_quotation,
    check_inventory,
    create_approval_request,
    create_quotation_draft,
    detect_duplicate_order,
    estimate_delivery_date,
    extract_order_intent,
    find_alternative_products,
    search_products,
)
from app.models.models import ActivityLog, Customer, Order, Product
from app.schemas.schemas import AgentIntakeRequest


def _get_or_create_customer(
    db: Session,
    name: str,
    phone: Optional[str],
    language: str,
) -> tuple[Customer, bool]:
    clean_phone = (phone or "").strip() or None
    clean_name = (name or "").strip() or "Walk-in Customer"

    existing: Optional[Customer] = None
    if clean_phone:
        existing = db.query(Customer).filter(Customer.phone == clean_phone).first()
    if existing is None and clean_name != "Walk-in Customer":
        existing = (
            db.query(Customer)
            .filter(Customer.name.ilike(clean_name))
            .first()
        )

    if existing:
        if language and existing.preferred_language != language:
            existing.preferred_language = language
        return existing, True

    customer = Customer(
        name=clean_name,
        phone=clean_phone,
        preferred_language=language or "en",
    )
    db.add(customer)
    db.flush()
    return customer, False


def _find_existing_customer(
    db: Session, name: Optional[str], phone: Optional[str]
) -> Optional[Customer]:
    clean_phone = (phone or "").strip() or None
    clean_name = (name or "").strip() or None
    if clean_phone:
        found = db.query(Customer).filter(Customer.phone == clean_phone).first()
        if found:
            return found
    if clean_name:
        return db.query(Customer).filter(Customer.name.ilike(clean_name)).first()
    return None


def _build_proposed_solutions(
    stock_findings: dict,
    alternatives: list[dict],
    product: Product,
    requested_qty: int,
) -> dict:
    available = stock_findings["available_quantity"]
    shortfall = stock_findings["shortfall"]

    if shortfall == 0:
        return {
            "fulfilment_mode": "FULL_FULFILMENT",
            "can_fulfil_immediately": True,
            "partial_fulfilment": None,
            "supplier_replenishment_draft": None,
            "alternative_options": alternatives,
            "summary": (
                f"Full order ({requested_qty} units of {product.name}) can be fulfilled from "
                f"available stock ({available} units available)."
            ),
        }

    recommended_reorder = max(shortfall, 10)
    partial_plan = {
        "immediate_dispatch_quantity": available,
        "backorder_quantity": shortfall,
        "available_now": available > 0,
        "note": (
            f"Ship {available} units immediately upon approval and confirmation; "
            f"fulfil remaining {shortfall} units after replenishment."
            if available > 0
            else f"Zero units currently available; full {shortfall} units require replenishment or alternative selection."
        ),
    }
    replenishment_draft = {
        "sku": product.sku,
        "product_id": product.id,
        "product_name": product.name,
        "shortfall_quantity": shortfall,
        "suggested_reorder_quantity": recommended_reorder,
        "supplier_lead_days": int(product.supplier_lead_days),
        "status": "DRAFT_PROPOSAL_PENDING_OWNER_APPROVAL",
        "note": (
            f"Draft supplier purchase request for {recommended_reorder} units "
            f"(covers shortfall of {shortfall} units; lead time ~{product.supplier_lead_days} days)."
        ),
    }

    return {
        "fulfilment_mode": "PARTIAL_WITH_REPLENISHMENT" if available > 0 else "REPLENISHMENT_OR_ALTERNATIVE",
        "can_fulfil_immediately": False,
        "partial_fulfilment": partial_plan,
        "supplier_replenishment_draft": replenishment_draft,
        "alternative_options": alternatives,
        "summary": (
            f"Stock is short by {shortfall} units ({available} available vs {requested_qty} requested). "
            f"Proposed: partial fulfilment of {available} units + draft supplier replenishment for "
            f"{recommended_reorder} units (or switch to an in-stock alternative)."
        ),
    }


def run_intake_orchestrator(db: Session, request: AgentIntakeRequest) -> dict:
    """
    Single controlled orchestrator that executes deterministic tools around AI intent extraction.
    Never mutates stock or grants LLM direct SQL/pricing access.
    """
    # 1. Extract structured intent
    extraction = extract_order_intent(
        message=request.message,
        customer_name=request.customer_name,
    )
    intent = extraction["intent"]
    ai_mode = extraction["ai_mode"]
    ai_warning = extraction["ai_warning"]

    resolved_customer_name = request.customer_name or intent.customer_name or "Walk-in Customer"
    existing_customer = _find_existing_customer(db, resolved_customer_name, request.customer_phone)
    existing_orders_count = (
        db.query(Order).filter(Order.customer_id == existing_customer.id).count()
        if existing_customer
        else 0
    )

    customer_context = {
        "customer_id": existing_customer.id if existing_customer else None,
        "name": existing_customer.name if existing_customer else resolved_customer_name,
        "phone": (existing_customer.phone if existing_customer else None) or request.customer_phone,
        "preferred_language": intent.language,
        "is_returning_customer": existing_customer is not None,
        "recent_orders_count": existing_orders_count,
    }

    # Check if product or quantity is missing -> ask clarifying question without creating draft
    missing_core = (
        (not intent.product_name and not intent.product_category)
        or intent.quantity is None
        or intent.quantity <= 0
    )
    if missing_core:
        clarification = intent.clarifying_question or (
            "Please specify the product name/category and quantity so I can check stock and prepare a quotation."
        )
        db.add(
            ActivityLog(
                action="AGENT_CLARIFICATION_NEEDED",
                description=f"Intake from {resolved_customer_name} needs clarification: {clarification}",
            )
        )
        db.commit()
        return {
            "understood_intent": (
                f"Incomplete order request from {resolved_customer_name} "
                f"(missing: {', '.join(intent.missing_fields) or 'product/quantity'})."
            ),
            "extracted_order": intent.model_dump(),
            "customer_context": customer_context,
            "stock_findings": None,
            "duplicate_warning": {"is_duplicate": False, "matching_orders": [], "warning": None},
            "alternatives": [],
            "proposed_solutions": None,
            "delivery_estimate": None,
            "quotation_preview": None,
            "approval_request": None,
            "required_owner_action": "AWAIT_CUSTOMER_CLARIFICATION",
            "explanation": clarification,
            "clarifying_question": clarification,
            "ai_mode": ai_mode,
            "ai_warning": ai_warning,
        }

    # 2. Search products in DB
    matched_products = search_products(
        db,
        product_name=intent.product_name,
        category=intent.product_category,
        colour=intent.colour,
        size=intent.size,
    )

    if not matched_products:
        fallback_alternatives = find_alternative_products(
            db,
            category=intent.product_category,
            size=intent.size,
            colour=intent.colour,
            required_quantity=intent.quantity,
        )
        msg = (
            f"No active product matched '{intent.product_name or intent.product_category}' "
            f"(colour={intent.colour}, size={intent.size}) in Kaveri Vastra Retail catalog."
        )
        db.add(ActivityLog(action="AGENT_PRODUCT_UNMATCHED", description=msg))
        db.commit()
        return {
            "understood_intent": (
                f"{resolved_customer_name} requested {intent.quantity} x "
                f"{intent.colour or ''} {intent.product_name or intent.product_category} "
                f"(size {intent.size or 'unspecified'})."
            ),
            "extracted_order": intent.model_dump(),
            "customer_context": customer_context,
            "stock_findings": {
                "found": False,
                "status": "PRODUCT_NOT_FOUND",
                "requested_quantity": intent.quantity,
                "available_quantity": 0,
                "shortfall": intent.quantity,
            },
            "duplicate_warning": {"is_duplicate": False, "matching_orders": [], "warning": None},
            "alternatives": fallback_alternatives,
            "proposed_solutions": {
                "fulfilment_mode": "CATALOG_MATCH_REQUIRED",
                "can_fulfil_immediately": False,
                "alternative_options": fallback_alternatives,
                "summary": "Product not found in active catalog; review suggested alternatives.",
            },
            "delivery_estimate": None,
            "quotation_preview": None,
            "approval_request": None,
            "required_owner_action": "CLARIFY_PRODUCT_OR_PICK_ALTERNATIVE",
            "explanation": msg,
            "clarifying_question": "We could not find an exact SKU match. Would you like one of the available alternatives?",
            "ai_mode": ai_mode,
            "ai_warning": ai_warning,
        }

    top_match = matched_products[0]
    if intent.size and top_match["size"].strip().lower() != intent.size.strip().lower():
        size_alternatives = [p for p in matched_products if p["available_quantity"] > 0][:4]
        if not size_alternatives:
            size_alternatives = find_alternative_products(
                db,
                category=intent.product_category,
                size=None,
                colour=intent.colour,
                required_quantity=intent.quantity,
            )
        msg = (
            f"Requested size '{intent.size}' is unavailable for "
            f"{intent.colour or ''} {intent.product_name or intent.product_category}. "
            f"Suggested available sizes/alternatives instead."
        )
        db.add(ActivityLog(action="AGENT_SIZE_UNAVAILABLE", description=msg))
        db.commit()
        return {
            "understood_intent": (
                f"{resolved_customer_name} requested {intent.quantity} x "
                f"{intent.colour or ''} {intent.product_name or intent.product_category} "
                f"(size {intent.size})."
            ),
            "extracted_order": intent.model_dump(),
            "customer_context": customer_context,
            "stock_findings": {
                "found": False,
                "status": "SIZE_UNAVAILABLE",
                "requested_size": intent.size,
                "requested_quantity": intent.quantity,
                "available_quantity": 0,
                "shortfall": intent.quantity,
            },
            "duplicate_warning": {"is_duplicate": False, "matching_orders": [], "warning": None},
            "alternatives": size_alternatives,
            "proposed_solutions": {
                "fulfilment_mode": "ALTERNATIVE_SIZE_SUGGESTED",
                "can_fulfil_immediately": False,
                "alternative_options": size_alternatives,
                "summary": msg,
            },
            "delivery_estimate": None,
            "quotation_preview": None,
            "approval_request": None,
            "required_owner_action": "CONFIRM_ALTERNATIVE_SIZE_WITH_CUSTOMER",
            "explanation": msg,
            "clarifying_question": (
                f"Size {intent.size} is currently unavailable. Would you like one of the "
                f"in-stock sizes or alternatives?"
            ),
            "ai_mode": ai_mode,
            "ai_warning": ai_warning,
        }
    product = db.query(Product).filter(Product.id == top_match["id"]).first()

    # 3. Check inventory deterministically
    stock_findings = check_inventory(db, product_id=product.id, requested_quantity=intent.quantity)

    # 4. Ensure customer exists in DB and check duplicates over last 72h
    customer, is_returning = _get_or_create_customer(
        db,
        name=resolved_customer_name,
        phone=request.customer_phone,
        language=intent.language,
    )
    customer_context["customer_id"] = customer.id
    customer_context["is_returning_customer"] = is_returning

    duplicate_warning = detect_duplicate_order(
        db,
        customer_id=customer.id if is_returning else None,
        product_id=product.id,
        quantity=intent.quantity,
        window_hours=72,
    )

    # 5. Find alternative products
    alternatives = find_alternative_products(
        db,
        target_product=product,
        category=intent.product_category or product.category,
        size=intent.size or product.size,
        colour=intent.colour or product.colour,
        required_quantity=intent.quantity,
    )

    # 6. Build proposed solutions (partial fulfilment + draft supplier replenishment if short)
    proposed_solutions = _build_proposed_solutions(
        stock_findings=stock_findings,
        alternatives=alternatives,
        product=product,
        requested_qty=intent.quantity,
    )

    # 7. Estimate delivery date (explicitly is_guaranteed=False)
    delivery_estimate = estimate_delivery_date(
        product=product,
        requested_quantity=intent.quantity,
        requested_delivery_date=intent.requested_delivery_date,
    )

    # 8. Calculate deterministic quotation using DB unit_price
    pricing = calculate_quotation(
        unit_price=float(product.unit_price),
        quantity=intent.quantity,
    )

    est_date_val = date.fromisoformat(delivery_estimate["estimated_delivery_date"])
    req_date_val = (
        date.fromisoformat(delivery_estimate["requested_delivery_date"])
        if delivery_estimate.get("requested_delivery_date")
        and len(str(delivery_estimate["requested_delivery_date"])) == 10
        else None
    )

    # 9. Create quotation draft (Order + OrderItem + Quotation in PENDING_APPROVAL; no stock change)
    order, order_item, quotation = create_quotation_draft(
        db=db,
        customer=customer,
        product=product,
        quantity=intent.quantity,
        pricing=pricing,
        estimated_delivery_date_val=est_date_val,
        requested_delivery_date_val=req_date_val,
        source_message=request.message,
    )

    # 10. Create approval request
    action_type = (
        "REVIEW_DUPLICATE_AND_QUOTATION"
        if duplicate_warning["is_duplicate"]
        else ("APPROVE_QUOTATION_WITH_SHORTFALL" if stock_findings["shortfall"] > 0 else "APPROVE_QUOTATION")
    )
    replenishment_obj = proposed_solutions.get("supplier_replenishment_draft")
    if stock_findings["shortfall"] == 0:
        approval_stock_status = "SUFFICIENT"
    elif stock_findings["available_quantity"] <= 0:
        approval_stock_status = "OUT_OF_STOCK"
    else:
        approval_stock_status = "INSUFFICIENT"

    approval_details = {
        "order_id": order.id,
        "order_number": order.order_number,
        "quotation_id": quotation.id,
        "quotation_number": quotation.quotation_number,
        "customer_id": customer.id,
        "customer_name": customer.name,
        "customer_phone": customer.phone,
        "product_id": product.id,
        "sku": product.sku,
        "product_name": product.name,
        "colour": product.colour,
        "size": product.size,
        "quantity": intent.quantity,
        "unit_price": pricing["unit_price"],
        "subtotal": pricing["subtotal"],
        "discount": pricing["discount"],
        "tax": pricing["tax"],
        "total": pricing["total"],
        "available_quantity": stock_findings["available_quantity"],
        "shortfall": stock_findings["shortfall"],
        "stock_status": approval_stock_status,
        "estimated_delivery_date": delivery_estimate["estimated_delivery_date"],
        "delivery_feasible": delivery_estimate.get("meets_requested_date") is not False,
        "duplicate_warning": duplicate_warning,
        "is_duplicate": bool(duplicate_warning.get("is_duplicate")),
        "duplicate_message": duplicate_warning.get("warning"),
        "proposed_replenishment": replenishment_obj,
        "replenishment_draft": replenishment_obj.get("note") if isinstance(replenishment_obj, dict) else replenishment_obj,
        "source_message": request.message,
    }
    approval = create_approval_request(
        db=db,
        entity_type="QUOTATION",
        entity_id=quotation.id,
        action_type=action_type,
        details=approval_details,
    )

    db.add(
        ActivityLog(
            action="AGENT_INTAKE_PROCESSED",
            description=(
                f"Prepared draft {quotation.quotation_number} for {customer.name}: "
                f"{intent.quantity} x {product.name} (Total ₹{pricing['total']:,.2f}) "
                f"[{ai_mode}]."
            ),
        )
    )
    db.commit()

    quotation_preview = {
        "quotation_id": quotation.id,
        "quotation_number": quotation.quotation_number,
        "order_id": order.id,
        "order_number": order.order_number,
        "status": quotation.status,
        "valid_until": quotation.valid_until.isoformat() if quotation.valid_until else None,
        "items": [
            {
                "product_id": product.id,
                "sku": product.sku,
                "product_name": product.name,
                "quantity": order_item.quantity,
                "unit_price": pricing["unit_price"],
                "line_total": pricing["subtotal"],
            }
        ],
        **pricing,
    }

    approval_request = {
        "id": approval.id,
        "entity_type": approval.entity_type,
        "entity_id": approval.entity_id,
        "action_type": approval.action_type,
        "status": approval.status,
        "created_at": approval.created_at.isoformat(),
    }

    understood_intent = (
        f"{customer.name} wants {intent.quantity} x {product.name} "
        f"({product.colour}, size {product.size})"
        + (f" by {delivery_estimate['requested_delivery_date']}" if delivery_estimate.get("requested_delivery_date") else "")
        + "."
    )

    required_owner_action = (
        "REVIEW_DUPLICATE_AND_APPROVE_IN_APPROVAL_CENTRE"
        if duplicate_warning["is_duplicate"]
        else (
            "APPROVE_PARTIAL_OR_REPLENISHMENT_IN_APPROVAL_CENTRE"
            if stock_findings["shortfall"] > 0
            else "APPROVE_QUOTATION_IN_APPROVAL_CENTRE"
        )
    )

    explanation = (
        f"Matched SKU {product.sku} ({product.name}) at ₹{pricing['unit_price']:,.2f}/unit. "
        f"{proposed_solutions['summary']} "
        f"Draft quotation {quotation.quotation_number} (₹{pricing['total']:,.2f} incl. GST) "
        f"has been queued in the Approval Centre as {approval.status}; no stock has been deducted yet."
    )

    return {
        "understood_intent": understood_intent,
        "extracted_order": intent.model_dump(),
        "customer_context": customer_context,
        "stock_findings": stock_findings,
        "duplicate_warning": duplicate_warning,
        "alternatives": alternatives,
        "proposed_solutions": proposed_solutions,
        "delivery_estimate": delivery_estimate,
        "quotation_preview": quotation_preview,
        "approval_request": approval_request,
        "required_owner_action": required_owner_action,
        "explanation": explanation,
        "clarifying_question": None,
        "ai_mode": ai_mode,
        "ai_warning": ai_warning,
    }
