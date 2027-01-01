-- DRAFT MIGRATION 001 — companies and plans
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.

-- Table companies (table mère, multi-tenant)
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  legal_name TEXT,
  legal_form TEXT,
  siret TEXT CHECK (siret ~ '^\d{9}$|^\d{14}$'),
  vat_number TEXT,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  address_line1 TEXT,
  postal_code TEXT CHECK (postal_code ~ '^\d{5}$'),
  city TEXT,
  website TEXT,
  logo_url TEXT,
  iban TEXT,
  bic TEXT,
  subscription_status TEXT CHECK (subscription_status IN ('active', 'cancelled', 'pending')),
  plan_code TEXT,
  seats_limit INTEGER,
  storage_used_bytes BIGINT,
  current_period_end TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  vat_exemption BOOLEAN DEFAULT FALSE,
  booking_enabled BOOLEAN DEFAULT TRUE,
  created_by_user_id UUID  -- liaison vers users gérée par l'application (pas de FK circulaire)
);

-- Table plans (référence d'abonnement)
CREATE TABLE IF NOT EXISTS plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  price_ht NUMERIC(10,2) NOT NULL CHECK (price_ht >= 0),
  seats_included INTEGER NOT NULL CHECK (seats_included > 0),
  storage_gb INTEGER NOT NULL CHECK (storage_gb >= 0),
  features TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
