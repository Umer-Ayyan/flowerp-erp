from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, text
import uuid


PREFIXES = {
    "purchase_order": "PO",
    "goods_receipt": "GRN",
    "sales_order": "SO",
    "invoice": "INV",
    "credit_note": "CN",
    "debit_note": "DN",
    "payment": "PAY",
    "stock_adjustment": "ADJ",
    "stock_transfer": "TRF",
    "delivery_order": "DO",
    "return_order": "RET",
    "journal_entry": "JE",
    "employee": "EMP",
    "payslip": "PS",
    "route": "RTE",
}


async def generate_number(
    db: AsyncSession,
    document_type: str,
    organization_id: uuid.UUID,
    table_name: str,
    number_field: str = "number",
    date: datetime = None,
) -> str:
    prefix = PREFIXES.get(document_type, "DOC")
    now = date or datetime.now(timezone.utc)
    year = now.strftime("%y")
    month = now.strftime("%m")

    result = await db.execute(
        text(f"""
            SELECT COUNT(*) FROM {table_name}
            WHERE organization_id = :org_id
            AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', NOW())
        """),
        {"org_id": str(organization_id)},
    )
    count = result.scalar_one() + 1

    return f"{prefix}-{year}{month}-{count:05d}"
