from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.auth.models.user import User
from app.modules.auth.services.auth_service import AuthService
from app.shared.exceptions import UnauthorizedError

bearer = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    service = AuthService(db)
    try:
        return await service.get_current_user(credentials.credentials)
    except UnauthorizedError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e.detail))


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
