from fastapi import APIRouter
from .vendors import router as vendors_router
from .purchase_orders import router as po_router
from .grn import router as grn_router

router = APIRouter()
router.include_router(vendors_router, prefix="/vendors")
router.include_router(po_router, prefix="/orders")
router.include_router(po_router, prefix="/purchase-orders")  # alias for frontend
router.include_router(grn_router, prefix="/grn")
