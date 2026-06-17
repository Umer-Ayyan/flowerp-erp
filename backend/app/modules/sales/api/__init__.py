from fastapi import APIRouter
from .customers import router as customers_router
from .orders import router as orders_router
from .invoices import router as invoices_router
from .price_lists import router as pricelists_router

router = APIRouter()
router.include_router(customers_router, prefix="/customers")
router.include_router(orders_router, prefix="/orders")
router.include_router(invoices_router, prefix="/invoices")
router.include_router(pricelists_router, prefix="/price-lists")
