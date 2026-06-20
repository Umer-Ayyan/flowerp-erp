from fastapi import APIRouter
from .contracts import router as contracts_router
from .job_cards import router as jobs_router
from .reports import router as reports_router

router = APIRouter()
router.include_router(contracts_router, prefix="/contracts", tags=["Services - Contracts"])
router.include_router(jobs_router, prefix="/job-cards", tags=["Services - Job Cards"])
router.include_router(reports_router, prefix="/reports", tags=["Services - Reports"])
