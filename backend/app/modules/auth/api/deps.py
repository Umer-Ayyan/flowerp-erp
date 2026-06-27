from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.modules.auth.models.user import User
from app.modules.auth.models.organization import Organization
from app.modules.auth.services.auth_service import AuthService
from app.shared.exceptions import UnauthorizedError

bearer = HTTPBearer(auto_error=False)

# Endpoints exempt from trial/paywall check
_TRIAL_EXEMPT_PATHS = {
    "/api/v1/auth/login",
    "/api/v1/auth/register",
    "/api/v1/auth/demo",
    "/api/v1/auth/refresh",
    "/api/v1/auth/logout",
    "/api/v1/auth/trial-status",
    "/api/v1/auth/me",
    "/api/v1/auth/superadmin",
}


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    service = AuthService(db)
    try:
        return await service.get_current_user(credentials.credentials)
    except UnauthorizedError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e.detail))


async def get_current_user_with_trial_check(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    """get_current_user + blocks access if trial expired (402)."""
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    service = AuthService(db)
    try:
        user = await service.get_current_user(credentials.credentials)
    except UnauthorizedError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e.detail))

    # Skip trial check for exempt paths and superadmin
    path = request.url.path
    if any(path.startswith(p) for p in _TRIAL_EXEMPT_PATHS):
        return user

    # Load org and check trial
    result = await db.execute(select(Organization).where(Organization.id == user.organization_id))
    org = result.scalar_one_or_none()

    if org and not org.is_demo and org.is_trial_expired:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "TRIAL_EXPIRED",
                "message": "Your 14-day free trial has expired. Please upgrade to continue.",
                "trial_ends_at": org.trial_ends_at.isoformat() if org.trial_ends_at else None,
            },
        )

    return user


def require_permissions(*permissions):
    from app.core.security.permissions import Permission

    async def check(current_user: User = Depends(get_current_user)):
        if current_user.is_superuser:
            return current_user
        user_perms = set(current_user.permissions)
        for perm in permissions:
            perm_value = perm.value if isinstance(perm, Permission) else perm
            if perm_value not in user_perms:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Permission required: {perm_value}",
                )
        return current_user

    return check
