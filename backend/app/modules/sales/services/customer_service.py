from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.modules.sales.models.customer import Customer, CustomerAddress
from app.modules.sales.schemas.customer import CustomerCreate, CustomerUpdate
from app.shared.exceptions import DuplicateError, NotFoundError
from app.shared.utils.pagination import PaginationParams, paginate


class CustomerService:
    def __init__(self, db: AsyncSession, organization_id: uuid.UUID):
        self.db = db
        self.org_id = organization_id

    async def create(self, data: CustomerCreate) -> Customer:
        existing = await self.db.execute(
            select(Customer).where(
                Customer.code == data.code,
                Customer.organization_id == self.org_id,
                Customer.is_deleted == False,
            )
        )
        if existing.scalar_one_or_none():
            raise DuplicateError("Customer", "code")

        addresses = data.addresses
        customer_data = data.model_dump(exclude={"addresses"})
        customer = Customer(organization_id=self.org_id, **customer_data)
        self.db.add(customer)
        await self.db.flush()

        for addr_data in addresses:
            addr = CustomerAddress(
                organization_id=self.org_id,
                customer_id=customer.id,
                **addr_data.model_dump(),
            )
            self.db.add(addr)

        await self.db.commit()
        await self.db.refresh(customer)
        return customer

    async def get(self, customer_id: uuid.UUID) -> Customer:
        result = await self.db.execute(
            select(Customer).where(
                Customer.id == customer_id,
                Customer.organization_id == self.org_id,
                Customer.is_deleted == False,
            )
        )
        customer = result.scalar_one_or_none()
        if not customer:
            raise NotFoundError("Customer", str(customer_id))
        return customer

    async def list(self, params: PaginationParams, customer_type=None):
        query = select(Customer).where(
            Customer.organization_id == self.org_id,
            Customer.is_deleted == False,
        )
        if params.search:
            query = query.where(
                (Customer.name.ilike(f"%{params.search}%"))
                | (Customer.code.ilike(f"%{params.search}%"))
                | (Customer.phone.ilike(f"%{params.search}%"))
            )
        if customer_type:
            query = query.where(Customer.type == customer_type)
        return await paginate(self.db, query, params)

    async def update(self, customer_id: uuid.UUID, data: CustomerUpdate) -> Customer:
        customer = await self.get(customer_id)
        for field, value in data.model_dump(exclude_none=True).items():
            setattr(customer, field, value)
        await self.db.commit()
        await self.db.refresh(customer)
        return customer

    async def delete(self, customer_id: uuid.UUID) -> None:
        customer = await self.get(customer_id)
        customer.is_deleted = True
        await self.db.commit()

    async def get_addresses(self, customer_id: uuid.UUID) -> list:
        await self.get(customer_id)
        result = await self.db.execute(
            select(CustomerAddress).where(
                CustomerAddress.customer_id == customer_id,
                CustomerAddress.is_deleted == False,
            )
        )
        return result.scalars().all()
