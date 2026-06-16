#!/bin/bash
# Run this to apply migrations to production database (Supabase)
# Usage: DATABASE_URL_ASYNC="postgresql+asyncpg://..." bash scripts/migrate_prod.sh

set -e

echo "🚀 Running migrations on production database..."
alembic upgrade head
echo "✅ Migrations complete!"

echo "🌱 Creating initial data (first org + admin user)..."
python scripts/seed.py
echo "✅ Seed complete!"
