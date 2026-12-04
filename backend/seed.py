from datetime import timedelta
import json

from sqlalchemy.orm import Session

from app.agents.tools import calculate_quotation
from app.data.seed_data import SEED_CUSTOMERS, SEED_PRODUCTS, SEED_RECENT_ORDERS
from app.database import Base, SessionLocal, engine, utcnow
from app.models.models import (
    ActivityLog,
    Approval,
    Customer,
    InventoryMovement,
    Order,
    OrderItem,
    Product,
    Quotation,
)


def seed_database(db: Session) -> dict:
    """Idempotently populate database with products, customers, recent orders, quotations, and movements."""
    Base.metadata.create_all(bind=engine)

    products_created = 0
    customers_created = 0
    orders_created = 0

    # 1. Seed Products
    for item in SEED_PRODUCTS:
        existing = db.query(Product).filter(Product.sku == item["sku"]).first()
        if existing:
            continue
        product = Product(
            sku=item["sku"],
            name=item["name"],
            category=item["category"],
            colour=item["colour"],
            size=item["size"],
            unit_price=float(item["unit_price"]),
            stock_on_hand=int(item.get("stock_on_hand", 0)),
            reserved_quantity=int(item.get("reserved_quantity", 0)),
            supplier_lead_days=int(item.get("supplier_lead_days", 3)),
            active=bool(item.get("active", True)),
        )
        db.add(product)
        db.flush()
        if product.stock_on_hand > 0:
            db.add(
                InventoryMovement(
                    product_id=product.id,
                    movement_type="RESTOCK",
                    quantity=product.stock_on_hand,
                    reference_id=f"SEED-INIT-{product.sku}",
                )
            )
        products_created += 1

    # 2. Seed Customers
    for cust in SEED_CUSTOMERS:
        existing = None
        if cust.get("phone"):
            existing = db.query(Customer).filter(Customer.phone == cust["phone"]).first()
        if existing is None:
            existing = db.query(Customer).filter(Customer.name == cust["name"]).first()
        if existing:
            continue
        db.add(
            Customer(
                name=cust["name"],
                phone=cust.get("phone"),
                preferred_language=cust.get("preferred_language", "en"),
            )
        )
        customers_created += 1

    db.flush()

    # 3. Seed Recent Orders + Quotations + Approvals + Inventory Movements
    now = utcnow()
    for idx, ord_data in enumerate(SEED_RECENT_ORDERS, start=1):
        seed_order_num = f"ORD-SEED-{idx:03d}"
        if db.query(Order).filter(Order.order_number == seed_order_num).first():
            continue

        customer = (
            db.query(Customer)
            .filter(Customer.name == ord_data["customer_name"])
            .first()
        )
        if not customer:
            customer = Customer(name=ord_data["customer_name"], preferred_language="en")
            db.add(customer)
            db.flush()
            customers_created += 1

        product = db.query(Product).filter(Product.sku == ord_data["sku"]).first()
        if not product:
            continue

        qty = int(ord_data["quantity"])
        status = str(ord_data["status"]).upper()
        created_at = now - timedelta(hours=float(ord_data.get("hours_ago", 0)))
        delivery_date = (
            created_at + timedelta(days=int(ord_data.get("delivery_offset_days", 2)))
        ).date()

        order = Order(
            customer_id=customer.id,
            order_number=seed_order_num,
            status=status,
            requested_delivery_date=delivery_date,
            estimated_delivery_date=delivery_date,
            source_message=ord_data.get("source_message", ""),
            created_at=created_at,
        )
        db.add(order)
        db.flush()

        db.add(
            OrderItem(
                order_id=order.id,
                product_id=product.id,
                quantity=qty,
                unit_price=float(product.unit_price),
            )
        )

        pricing = calculate_quotation(float(product.unit_price), qty)
        if status == "PENDING_APPROVAL":
            qtn_status = "PENDING_APPROVAL"
        elif status == "APPROVED":
            qtn_status = "APPROVED"
        elif status in ("CONFIRMED", "DISPATCHED"):
            qtn_status = "SENT"
        elif status == "REJECTED":
            qtn_status = "REJECTED"
        else:
            qtn_status = "PENDING_APPROVAL"

        quotation = Quotation(
            order_id=order.id,
            quotation_number=f"QTN-SEED-{idx:03d}",
            subtotal=pricing["subtotal"],
            discount=pricing["discount"],
            tax=pricing["tax"],
            total=pricing["total"],
            status=qtn_status,
            valid_until=(created_at + timedelta(days=7)).date(),
            created_at=created_at,
        )
        db.add(quotation)
        db.flush()

        if status == "PENDING_APPROVAL":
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
                "quantity": qty,
                "unit_price": pricing["unit_price"],
                "subtotal": pricing["subtotal"],
                "discount": pricing["discount"],
                "tax": pricing["tax"],
                "total": pricing["total"],
                "available_quantity": product.available_quantity,
                "shortfall": max(0, qty - product.available_quantity),
                "estimated_delivery_date": delivery_date.isoformat(),
                "source_message": order.source_message,
            }
            db.add(
                Approval(
                    entity_type="QUOTATION",
                    entity_id=quotation.id,
                    action_type="APPROVE_QUOTATION",
                    status="PENDING",
                    details=json.dumps(approval_details),
                    created_at=created_at,
                )
            )
        elif status == "CONFIRMED":
            if product.available_quantity >= qty and product.reserved_quantity == 0:
                product.reserved_quantity += qty
            db.add(
                InventoryMovement(
                    product_id=product.id,
                    movement_type="RESERVE",
                    quantity=qty,
                    reference_id=order.order_number,
                    created_at=created_at,
                )
            )
        elif status == "DISPATCHED":
            db.add(
                InventoryMovement(
                    product_id=product.id,
                    movement_type="DISPATCH",
                    quantity=qty,
                    reference_id=order.order_number,
                    created_at=created_at,
                )
            )

        orders_created += 1

    if products_created or customers_created or orders_created:
        db.add(
            ActivityLog(
                action="SEED_INITIALIZED",
                description=(
                    f"Seeded {products_created} products, {customers_created} customers, "
                    f"and {orders_created} recent orders."
                ),
            )
        )

    db.commit()
    return {
        "products_created": products_created,
        "customers_created": customers_created,
        "orders_created": orders_created,
    }


def main():
    db = SessionLocal()
    try:
        summary = seed_database(db)
        print(f"Seed complete: {summary}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
