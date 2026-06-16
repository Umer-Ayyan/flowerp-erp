from fastapi import APIRouter
from .employees import router as employees_router
from .attendance import router as attendance_router
from .payroll import router as payroll_router

router = APIRouter()
router.include_router(employees_router, prefix="/employees")
router.include_router(attendance_router, prefix="/attendance")
router.include_router(payroll_router, prefix="/payroll")
