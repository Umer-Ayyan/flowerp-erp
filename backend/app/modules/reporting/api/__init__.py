from fastapi import APIRouter
from .dashboard import router as dashboard_router
from .reports import router as reports_router

router = APIRouter()
router.include_router(dashboard_router, prefix="/dashboard")
router.include_router(reports_router, prefix="/reports")
