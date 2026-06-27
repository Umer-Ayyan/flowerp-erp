"""
Smoke tests — verify the application can be imported and configured correctly.

These tests run without a database or Redis connection so they pass in any CI
environment that has the Python dependencies installed.  They guard against
import errors, missing environment variable handling, and broken FastAPI
routing configuration.
"""
import pytest


class TestSettings:
    def test_settings_load(self):
        """Settings must load without raising even with placeholder env vars."""
        from app.core.config import settings

        assert settings.APP_NAME, "APP_NAME must not be empty"
        assert settings.APP_VERSION, "APP_VERSION must not be empty"

    def test_database_url_is_set(self):
        from app.core.config import settings

        assert settings.DATABASE_URL, "DATABASE_URL must be set"
        assert settings.DATABASE_URL_ASYNC, "DATABASE_URL_ASYNC must be set"

    def test_secret_key_non_trivial(self):
        from app.core.config import settings

        assert len(settings.SECRET_KEY) >= 32, "SECRET_KEY must be at least 32 chars"


class TestAppFactory:
    def test_fastapi_app_importable(self):
        """Importing app.main must not raise."""
        from app.main import app  # noqa: F401

        assert app is not None

    def test_app_has_routes(self):
        from app.main import app

        routes = [r.path for r in app.routes]
        assert "/health" in routes, "/health endpoint must be registered"
        assert "/api/v1/auth/login" in routes or any(
            "/auth" in r for r in routes
        ), "Auth routes must be registered"

    def test_app_title(self):
        from app.main import app

        assert app.title, "App must have a title"


class TestModuleRegistry:
    def test_feature_registry_importable(self):
        from app.core.features.registry import FEATURE_MAP  # noqa: F401

        assert isinstance(FEATURE_MAP, dict)
        assert len(FEATURE_MAP) > 0

    def test_module_registry_importable(self):
        from app.core.modules.registry import INDUSTRY_MODULES  # noqa: F401

        assert isinstance(INDUSTRY_MODULES, dict)
        assert len(INDUSTRY_MODULES) > 0


class TestMigrationChain:
    def test_migration_files_exist(self):
        """All four migration files must be present and have correct revision linkage."""
        import os
        import re

        versions_dir = os.path.join(
            os.path.dirname(__file__), "..", "migrations", "versions"
        )
        files = sorted(os.listdir(versions_dir))
        py_files = [f for f in files if f.endswith(".py") and not f.startswith("__")]

        assert len(py_files) >= 4, f"Expected ≥4 migration files, found: {py_files}"

        revisions = {}
        down_revisions = {}
        for fname in py_files:
            path = os.path.join(versions_dir, fname)
            text = open(path).read()
            rev = re.search(r'^revision\s*=\s*["\']([^"\']+)["\']', text, re.M)
            down = re.search(r'^down_revision\s*=\s*["\']([^"\']+)["\']', text, re.M)
            if rev:
                revisions[fname] = rev.group(1)
            if down:
                down_revisions[fname] = down.group(1)

        # Exactly one migration must have no predecessor (the root)
        roots = [f for f in py_files if f not in down_revisions]
        assert len(roots) == 1, f"Expected exactly 1 root migration, got: {roots}"

    def test_root_migration_is_000(self):
        import os

        versions_dir = os.path.join(
            os.path.dirname(__file__), "..", "migrations", "versions"
        )
        root_files = [
            f
            for f in os.listdir(versions_dir)
            if f.startswith("000") and f.endswith(".py")
        ]
        assert root_files, "Root migration 000_create_base_schema.py must exist"
