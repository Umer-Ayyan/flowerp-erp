from fastapi import APIRouter
from .categories import router as categories_router
from .assets import router as assets_router
from .depreciation import router as dep_router
from .maintenance import router as maint_router
from .reports import router as reports_router

router = APIRouter()
router.include_router(categories_router, prefix="/categories", tags=["Assets - Categories"])
router.include_router(assets_router, prefix="/register", tags=["Assets - Register"])
router.include_router(dep_router, prefix="/depreciation", tags=["Assets - Depreciation"])
router.include_router(maint_router, prefix="/maintenance", tags=["Assets - Maintenance"])
router.include_router(reports_router, prefix="/reports", tags=["Assets - Reports"])
