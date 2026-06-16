from fastapi import APIRouter
from .products import router as products_router
from .warehouses import router as warehouses_router
from .stock import router as stock_router

router = APIRouter()
router.include_router(products_router, prefix="/products")
router.include_router(warehouses_router, prefix="/warehouses")
router.include_router(stock_router, prefix="/stock")
