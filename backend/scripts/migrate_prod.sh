#!/bin/bash
# Run this to apply migrations to production database (Supabase)
# Usage: DATABASE_URL_ASYNC="postgresql+asyncpg://..." bash scripts/migrate_prod.sh

set -e

echo "🚀 Running migrations on production database..."
python migrate.py
echo "✅ Migrations complete!"
