from fastapi import APIRouter
from .bom import router as bom_router
from .work_orders import router as wo_router
from .quality import router as qc_router

router = APIRouter()
router.include_router(bom_router, prefix="/bom", tags=["Manufacturing - BOM"])
router.include_router(wo_router, prefix="/work-orders", tags=["Manufacturing - Work Orders"])
router.include_router(qc_router, prefix="/quality", tags=["Manufacturing - Quality"])
