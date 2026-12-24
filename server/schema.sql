-- NOVA Perfumes — PostgreSQL / Supabase Schema
-- يتم إنشاء الجداول تلقائياً عند تشغيل السيرفر، أو يمكنك تشغيل هذا الملف يدوياً في Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS nova_orders (
  id              TEXT PRIMARY KEY,
  customer_name   TEXT NOT NULL,
  phone           TEXT NOT NULL,
  email           TEXT NOT NULL DEFAULT '',
  governorate     TEXT NOT NULL DEFAULT 'غير محدد',
  address         TEXT NOT NULL,
  payment_method  TEXT NOT NULL DEFAULT 'الدفع عند الاستلام',
  notes           TEXT NOT NULL DEFAULT '',
  admin_notes     TEXT NOT NULL DEFAULT '',
  promo_code      TEXT NOT NULL DEFAULT '',
  items           JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal        INTEGER NOT NULL DEFAULT 0,
  discount        INTEGER NOT NULL DEFAULT 0,
  shipping        INTEGER NOT NULL DEFAULT 0,
  total           INTEGER NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'جديد',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nova_orders_created_at ON nova_orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nova_orders_status ON nova_orders (status);

CREATE TABLE IF NOT EXISTS nova_leads (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  phone            TEXT NOT NULL,
  email            TEXT NOT NULL DEFAULT '',
  preferred_family TEXT NOT NULL DEFAULT '',
  notes            TEXT NOT NULL DEFAULT '',
  source           TEXT NOT NULL DEFAULT 'الموقع',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nova_leads_created_at ON nova_leads (created_at DESC);
