from fastapi import APIRouter
from app.modules.auth.api import router as auth_router
from app.modules.inventory.api import router as inventory_router
from app.modules.purchasing.api import router as purchasing_router
from app.modules.sales.api import router as sales_router
from app.modules.distribution.api import router as distribution_router
from app.modules.finance.api import router as finance_router
from app.modules.hr.api import router as hr_router
from app.modules.reporting.api import router as reporting_router
from app.modules.freight.api.shipments import router as shipments_router
from app.modules.freight.api.fleet import router as fleet_router
from app.modules.freight.api.customs import router as customs_router
from app.modules.freight.api.trips import router as trips_router

api_router = APIRouter()

api_router.include_router(auth_router, prefix="/auth", tags=["Authentication"])
api_router.include_router(inventory_router, prefix="/inventory", tags=["Inventory"])
api_router.include_router(purchasing_router, prefix="/purchasing", tags=["Purchasing"])
api_router.include_router(sales_router, prefix="/sales", tags=["Sales"])
api_router.include_router(distribution_router, prefix="/distribution", tags=["Distribution"])
api_router.include_router(finance_router, prefix="/finance", tags=["Finance"])
api_router.include_router(hr_router, prefix="/hr", tags=["Human Resources"])
api_router.include_router(reporting_router, prefix="/reporting", tags=["Reporting"])
api_router.include_router(shipments_router, tags=["Freight - Shipments"])
api_router.include_router(fleet_router, tags=["Freight - Fleet"])
api_router.include_router(customs_router, tags=["Customs"])
api_router.include_router(trips_router, tags=["Fleet - Trips & Maintenance"])
