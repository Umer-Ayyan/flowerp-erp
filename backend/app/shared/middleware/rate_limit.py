"""Redis-based rate limiting — no extra packages needed (Redis already in stack)."""

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
import logging

logger = logging.getLogger(__name__)

# Rules: path_prefix → (max_requests, window_seconds)
RATE_RULES = [
    ("/api/v1/auth/login", 5, 60),  # 5 login attempts per minute per IP
    ("/api/v1/auth/register", 2, 3600),  # 2 registrations per hour per IP
    ("/api/v1/auth/demo", 10, 3600),  # 10 demo sessions per hour per IP
    ("/api/v1/auth/refresh", 20, 60),  # 20 refreshes per minute per IP
    ("/api/v1/portal/login", 5, 60),  # 5 portal login attempts per minute per IP
]


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


class RateLimitMiddleware(BaseHTTPMiddleware):
    # No constructor parameter — client is read from cache module at request time
    # so the middleware can be registered at app definition time (before Redis connects).

    async def dispatch(self, request: Request, call_next):
        from app.core.config import settings

        if settings.DEBUG:
            return await call_next(request)

        path = request.url.path

        # Find matching rule
        rule = None
        for prefix, max_req, window in RATE_RULES:
            if path.startswith(prefix):
                rule = (prefix, max_req, window)
                break

        if rule:
            # Import here to avoid circular imports; _client is None until cache.connect() runs
            from app.core.cache.redis_client import cache

            redis = cache._client

            if redis:
                prefix, max_req, window = rule
                ip = _get_client_ip(request)
                key = f"rl:{prefix}:{ip}"

                try:
                    count = await redis.incr(key)
                    if count == 1:
                        # Set TTL only on the first request so the window is fixed,
                        # not refreshed on every hit (which would lock out indefinitely).
                        await redis.expire(key, window)

                    if count > max_req:
                        return JSONResponse(
                            status_code=429,
                            content={
                                "error": "RATE_LIMIT_EXCEEDED",
                                "message": f"Too many requests. Please wait {window} seconds before trying again.",
                                "retry_after": window,
                            },
                            headers={"Retry-After": str(window)},
                        )
                except Exception as e:
                    # Never block the request if Redis is down
                    logger.warning(f"Rate limit check failed (Redis error): {e}")

        return await call_next(request)
