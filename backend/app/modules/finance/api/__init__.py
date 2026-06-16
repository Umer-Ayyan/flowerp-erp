from fastapi import APIRouter
from .accounts import router as accounts_router
from .payments import router as payments_router
from .expenses import router as expenses_router

router = APIRouter()
router.include_router(accounts_router, prefix="/accounts")
router.include_router(payments_router, prefix="/payments")
router.include_router(expenses_router, prefix="/expenses")
