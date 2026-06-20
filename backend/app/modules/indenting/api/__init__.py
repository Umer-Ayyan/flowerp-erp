from fastapi import APIRouter
from .principals import router as principals_router
from .orders import router as orders_router

router = APIRouter()
router.include_router(principals_router, prefix="/principals", tags=["Indenting - Principals"])
router.include_router(orders_router, prefix="/orders", tags=["Indenting - Orders"])
