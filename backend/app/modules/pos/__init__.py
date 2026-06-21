from fastapi import APIRouter
from .api.pos import router as pos_router

router = APIRouter()
router.include_router(pos_router, prefix="/pos", tags=["POS"])
