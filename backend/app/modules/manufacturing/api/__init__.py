from fastapi import APIRouter
from .bom import router as bom_router
from .work_orders import router as wo_router
from .quality import router as qc_router
from .machines import router as machines_router
from .reports import router as reports_router

router = APIRouter()
router.include_router(bom_router, prefix="/bom", tags=["Manufacturing - BOM"])
router.include_router(wo_router, prefix="/work-orders", tags=["Manufacturing - Work Orders"])
router.include_router(qc_router, prefix="/quality", tags=["Manufacturing - Quality"])
router.include_router(machines_router, prefix="/machines", tags=["Manufacturing - Machines"])
router.include_router(reports_router, prefix="/reports", tags=["Manufacturing - Reports"])
