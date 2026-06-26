"""Redis-based rate limiting — no extra packages needed (Redis already in stack)."""
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
import time
import logging

logger = logging.getLogger(__name__)

# Rules: path_prefix → (max_requests, window_seconds)
RATE_RULES = [
    ("/api/v1/auth/login",    5,  60),    # 5 login attempts per minute per IP
    ("/api/v1/auth/register", 2,  3600),  # 2 registrations per hour per IP
    ("/api/v1/auth/demo",     3,  3600),  # 3 demo sessions per hour per IP
    ("/api/v1/auth/refresh",  20, 60),    # 20 refreshes per minute per IP
    ("/api/v1/portal/login",  5,  60),    # 5 portal login attempts per minute per IP
]


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, redis_client=None):
        super().__init__(app)
        self._redis = redis_client

    async def dispatch(self, request: Request, call_next):
        path = request.url.path

        # Find matching rule
        rule = None
        for prefix, max_req, window in RATE_RULES:
            if path.startswith(prefix):
                rule = (prefix, max_req, window)
                break

        if rule and self._redis:
            prefix, max_req, window = rule
            ip = _get_client_ip(request)
            key = f"rl:{prefix}:{ip}"

            try:
                pipe = self._redis.pipeline()
                pipe.incr(key)
                pipe.expire(key, window)
                results = await pipe.execute()
                count = results[0]

                if count > max_req:
                    retry_after = window
                    return JSONResponse(
                        status_code=429,
                        content={
                            "error": "RATE_LIMIT_EXCEEDED",
                            "message": f"Too many requests. Please wait {window} seconds before trying again.",
                            "retry_after": retry_after,
                        },
                        headers={"Retry-After": str(retry_after)},
                    )
            except Exception as e:
                # Never block the request if Redis is down
                logger.warning(f"Rate limit check failed (Redis error): {e}")

        return await call_next(request)
