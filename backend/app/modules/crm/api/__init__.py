from fastapi import APIRouter
from .companies import router as companies_router
from .contacts import router as contacts_router
from .leads import router as leads_router
from .activities import router as activities_router
from .reports import router as reports_router

router = APIRouter()
router.include_router(companies_router, prefix="/companies", tags=["CRM - Companies"])
router.include_router(contacts_router, prefix="/contacts", tags=["CRM - Contacts"])
router.include_router(leads_router, prefix="/leads", tags=["CRM - Leads"])
router.include_router(activities_router, prefix="/activities", tags=["CRM - Activities"])
router.include_router(reports_router, prefix="/reports", tags=["CRM - Reports"])
