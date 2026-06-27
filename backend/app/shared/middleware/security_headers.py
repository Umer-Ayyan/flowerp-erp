"""Security headers middleware — adds enterprise-grade HTTP security headers."""

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        # Prevent clickjacking
        response.headers["X-Frame-Options"] = "DENY"
        # Prevent MIME sniffing
        response.headers["X-Content-Type-Options"] = "nosniff"
        # XSS protection (legacy browsers)
        response.headers["X-XSS-Protection"] = "1; mode=block"
        # Force HTTPS for 1 year (only meaningful behind HTTPS terminator like Render)
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        # Don't leak referrer info
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        # Restrict browser features
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        # Content Security Policy — API only, no HTML served
        response.headers["Content-Security-Policy"] = "default-src 'none'"
        # Remove server fingerprint
        response.headers["Server"] = "FlowERP"
        return response
