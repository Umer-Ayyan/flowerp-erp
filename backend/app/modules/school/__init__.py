from fastapi import APIRouter
from .api.school import router as school_router

router = APIRouter()
router.include_router(school_router, prefix="/school", tags=["School"])
