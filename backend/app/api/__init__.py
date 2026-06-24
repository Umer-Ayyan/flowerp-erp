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
from app.modules.freight.api.jobs import router as jobs_router
from app.modules.freight.api.quotations import router as quotations_router
from app.modules.freight.api.freight_invoices import router as freight_invoices_router
from app.modules.freight.api.containers import router as containers_router
from app.modules.manufacturing.api import router as manufacturing_router
from app.modules.restaurant.api import router as restaurant_router
from app.modules.crm.api import router as crm_router
from app.modules.assets.api import router as assets_router
from app.modules.services.api import router as services_router
from app.modules.indenting.api import router as indenting_router
from app.modules.pos.api.pos import router as pos_router
from app.modules.hospital.api.hospital import router as hospital_router
from app.modules.school.api.school import router as school_router
from app.modules.portal.api.portal import router as portal_router
from app.modules.textile.api.textile import router as textile_router
from app.modules.pharma.api.pharma import router as pharma_router
from app.modules.automotive.api.automotive import router as automotive_router
from app.modules.steel.api.steel import router as steel_router
from app.modules.real_estate.api.real_estate import router as real_estate_router
from app.modules.rice.api.rice import router as rice_router
from app.modules.chemical.api.chemical import router as chemical_router
from app.modules.trading.api.trading import router as trading_router
from app.modules.settings.api.settings import router as settings_router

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
api_router.include_router(jobs_router, tags=["Job Orders"])
api_router.include_router(quotations_router, tags=["Quotations"])
api_router.include_router(freight_invoices_router, tags=["Freight Invoices"])
api_router.include_router(containers_router, tags=["Containers"])
api_router.include_router(manufacturing_router, prefix="/manufacturing", tags=["Manufacturing"])
api_router.include_router(restaurant_router, prefix="/restaurant", tags=["Restaurant"])
api_router.include_router(crm_router, prefix="/crm", tags=["CRM"])
api_router.include_router(assets_router, prefix="/assets", tags=["Assets"])
api_router.include_router(services_router, prefix="/services", tags=["Services"])
api_router.include_router(indenting_router, prefix="/indenting", tags=["Indenting"])
api_router.include_router(pos_router, prefix="/pos", tags=["POS"])
api_router.include_router(hospital_router, prefix="/hospital", tags=["Hospital"])
api_router.include_router(school_router, prefix="/school", tags=["School"])
api_router.include_router(portal_router, tags=["Customer Portal"])
api_router.include_router(textile_router, prefix="/textile", tags=["Textile"])
api_router.include_router(pharma_router, prefix="/pharma", tags=["Pharmaceutical"])
api_router.include_router(automotive_router, prefix="/automotive", tags=["Automotive Workshop"])
api_router.include_router(steel_router, prefix="/steel", tags=["Steel Trading"])
api_router.include_router(real_estate_router, prefix="/real-estate", tags=["Real Estate"])
api_router.include_router(rice_router, tags=["Rice Mill"])
api_router.include_router(chemical_router, tags=["Chemical / Paint"])
api_router.include_router(trading_router, tags=["Trading / Import-Export"])
api_router.include_router(settings_router, tags=["Settings"])
