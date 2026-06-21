from fastapi import APIRouter
from .api.pharma import router as pharma_router

router = APIRouter()
router.include_router(pharma_router, prefix="/pharma", tags=["Pharmaceutical"])
