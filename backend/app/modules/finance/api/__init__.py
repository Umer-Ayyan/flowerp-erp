from fastapi import APIRouter
from .accounts import router as accounts_router
from .payments import router as payments_router
from .expenses import router as expenses_router
from .journal_entries import router as journal_router

router = APIRouter()
router.include_router(accounts_router, prefix="/accounts")
router.include_router(payments_router, prefix="/payments")
router.include_router(expenses_router, prefix="/expenses")
router.include_router(journal_router, prefix="/journal-entries")
router.include_router(journal_router, prefix="/journal")  # alias used by frontend
