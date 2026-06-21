from fastapi import APIRouter
from .api.hospital import router as hospital_router

router = APIRouter()
router.include_router(hospital_router, prefix="/hospital", tags=["Hospital"])
