-- DRAFT MIGRATION 003 — subscriptions
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.
-- NOTE : les CHECK avec sous-requêtes (invalides en PostgreSQL) sont remplacés
-- par la trigger check_subscription_limits() définie dans la migration 008.

CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  plan_id UUID NOT NULL REFERENCES plans(id),
  start_date DATE NOT NULL,
  end_date DATE,
  status TEXT CHECK (status IN ('active', 'trial', 'cancelled', 'expired')),
  seats_used INTEGER NOT NULL,
  storage_used_bytes BIGINT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
