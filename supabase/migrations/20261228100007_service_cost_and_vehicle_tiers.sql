-- DRAFT MIGRATION 007 — service cost estimate + vehicle type price tiers
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou Qlyo.

-- Coût de revient estimé par prestation
ALTER TABLE services
  ADD COLUMN IF NOT EXISTS cost_estimate NUMERIC(10,2) DEFAULT 0 CHECK (cost_estimate >= 0);

-- Prix HT par type de véhicule pour chaque prestation
CREATE TABLE IF NOT EXISTS service_vehicle_price_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('moto','citadine','berline','break','suv_4x4','monospace','utilitaire')),
  price_ht NUMERIC(10,2) NOT NULL CHECK (price_ht >= 0),
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(service_id, vehicle_type)
);
