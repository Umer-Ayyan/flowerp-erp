from fastapi import APIRouter
from .auth import router as auth_router
from .users import router as users_router
from .organizations import router as org_router
from .roles import router as roles_router
from .superadmin import router as superadmin_router
from .billing import router as billing_router
from .seed import router as seed_router

router = APIRouter()
router.include_router(auth_router)
router.include_router(users_router, prefix="/users")
router.include_router(org_router, prefix="/organizations")
router.include_router(roles_router, prefix="/roles")
router.include_router(superadmin_router, prefix="/superadmin")
router.include_router(billing_router)
router.include_router(seed_router)
