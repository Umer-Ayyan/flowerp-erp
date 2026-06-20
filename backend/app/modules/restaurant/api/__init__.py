from fastapi import APIRouter
from .menu import router as menu_router
from .tables import router as tables_router
from .orders import router as orders_router
from .reports import router as reports_router

router = APIRouter()
router.include_router(menu_router, prefix="/menu", tags=["Restaurant - Menu"])
router.include_router(tables_router, prefix="/tables", tags=["Restaurant - Tables"])
router.include_router(orders_router, prefix="/orders", tags=["Restaurant - Orders"])
router.include_router(reports_router, prefix="/reports", tags=["Restaurant - Reports"])
