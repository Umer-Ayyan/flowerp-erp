from datetime import datetime, timedelta, timezone
from typing import Any, Optional
import base64
from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def _get_sign_key() -> tuple[str, str]:
    """Returns (signing_key, algorithm).
    Uses RS256 with RSA key pair if configured, falls back to HS256."""
    if settings.JWT_PRIVATE_KEY:
        private_key = base64.b64decode(settings.JWT_PRIVATE_KEY).decode("utf-8")
        return private_key, "RS256"
    return settings.SECRET_KEY, "HS256"


def _get_verify_key() -> tuple[str, str]:
    """Returns (verify_key, algorithm)."""
    if settings.JWT_PUBLIC_KEY:
        public_key = base64.b64decode(settings.JWT_PUBLIC_KEY).decode("utf-8")
        return public_key, "RS256"
    return settings.SECRET_KEY, "HS256"


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(subject: str | Any, extra_claims: dict = {}) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": str(subject),
        "exp": expire,
        "iat": datetime.now(timezone.utc),
        "type": "access",
        **extra_claims,
    }
    key, algorithm = _get_sign_key()
    return jwt.encode(payload, key, algorithm=algorithm)


def create_refresh_token(subject: str | Any) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    payload = {
        "sub": str(subject),
        "exp": expire,
        "iat": datetime.now(timezone.utc),
        "type": "refresh",
    }
    key, algorithm = _get_sign_key()
    return jwt.encode(payload, key, algorithm=algorithm)


def verify_token(token: str, token_type: str = "access") -> Optional[dict]:
    try:
        key, algorithm = _get_verify_key()
        payload = jwt.decode(token, key, algorithms=[algorithm])
        if payload.get("type") != token_type:
            return None
        return payload
    except JWTError:
        return None
