from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.auth.schemas.auth import LoginRequest, TokenResponse, RefreshTokenRequest
from app.modules.auth.services.auth_service import AuthService
from app.modules.auth.api.deps import get_current_user
from app.modules.auth.models.user import User

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
async def login(
    data: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    return await service.login(data, request)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    return await service.refresh(data.refresh_token)


@router.post("/logout")
async def logout(
    data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    await service.logout(data.refresh_token)
    return {"message": "Logged out successfully"}


@router.get("/me", response_model="UserResponse")
async def get_me(current_user: User = Depends(get_current_user)):
    from app.modules.auth.schemas.user import UserResponse
    return UserResponse.model_validate(current_user)
