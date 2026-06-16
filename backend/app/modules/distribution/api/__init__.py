from fastapi import APIRouter
from .routes import router as routes_router
from .deliveries import router as deliveries_router

router = APIRouter()
router.include_router(routes_router, prefix="/routes")
router.include_router(deliveries_router, prefix="/deliveries")
