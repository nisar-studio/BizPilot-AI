"""Pure Python seed constants and QA test prompts for Kaveri Vastra Retail (BizPilot AI).

Contains zero ORM or SQLAlchemy imports so seed fixtures can be imported safely
by database seeders, unit tests, and standalone QA verification scripts.
"""

from __future__ import annotations

SEED_PRODUCTS: list[dict] = [
    {
        "sku": "SHRT-BLU-M",
        "name": "Classic Blue Cotton Shirt",
        "category": "Shirts",
        "colour": "Blue",
        "size": "M",
        "unit_price": 799.0,
        "stock_on_hand": 17,
        "reserved_quantity": 2,
        "supplier_lead_days": 4,
        "active": True,
    },
    {
        "sku": "SHRT-NVY-M",
        "name": "Navy Blue Cotton Shirt",
        "category": "Shirts",
        "colour": "Navy Blue",
        "size": "M",
        "unit_price": 849.0,
        "stock_on_hand": 28,
        "reserved_quantity": 0,
        "supplier_lead_days": 4,
        "active": True,
    },
    {
        "sku": "SHRT-SKY-M",
        "name": "Sky Blue Cotton Shirt",
        "category": "Shirts",
        "colour": "Sky Blue",
        "size": "M",
        "unit_price": 799.0,
        "stock_on_hand": 25,
        "reserved_quantity": 0,
        "supplier_lead_days": 4,
        "active": True,
    },
    {
        "sku": "SHRT-WHT-M",
        "name": "Classic White Cotton Shirt",
        "category": "Shirts",
        "colour": "White",
        "size": "M",
        "unit_price": 749.0,
        "stock_on_hand": 30,
        "reserved_quantity": 0,
        "supplier_lead_days": 3,
        "active": True,
    },
    {
        "sku": "SHRT-BLU-L",
        "name": "Classic Blue Cotton Shirt",
        "category": "Shirts",
        "colour": "Blue",
        "size": "L",
        "unit_price": 799.0,
        "stock_on_hand": 22,
        "reserved_quantity": 0,
        "supplier_lead_days": 4,
        "active": True,
    },
    {
        "sku": "SHRT-BLU-XL",
        "name": "Classic Blue Cotton Shirt",
        "category": "Shirts",
        "colour": "Blue",
        "size": "XL",
        "unit_price": 799.0,
        "stock_on_hand": 0,
        "reserved_quantity": 0,
        "supplier_lead_days": 5,
        "active": True,
    },
    {
        "sku": "KRT-CRM-L",
        "name": "Lucknowi Chikankari Cotton Kurta",
        "category": "Kurtas",
        "colour": "Cream",
        "size": "L",
        "unit_price": 1299.0,
        "stock_on_hand": 6,
        "reserved_quantity": 0,
        "supplier_lead_days": 5,
        "active": True,
    },
    {
        "sku": "TRS-CHR-32",
        "name": "Formal Pleated Cotton Trousers",
        "category": "Trousers",
        "colour": "Charcoal",
        "size": "32",
        "unit_price": 1499.0,
        "stock_on_hand": 5,
        "reserved_quantity": 0,
        "supplier_lead_days": 6,
        "active": True,
    },
    {
        "sku": "TSH-OLV-M",
        "name": "Combed Bio-Wash Polo T-Shirt",
        "category": "T-Shirts",
        "colour": "Olive",
        "size": "M",
        "unit_price": 549.0,
        "stock_on_hand": 0,
        "reserved_quantity": 0,
        "supplier_lead_days": 3,
        "active": True,
    },
    {
        "sku": "SAR-MRN-FS",
        "name": "Kanchipuram Silk Blend Festive Saree",
        "category": "Sarees",
        "colour": "Maroon",
        "size": "Free Size",
        "unit_price": 3499.0,
        "stock_on_hand": 0,
        "reserved_quantity": 0,
        "supplier_lead_days": 7,
        "active": True,
    },
]

SEED_CUSTOMERS: list[dict] = [
    {
        "name": "Ramesh Shetty",
        "phone": "+919845011223",
        "preferred_language": "Kanglish",
    },
    {
        "name": "Priya Nair",
        "phone": "+919845022334",
        "preferred_language": "English",
    },
    {
        "name": "Arjun Deshmukh",
        "phone": "+919845033445",
        "preferred_language": "Hinglish",
    },
    {
        "name": "Meenakshi Textiles",
        "phone": "+919845044556",
        "preferred_language": "Kannada",
    },
]

SEED_RECENT_ORDERS: list[dict] = [
    {
        "customer_name": "Priya Nair",
        "sku": "SHRT-BLU-M",
        "quantity": 2,
        "status": "CONFIRMED",
        "source_message": "Please confirm 2 Classic Blue Cotton Shirts in size M for delivery in 2 days.",
        "hours_ago": 5,
        "delivery_offset_days": 2,
    },
    {
        "customer_name": "Arjun Deshmukh",
        "sku": "SHRT-WHT-M",
        "quantity": 10,
        "status": "DISPATCHED",
        "source_message": "Bhai 10 white cotton shirts size M bhej do aaj ke event ke liye.",
        "hours_ago": 2,
        "delivery_offset_days": 0,
    },
]

QA_TEST_PROMPTS: list[dict] = [
    {
        "test_id": 1,
        "scenario": "Sufficient stock quote for 10 blue shirts (size M)",
        "customer_name": "Ramesh Shetty",
        "message": "Anna, 10 Classic Blue Cotton Shirts size M beku, 3 dinadalli delivery maadi.",
        "language": "Kanglish",
        "expected_outcome": (
            "Matches SHRT-BLU-M (15 available >= 10 requested); creates draft quote/order "
            "for INR 7,990.00 subtotal with no stock reservation yet (stock_on_hand=17, reserved=2)."
        ),
    },
    {
        "test_id": 2,
        "scenario": "Stock shortage (20 requested vs 15 available) with alternatives and replenishment",
        "customer_name": "Meenakshi Textiles",
        "message": "I need 20 blue shirts, size M, by Friday.",
        "language": "English",
        "expected_outcome": (
            "Flags 5-unit shortage on SHRT-BLU-M (15 available vs 20 requested); suggests comparable "
            "size-M alternatives (SHRT-NVY-M: 28, SHRT-SKY-M: 25, SHRT-WHT-M: 30) and 4-day "
            "supplier replenishment timeline."
        ),
    },
    {
        "test_id": 3,
        "scenario": "Duplicate order detection against recent confirmed order",
        "customer_name": "Priya Nair",
        "message": "Please confirm 2 Classic Blue Cotton Shirts in size M for delivery in 2 days.",
        "language": "English",
        "expected_outcome": (
            "Detects potential duplicate against Priya Nair's CONFIRMED SHRT-BLU-M order (qty 2, "
            "5 hours ago); warns operator and prevents accidental double reservation."
        ),
    },
    {
        "test_id": 4,
        "scenario": "Unavailable size suggests in-stock alternatives",
        "customer_name": "Arjun Deshmukh",
        "message": "Bhai, 5 Classic Blue Cotton Shirts size XL mein chahiye urgent.",
        "language": "Hinglish",
        "expected_outcome": (
            "Detects SHRT-BLU-XL has 0 stock; suggests in-stock Blue Shirt sizes "
            "(SHRT-BLU-M: 15 available, SHRT-BLU-L: 22 available) and notes 5-day replenishment lead time."
        ),
    },
    {
        "test_id": 5,
        "scenario": "Too-early delivery date returns realistic non-guaranteed estimate",
        "customer_name": "Ramesh Shetty",
        "message": "ತುರ್ತಾಗಿ ನಾಳೆ ಬೆಳಗ್ಗೆಯೊಳಗೆ M ಸೈಜ್‌ನಲ್ಲಿ 20 ನೀಲಿ ಶರ್ಟ್‌ಗಳು ಬೇಕು.",
        "language": "Kannada",
        "expected_outcome": (
            "Flags requested next-day delivery as infeasible due to 5-unit shortfall and 4-day "
            "supplier lead time; proposes realistic estimated delivery date (>= 4 days out) with "
            "estimate disclaimer."
        ),
    },
    {
        "test_id": 6,
        "scenario": "Owner rejects pending quote with zero stock change",
        "customer_name": "Meenakshi Textiles",
        "message": "Please prepare a quote for 5 Classic Blue Cotton Shirts in size L.",
        "language": "English",
        "expected_outcome": (
            "Creates draft quote for SHRT-BLU-L; upon owner rejection, order transitions to "
            "REJECTED with zero change to stock_on_hand (22) or reserved_quantity (0)."
        ),
    },
    {
        "test_id": 7,
        "scenario": "Customer confirms approved quote and reserves stock",
        "customer_name": "Ramesh Shetty",
        "message": "Quote approve aagide, confirm 10 Classic Blue Cotton Shirts size M order.",
        "language": "Kanglish",
        "expected_outcome": (
            "Approved SHRT-BLU-M quote transitions to CONFIRMED; reserved_quantity increases "
            "from 2 to 12, available drops from 15 to 5, stock_on_hand stays 17, and "
            "InventoryMovement (RESERVE) is recorded."
        ),
    },
    {
        "test_id": 8,
        "scenario": "Owner dispatches confirmed order reducing physical stock and releasing reservation",
        "customer_name": "Ramesh Shetty",
        "message": "Order dispatched for 10 Classic Blue Cotton Shirts size M — mark as shipped.",
        "language": "English",
        "expected_outcome": (
            "Order transitions from CONFIRMED to DISPATCHED; stock_on_hand drops from 17 to 7, "
            "reserved_quantity drops from 12 to 2 (releasing 10 units), available stays 5, and "
            "InventoryMovement (DISPATCH, -10) is logged."
        ),
    },
]
