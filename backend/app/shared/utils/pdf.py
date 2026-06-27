from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, HRFlowable
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
import io
from datetime import datetime


def generate_invoice_pdf(invoice_data: dict, org_data: dict) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=20 * mm,
        leftMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
    )

    styles = getSampleStyleSheet()
    elements = []

    title_style = ParagraphStyle(
        "Title", parent=styles["Normal"], fontSize=24, fontName="Helvetica-Bold", textColor=colors.HexColor("#1e40af")
    )
    header_style = ParagraphStyle("Header", parent=styles["Normal"], fontSize=10, fontName="Helvetica-Bold")
    normal_style = ParagraphStyle("Normal2", parent=styles["Normal"], fontSize=9)
    ParagraphStyle("Right", parent=styles["Normal"], fontSize=9, alignment=TA_RIGHT)
    small_style = ParagraphStyle("Small", parent=styles["Normal"], fontSize=8, textColor=colors.grey)

    header_data = [
        [
            Paragraph(f"<b>{org_data.get('name', 'Company Name')}</b>", title_style),
            Paragraph(
                "TAX INVOICE",
                ParagraphStyle(
                    "Inv",
                    parent=styles["Normal"],
                    fontSize=18,
                    fontName="Helvetica-Bold",
                    alignment=TA_RIGHT,
                    textColor=colors.HexColor("#1e40af"),
                ),
            ),
        ]
    ]
    header_table = Table(header_data, colWidths=[95 * mm, 75 * mm])
    header_table.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
    elements.append(header_table)

    elements.append(Spacer(1, 3 * mm))
    elements.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#1e40af")))
    elements.append(Spacer(1, 5 * mm))

    org_address = f"{org_data.get('address', '')}, {org_data.get('city', '')}"
    org_info = [
        [
            Paragraph(
                f"{org_address}<br/>NTN: {org_data.get('tax_number', 'N/A')}<br/>Tel: {org_data.get('phone', '')}",
                small_style,
            ),
            Paragraph(
                f"<b>Invoice #:</b> {invoice_data.get('number', '')}<br/>"
                f"<b>Date:</b> {invoice_data.get('invoice_date', '')}<br/>"
                f"<b>Due Date:</b> {invoice_data.get('due_date', '')}",
                ParagraphStyle("Right2", parent=styles["Normal"], fontSize=9, alignment=TA_RIGHT),
            ),
        ]
    ]
    org_info_table = Table(org_info, colWidths=[95 * mm, 75 * mm])
    elements.append(org_info_table)
    elements.append(Spacer(1, 5 * mm))

    bill_to_data = [
        [Paragraph("<b>Bill To:</b>", header_style)],
        [Paragraph(invoice_data.get("customer_name", ""), normal_style)],
        [Paragraph(invoice_data.get("customer_address", ""), small_style)],
        [Paragraph(f"NTN: {invoice_data.get('customer_ntn', 'N/A')}", small_style)],
    ]
    bill_box = Table(bill_to_data, colWidths=[170 * mm])
    bill_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f0f4ff")),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(bill_box)
    elements.append(Spacer(1, 5 * mm))

    item_headers = ["#", "Description", "Qty", "Unit Price", "Discount", "Tax", "Amount"]
    item_data = [item_headers]

    for i, item in enumerate(invoice_data.get("items", []), 1):
        item_data.append(
            [
                str(i),
                item.get("description", ""),
                f"{item.get('quantity', 0):.2f}",
                f"PKR {item.get('unit_price', 0):,.2f}",
                f"{item.get('discount_percent', 0):.1f}%",
                f"{item.get('tax_percent', 0):.1f}%",
                f"PKR {item.get('line_total', 0):,.2f}",
            ]
        )

    items_table = Table(
        item_data,
        colWidths=[8 * mm, 60 * mm, 20 * mm, 25 * mm, 20 * mm, 15 * mm, 27 * mm],
    )
    items_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e40af")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#e2e8f0")),
                ("PADDING", (0, 0), (-1, -1), 4),
                ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
            ]
        )
    )
    elements.append(items_table)
    elements.append(Spacer(1, 5 * mm))

    totals_data = [
        ["", "Subtotal:", f"PKR {invoice_data.get('subtotal', 0):,.2f}"],
        ["", "Discount:", f"PKR {invoice_data.get('discount_amount', 0):,.2f}"],
        ["", "Tax (GST):", f"PKR {invoice_data.get('tax_amount', 0):,.2f}"],
        ["", "Freight:", f"PKR {invoice_data.get('freight_charges', 0):,.2f}"],
        ["", "TOTAL:", f"PKR {invoice_data.get('total_amount', 0):,.2f}"],
        ["", "Paid:", f"PKR {invoice_data.get('paid_amount', 0):,.2f}"],
        ["", "Balance Due:", f"PKR {invoice_data.get('balance_due', 0):,.2f}"],
    ]

    totals_table = Table(totals_data, colWidths=[100 * mm, 35 * mm, 35 * mm])
    totals_table.setStyle(
        TableStyle(
            [
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("FONTNAME", (1, 4), (2, 4), "Helvetica-Bold"),
                ("FONTSIZE", (1, 4), (2, 4), 11),
                ("FONTNAME", (1, 6), (2, 6), "Helvetica-Bold"),
                ("TEXTCOLOR", (1, 6), (2, 6), colors.HexColor("#dc2626")),
                ("LINEABOVE", (1, 4), (2, 4), 1, colors.HexColor("#1e40af")),
                ("LINEABOVE", (1, 6), (2, 6), 0.5, colors.grey),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    elements.append(totals_table)

    elements.append(Spacer(1, 8 * mm))
    elements.append(HRFlowable(width="100%", thickness=0.5, color=colors.grey))
    elements.append(Spacer(1, 3 * mm))

    if invoice_data.get("notes"):
        elements.append(Paragraph(f"<b>Notes:</b> {invoice_data['notes']}", small_style))
        elements.append(Spacer(1, 2 * mm))

    elements.append(
        Paragraph(
            "Thank you for your business!",
            ParagraphStyle("Thanks", parent=styles["Normal"], fontSize=9, alignment=TA_CENTER, textColor=colors.grey),
        )
    )

    doc.build(elements)
    return buffer.getvalue()


def generate_stock_report_pdf(stock_data: dict, org_name: str) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, rightMargin=20 * mm, leftMargin=20 * mm, topMargin=20 * mm, bottomMargin=20 * mm
    )
    styles = getSampleStyleSheet()
    elements = []

    elements.append(
        Paragraph(
            f"<b>{org_name}</b>",
            ParagraphStyle("Title", parent=styles["Normal"], fontSize=18, fontName="Helvetica-Bold"),
        )
    )
    elements.append(
        Paragraph(
            "Stock Valuation Report", ParagraphStyle("Sub", parent=styles["Normal"], fontSize=12, textColor=colors.grey)
        )
    )
    elements.append(
        Paragraph(
            f"Generated: {datetime.now().strftime('%d %b %Y %H:%M')}",
            ParagraphStyle("Date", parent=styles["Normal"], fontSize=9, textColor=colors.grey),
        )
    )
    elements.append(Spacer(1, 5 * mm))

    headers = ["Product", "SKU", "Qty on Hand", "Avg Cost", "Total Value"]
    data = [headers]

    for item in stock_data.get("items", []):
        data.append(
            [
                item.get("product_name", ""),
                item.get("sku", ""),
                f"{item.get('qty_on_hand', 0):,.2f}",
                f"PKR {item.get('average_cost', 0):,.2f}",
                f"PKR {item.get('value', 0):,.2f}",
            ]
        )

    data.append(["", "", "", "TOTAL", f"PKR {stock_data.get('total_stock_value', 0):,.2f}"])

    table = Table(data, colWidths=[60 * mm, 25 * mm, 25 * mm, 30 * mm, 30 * mm])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e40af")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -2), [colors.white, colors.HexColor("#f8fafc")]),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#f0f4ff")),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#e2e8f0")),
                ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(table)

    doc.build(elements)
    return buffer.getvalue()
