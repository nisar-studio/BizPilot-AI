"""ReportLab quotation PDF generator for Kaveri Vastra Retail (BizPilot AI)."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from io import BytesIO
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

NAVY = colors.HexColor("#0F172A")
SLATE_DARK = colors.HexColor("#1E293B")
SLATE_TEXT = colors.HexColor("#334155")
SLATE_MUTED = colors.HexColor("#64748B")
BORDER_GRAY = colors.HexColor("#CBD5E1")
SURFACE_LIGHT = colors.HexColor("#F8FAFC")
SURFACE_HEADER = colors.HexColor("#F1F5F9")
ACCENT_SOFT = colors.HexColor("#DBEAFE")

CONTENT_WIDTH = 180 * mm  # A4 width (210mm) minus 15mm left & right margins


def _safe_text(value: Any, default: str = "-") -> str:
    """Convert a value to XML-escaped string for safe ReportLab Paragraph rendering."""
    if value is None:
        return escape(default)
    text = str(value).strip()
    return escape(text if text else default)


def _format_date_value(value: Any) -> str:
    """Format date/datetime objects or string values cleanly."""
    if value is None or value == "":
        return "-"
    if isinstance(value, (datetime, date)):
        return value.strftime("%d %b %Y")
    return str(value).strip()


def _to_decimal(value: Any) -> Decimal:
    """Safely parse numeric input into Decimal rounded to 2 decimal places."""
    if value is None or value == "":
        return Decimal("0.00")
    try:
        dec = Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError):
        return Decimal("0.00")
    return dec.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _format_inr(amount: Any) -> str:
    """Format a numeric amount in Indian numbering system with INR prefix.

    Uses 'INR ' rather than the Unicode Rupee symbol because built-in PDF
    Type1 fonts (Helvetica) do not include the U+20B9 glyph.
    """
    dec = _to_decimal(amount)
    sign = "-" if dec < 0 else ""
    abs_dec = abs(dec)
    int_str, frac_str = f"{abs_dec:.2f}".split(".")

    if len(int_str) <= 3:
        grouped = int_str
    else:
        last_three = int_str[-3:]
        leading = int_str[:-3]
        pairs = []
        while leading:
            pairs.append(leading[-2:])
            leading = leading[:-2]
        grouped = ",".join(reversed(pairs)) + "," + last_three

    return f"{sign}INR {grouped}.{frac_str}"


def _build_styles() -> dict[str, ParagraphStyle]:
    """Create reusable ReportLab paragraph styles for the quotation PDF."""
    base = getSampleStyleSheet()
    return {
        "header_brand": ParagraphStyle(
            "HeaderBrand",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=15,
            leading=19,
            textColor=colors.white,
            alignment=TA_LEFT,
        ),
        "header_sub": ParagraphStyle(
            "HeaderSub",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=12,
            textColor=colors.HexColor("#E2E8F0"),
            alignment=TA_LEFT,
        ),
        "header_title": ParagraphStyle(
            "HeaderTitle",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=16,
            leading=20,
            textColor=colors.white,
            alignment=TA_RIGHT,
        ),
        "header_meta": ParagraphStyle(
            "HeaderMeta",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=12,
            textColor=colors.HexColor("#E2E8F0"),
            alignment=TA_RIGHT,
        ),
        "card_heading": ParagraphStyle(
            "CardHeading",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=11,
            textColor=NAVY,
            alignment=TA_LEFT,
        ),
        "label": ParagraphStyle(
            "Label",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=11.5,
            textColor=SLATE_MUTED,
            alignment=TA_LEFT,
        ),
        "value": ParagraphStyle(
            "Value",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=11.5,
            textColor=SLATE_DARK,
            alignment=TA_LEFT,
        ),
        "value_bold": ParagraphStyle(
            "ValueBold",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=11.5,
            textColor=NAVY,
            alignment=TA_LEFT,
        ),
        "tbl_head": ParagraphStyle(
            "TblHead",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=colors.white,
            alignment=TA_LEFT,
        ),
        "tbl_head_center": ParagraphStyle(
            "TblHeadCenter",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=colors.white,
            alignment=TA_CENTER,
        ),
        "tbl_head_right": ParagraphStyle(
            "TblHeadRight",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=colors.white,
            alignment=TA_RIGHT,
        ),
        "tbl_cell": ParagraphStyle(
            "TblCell",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8,
            leading=10.5,
            textColor=SLATE_DARK,
            alignment=TA_LEFT,
        ),
        "tbl_cell_center": ParagraphStyle(
            "TblCellCenter",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8,
            leading=10.5,
            textColor=SLATE_DARK,
            alignment=TA_CENTER,
        ),
        "tbl_cell_right": ParagraphStyle(
            "TblCellRight",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8,
            leading=10.5,
            textColor=SLATE_DARK,
            alignment=TA_RIGHT,
        ),
        "total_label": ParagraphStyle(
            "TotalLabel",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=11,
            textColor=SLATE_DARK,
            alignment=TA_LEFT,
        ),
        "total_value": ParagraphStyle(
            "TotalValue",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=11,
            textColor=SLATE_DARK,
            alignment=TA_RIGHT,
        ),
        "grand_label": ParagraphStyle(
            "GrandLabel",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9.5,
            leading=12,
            textColor=colors.white,
            alignment=TA_LEFT,
        ),
        "grand_value": ParagraphStyle(
            "GrandValue",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9.5,
            leading=12,
            textColor=colors.white,
            alignment=TA_RIGHT,
        ),
        "disclaimer_title": ParagraphStyle(
            "DisclaimerTitle",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=11,
            textColor=NAVY,
            alignment=TA_LEFT,
        ),
        "disclaimer_body": ParagraphStyle(
            "DisclaimerBody",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=7.8,
            leading=10.8,
            textColor=SLATE_TEXT,
            alignment=TA_LEFT,
        ),
    }


def _build_header_banner(data: dict[str, Any], styles: dict[str, ParagraphStyle]) -> Table:
    """Build the top navy header banner with business and quotation summary."""
    left_block = [
        Paragraph(_safe_text(data.get("business_name"), "Kaveri Vastra Retail"), styles["header_brand"]),
        Spacer(1, 1.5 * mm),
        Paragraph(_safe_text(data.get("business_address"), "-"), styles["header_sub"]),
        Paragraph(f"<b>GSTIN:</b> {_safe_text(data.get('business_gstin'), '-')}", styles["header_sub"]),
    ]
    right_block = [
        Paragraph("QUOTATION", styles["header_title"]),
        Spacer(1, 1.5 * mm),
        Paragraph(
            f"<b>Quotation No:</b> {_safe_text(data.get('quotation_number'), '-')}",
            styles["header_meta"],
        ),
        Paragraph(
            f"<b>Status:</b> {_safe_text(data.get('status'), 'DRAFT')}",
            styles["header_meta"],
        ),
    ]

    banner = Table(
        [[left_block, right_block]],
        colWidths=[112 * mm, 68 * mm],
    )
    banner.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 12),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 12),
                ("BOX", (0, 0), (-1, -1), 0.75, NAVY),
            ]
        )
    )
    return banner


def _build_metadata_section(data: dict[str, Any], styles: dict[str, ParagraphStyle]) -> Table:
    """Build side-by-side customer and quotation metadata cards with crisp borders."""
    customer_rows = [
        [Paragraph("CUSTOMER DETAILS", styles["card_heading"]), ""],
        [Paragraph("Customer Name", styles["label"]), Paragraph(_safe_text(data.get("customer_name")), styles["value_bold"])],
        [Paragraph("Phone", styles["label"]), Paragraph(_safe_text(data.get("customer_phone")), styles["value"])],
    ]
    customer_card = Table(customer_rows, colWidths=[28 * mm, 58 * mm])
    customer_card.setStyle(
        TableStyle(
            [
                ("SPAN", (0, 0), (1, 0)),
                ("BACKGROUND", (0, 0), (1, 0), SURFACE_HEADER),
                ("LINEBELOW", (0, 0), (1, 0), 0.6, BORDER_GRAY),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER_GRAY),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )

    detail_rows = [
        [Paragraph("QUOTATION &amp; ORDER DETAILS", styles["card_heading"]), ""],
        [Paragraph("Quotation No", styles["label"]), Paragraph(_safe_text(data.get("quotation_number")), styles["value_bold"])],
        [Paragraph("Order No", styles["label"]), Paragraph(_safe_text(data.get("order_number")), styles["value_bold"])],
        [Paragraph("Status", styles["label"]), Paragraph(_safe_text(data.get("status")), styles["value_bold"])],
        [Paragraph("Created Date", styles["label"]), Paragraph(_safe_text(_format_date_value(data.get("created_date"))), styles["value"])],
        [Paragraph("Valid Until", styles["label"]), Paragraph(_safe_text(_format_date_value(data.get("valid_until"))), styles["value"])],
        [
            Paragraph("Est. Delivery", styles["label"]),
            Paragraph(_safe_text(_format_date_value(data.get("estimated_delivery_date"))), styles["value_bold"]),
        ],
    ]
    detail_card = Table(detail_rows, colWidths=[31 * mm, 59 * mm])
    detail_card.setStyle(
        TableStyle(
            [
                ("SPAN", (0, 0), (1, 0)),
                ("BACKGROUND", (0, 0), (1, 0), SURFACE_HEADER),
                ("LINEBELOW", (0, 0), (1, 0), 0.6, BORDER_GRAY),
                ("LINEBELOW", (0, 1), (-1, -2), 0.35, colors.HexColor("#E2E8F0")),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER_GRAY),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )

    wrapper = Table(
        [[customer_card, "", detail_card]],
        colWidths=[86 * mm, 4 * mm, 90 * mm],
    )
    wrapper.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    return wrapper


def _build_items_table(items: list[dict[str, Any]], styles: dict[str, ParagraphStyle]) -> Table:
    """Build the line-items table with crisp borders and INR pricing."""
    headers = [
        Paragraph("#", styles["tbl_head_center"]),
        Paragraph("SKU", styles["tbl_head"]),
        Paragraph("Item Name", styles["tbl_head"]),
        Paragraph("Colour", styles["tbl_head"]),
        Paragraph("Size", styles["tbl_head_center"]),
        Paragraph("Qty", styles["tbl_head_right"]),
        Paragraph("Unit Price", styles["tbl_head_right"]),
        Paragraph("Line Total", styles["tbl_head_right"]),
    ]
    rows: list[list[Any]] = [headers]

    if not items:
        rows.append(
            [
                Paragraph("No items included in this quotation.", styles["tbl_cell"]),
                "",
                "",
                "",
                "",
                "",
                "",
                "",
            ]
        )
    else:
        for idx, item in enumerate(items, start=1):
            rows.append(
                [
                    Paragraph(str(idx), styles["tbl_cell_center"]),
                    Paragraph(_safe_text(item.get("sku")), styles["tbl_cell"]),
                    Paragraph(_safe_text(item.get("name")), styles["tbl_cell"]),
                    Paragraph(_safe_text(item.get("colour")), styles["tbl_cell"]),
                    Paragraph(_safe_text(item.get("size")), styles["tbl_cell_center"]),
                    Paragraph(_safe_text(item.get("quantity", 0), "0"), styles["tbl_cell_right"]),
                    Paragraph(_safe_text(_format_inr(item.get("unit_price", 0))), styles["tbl_cell_right"]),
                    Paragraph(_safe_text(_format_inr(item.get("line_total", 0))), styles["tbl_cell_right"]),
                ]
            )

    col_widths = [8 * mm, 26 * mm, 52 * mm, 20 * mm, 14 * mm, 12 * mm, 24 * mm, 24 * mm]
    table = Table(rows, colWidths=col_widths, repeatRows=1)

    style_cmds: list[tuple[Any, ...]] = [
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GRAY),
        ("BOX", (0, 0), (-1, -1), 0.75, NAVY),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]

    if not items:
        style_cmds.append(("SPAN", (0, 1), (-1, 1)))
    else:
        for row_idx in range(1, len(rows)):
            if row_idx % 2 == 0:
                style_cmds.append(("BACKGROUND", (0, row_idx), (-1, row_idx), SURFACE_LIGHT))

    table.setStyle(TableStyle(style_cmds))
    return table


def _build_totals_section(data: dict[str, Any], styles: dict[str, ParagraphStyle]) -> Table:
    """Build the right-aligned quotation totals summary table."""
    discount_val = _to_decimal(data.get("discount", 0))
    discount_str = f"- {_format_inr(discount_val)}" if discount_val > 0 else _format_inr(0)

    summary_rows = [
        [
            Paragraph("Subtotal", styles["total_label"]),
            Paragraph(_safe_text(_format_inr(data.get("subtotal", 0))), styles["total_value"]),
        ],
        [
            Paragraph("Discount", styles["total_label"]),
            Paragraph(_safe_text(discount_str), styles["total_value"]),
        ],
        [
            Paragraph("Tax (GST)", styles["total_label"]),
            Paragraph(_safe_text(_format_inr(data.get("tax", 0))), styles["total_value"]),
        ],
        [
            Paragraph("Grand Total", styles["grand_label"]),
            Paragraph(_safe_text(_format_inr(data.get("total", 0))), styles["grand_value"]),
        ],
    ]
    summary_table = Table(summary_rows, colWidths=[34 * mm, 40 * mm])
    summary_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -2), 0.5, BORDER_GRAY),
                ("BOX", (0, 0), (-1, -1), 0.75, NAVY),
                ("BACKGROUND", (0, -1), (-1, -1), NAVY),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )

    wrapper = Table([["", summary_table]], colWidths=[106 * mm, 74 * mm])
    wrapper.setStyle(
        TableStyle(
            [
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    return wrapper


def _build_disclaimer_box(styles: dict[str, ParagraphStyle]) -> Table:
    """Build the footer disclaimer clearly stating delivery and reservation rules."""
    content = [
        Paragraph("IMPORTANT TERMS &amp; DISCLAIMER", styles["disclaimer_title"]),
        Spacer(1, 1.5 * mm),
        Paragraph(
            "1. <b>Estimated Delivery Only:</b> All delivery dates shown on this quotation "
            "(including the Estimated Delivery Date) are estimates only and are not guaranteed. "
            "Final dispatch timelines depend on supplier lead times, quality checks, and courier schedules.",
            styles["disclaimer_body"],
        ),
        Spacer(1, 1 * mm),
        Paragraph(
            "2. <b>Stock Reservation Policy:</b> Issuing this quotation does not allocate or reserve "
            "inventory. Stock is reserved only upon explicit customer confirmation of an approved "
            "quotation/order, subject to real-time availability at the time of confirmation.",
            styles["disclaimer_body"],
        ),
        Spacer(1, 1 * mm),
        Paragraph(
            "3. <b>Quotation Validity:</b> Quoted unit prices and GST calculations apply until the "
            "Valid Until date listed above.",
            styles["disclaimer_body"],
        ),
    ]

    box = Table([[content]], colWidths=[CONTENT_WIDTH])
    box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), SURFACE_LIGHT),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER_GRAY),
                ("LINEBEFORE", (0, 0), (0, -1), 2.5, NAVY),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    return box


def generate_quotation_pdf(data: dict) -> bytes:
    """Generate an A4 quotation PDF for Kaveri Vastra Retail and return raw PDF bytes.

    Expected keys in ``data``:
        business_name, business_address, business_gstin, quotation_number,
        order_number, status, created_date, valid_until, estimated_delivery_date,
        customer_name, customer_phone, items (list of dicts with sku, name,
        colour, size, quantity, unit_price, line_total), subtotal, discount,
        tax, total.
    """
    buffer = BytesIO()
    styles = _build_styles()

    business_label = str(data.get("business_name") or "Kaveri Vastra Retail")
    quotation_label = str(data.get("quotation_number") or "-")

    def _draw_page_footer(canvas: Any, doc_obj: SimpleDocTemplate) -> None:
        canvas.saveState()
        canvas.setStrokeColor(BORDER_GRAY)
        canvas.setLineWidth(0.5)
        canvas.line(15 * mm, 13 * mm, A4[0] - 15 * mm, 13 * mm)

        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(SLATE_MUTED)
        canvas.drawString(15 * mm, 9 * mm, f"{business_label}  |  Quotation {quotation_label}")
        canvas.drawRightString(A4[0] - 15 * mm, 9 * mm, f"Page {doc_obj.page}")
        canvas.restoreState()

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=15 * mm,
        bottomMargin=18 * mm,
        title=f"Quotation {quotation_label}",
        author=business_label,
    )

    items = data.get("items") or []
    story = [
        _build_header_banner(data, styles),
        Spacer(1, 5 * mm),
        _build_metadata_section(data, styles),
        Spacer(1, 6 * mm),
        _build_items_table(items, styles),
        Spacer(1, 5 * mm),
        _build_totals_section(data, styles),
        Spacer(1, 7 * mm),
        _build_disclaimer_box(styles),
    ]

    doc.build(story, onFirstPage=_draw_page_footer, onLaterPages=_draw_page_footer)
    return buffer.getvalue()


if __name__ == "__main__":
    sample_data = {
        "business_name": "Kaveri Vastra Retail",
        "business_address": "42 Commercial Street, Shivajinagar, Bengaluru, Karnataka 560001",
        "business_gstin": "29AABCK4821M1Z7",
        "quotation_number": "QT-2026-0104",
        "order_number": "ORD-2026-0104",
        "status": "APPROVED",
        "created_date": "04 Dec 2026",
        "valid_until": "11 Dec 2026",
        "estimated_delivery_date": "08 Dec 2026",
        "customer_name": "Ramesh Shetty",
        "customer_phone": "+919845011223",
        "items": [
            {
                "sku": "SHRT-BLU-M",
                "name": "Classic Blue Cotton Shirt",
                "colour": "Blue",
                "size": "M",
                "quantity": 10,
                "unit_price": 799.0,
                "line_total": 7990.0,
            },
            {
                "sku": "KRT-CRM-L",
                "name": "Lucknowi Chikankari Cotton Kurta",
                "colour": "Cream",
                "size": "L",
                "quantity": 2,
                "unit_price": 1299.0,
                "line_total": 2598.0,
            },
        ],
        "subtotal": 10588.0,
        "discount": 500.0,
        "tax": 504.4,
        "total": 10592.4,
    }

    pdf_bytes = generate_quotation_pdf(sample_data)
    assert pdf_bytes.startswith(b"%PDF"), "Generated output is not a valid PDF"

    output_path = Path("sample_quote.pdf")
    output_path.write_bytes(pdf_bytes)
    print(f"Generated {output_path.resolve()} ({len(pdf_bytes)} bytes)")
