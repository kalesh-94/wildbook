"""Invoice generation as a PDF using reportlab (pure-Python, no system deps)."""
import io

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.models.order import Order

_BRAND = colors.HexColor("#1d2a24")
_GOLD = colors.HexColor("#c8a951")


def generate_invoice_pdf(order: Order) -> bytes:
    """Render an invoice for the given order and return PDF bytes."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        topMargin=20 * mm, bottomMargin=20 * mm,
        leftMargin=18 * mm, rightMargin=18 * mm,
    )
    styles = getSampleStyleSheet()
    title = styles["Title"]
    title.textColor = _BRAND
    normal = styles["Normal"]

    elements = [
        Paragraph("When You Die, Your Stories Die With You", title),
        Paragraph("Tax Invoice", styles["Heading2"]),
        Spacer(1, 8),
        Paragraph(f"<b>Invoice / Order No:</b> {order.order_number}", normal),
        Paragraph(f"<b>Date:</b> {order.created_at:%d %b %Y, %H:%M}", normal),
        Paragraph(f"<b>Status:</b> {order.status.value}", normal),
        Spacer(1, 10),
        Paragraph("<b>Billed To</b>", styles["Heading4"]),
        Paragraph(order.customer_name, normal),
        Paragraph(order.customer_email, normal),
        Paragraph(order.customer_phone, normal),
        Paragraph(f"{order.address}, {order.city}, {order.state} - {order.pincode}", normal),
        Spacer(1, 14),
    ]

    data = [["Item", "Unit Price (₹)", "Qty", "Line Total (₹)"]]
    for item in order.items:
        data.append([
            item.title,
            f"{item.unit_price:,}",
            str(item.quantity),
            f"{item.line_total:,}",
        ])
    data.append(["", "", "Subtotal", f"{order.subtotal:,}"])
    data.append(["", "", "Shipping", f"{order.shipping_fee:,}"])
    data.append(["", "", "Total", f"{order.total_amount:,}"])

    table = Table(data, colWidths=[80 * mm, 35 * mm, 20 * mm, 35 * mm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), _BRAND),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -4), 0.4, colors.lightgrey),
        ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
        ("LINEABOVE", (2, -1), (-1, -1), 0.8, _GOLD),
        ("FONTNAME", (2, -1), (-1, -1), "Helvetica-Bold"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    elements.append(table)
    elements.append(Spacer(1, 18))
    elements.append(Paragraph("Thank you for supporting wildlife conservation.", normal))

    doc.build(elements)
    return buf.getvalue()
