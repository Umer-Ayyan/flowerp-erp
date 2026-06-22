-- ============================================================
-- FlowERP — Patch: Add missing columns for registration
-- Run this in Supabase Dashboard > SQL Editor
-- ============================================================

-- Add industry & enabled_modules to organizations
ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS industry VARCHAR(50) DEFAULT 'general',
    ADD COLUMN IF NOT EXISTS enabled_modules JSONB DEFAULT '[]'::jsonb;

-- Add nic_hash & email_verified to users
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS nic_hash VARCHAR(64) UNIQUE,
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;

-- Done!
SELECT 'Patch applied successfully' AS status;
