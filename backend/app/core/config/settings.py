from pydantic_settings import BaseSettings
from pydantic import AnyHttpUrl, validator
from typing import List, Optional
import os


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "FlowERP"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    SECRET_KEY: str
    API_V1_STR: str = "/api/v1"
    # In production set ALLOWED_HOSTS as a comma-separated env var, e.g.:
    # ALLOWED_HOSTS=https://flowerp.suvora.tech,https://app.flowerp.com
    ALLOWED_HOSTS: List[str] = ["*"] if os.getenv("DEBUG", "false").lower() == "true" else [
        "https://flowerp.suvora.tech",
        "https://app.flowerp.com",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    # Database
    DATABASE_URL: str
    DATABASE_URL_ASYNC: str
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 40
    DB_POOL_TIMEOUT: int = 30

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    REDIS_CACHE_TTL: int = 3600

    # Celery
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # Auth
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    ALGORITHM: str = "HS256"

    # Supabase Storage
    SUPABASE_URL: str = ""  # Set via SUPABASE_URL env var in Render
    SUPABASE_SERVICE_KEY: Optional[str] = None
    SUPABASE_STORAGE_BUCKET: str = "flowerp-docs"

    # AWS S3
    AWS_ACCESS_KEY_ID: Optional[str] = None
    AWS_SECRET_ACCESS_KEY: Optional[str] = None
    AWS_REGION: str = "ap-south-1"
    S3_BUCKET_NAME: Optional[str] = None
    S3_ENDPOINT_URL: Optional[str] = None  # For Cloudflare R2

    # Elasticsearch (optional — leave empty to disable)
    ELASTICSEARCH_URL: Optional[str] = None
    ELASTICSEARCH_USERNAME: Optional[str] = None
    ELASTICSEARCH_PASSWORD: Optional[str] = None

    # Email (Resend — resend.com free tier: 3000/mo)
    RESEND_API_KEY: Optional[str] = None
    EMAILS_FROM: str = "noreply@flowerp.com"
    EMAILS_FROM_NAME: str = "FlowERP"
    # Legacy SMTP fallback
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None

    # Sentry
    SENTRY_DSN: Optional[str] = None

    # Pagination
    DEFAULT_PAGE_SIZE: int = 50
    MAX_PAGE_SIZE: int = 500

    # Multi-tenancy
    TENANT_HEADER: str = "X-Tenant-ID"

    # Platform super-admin — all 3 must match to access /admin
    PLATFORM_ADMIN_EMAIL: str = ""
    PLATFORM_ADMIN_SECRET: str = ""
    PLATFORM_ADMIN_PASSWORD: str = ""

    # Cryptography
    JWT_PRIVATE_KEY: str = ""            # RSA private key — base64 encoded PEM
    JWT_PUBLIC_KEY: str = ""             # RSA public key — base64 encoded PEM
    FIELD_ENCRYPTION_KEY: str = ""       # Fernet key for DB field encryption

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
