-- DRAFT MIGRATION 006 — appointments, expenses, message_templates
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.

-- Table rendez-vous / interventions
CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  client_id UUID NOT NULL REFERENCES clients(id),
  vehicle_id UUID REFERENCES vehicles(id),
  type TEXT CHECK (type IN ('entretien', 'nettoyage', 'inspection', 'autre')),
  title TEXT NOT NULL,
  description TEXT,
  start_at TIMESTAMP WITH TIME ZONE NOT NULL,
  end_at TIMESTAMP WITH TIME ZONE,
  all_day BOOLEAN DEFAULT FALSE,
  status TEXT CHECK (status IN ('planifie', 'en_cours', 'termine', 'annule')),
  color TEXT,
  assigned_to UUID REFERENCES users(id),
  location_text TEXT,
  status_badge TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table dépenses
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  label TEXT NOT NULL,
  category TEXT CHECK (category IN ('essence', 'entretien', 'repas', 'frais', 'autre')),
  supplier TEXT,
  amount_ht NUMERIC(10,2) NOT NULL CHECK (amount_ht >= 0),
  vat_amount NUMERIC(10,2) NOT NULL CHECK (vat_amount >= 0),
  amount_ttc NUMERIC(10,2) NOT NULL CHECK (amount_ttc >= amount_ht),
  expense_date DATE NOT NULL,
  is_fixed BOOLEAN DEFAULT FALSE,
  recurrence TEXT CHECK (recurrence IN ('aucune', 'mensuelle', 'trimestrielle', 'semestrielle', 'annuelle')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table modèles de messages
CREATE TABLE IF NOT EXISTS message_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  channel TEXT CHECK (channel IN ('whatsapp', 'sms', 'email')),
  kind TEXT CHECK (kind IN ('info', 'warning', 'error', 'success', 'reminder')),
  name TEXT NOT NULL,
  subject TEXT,
  body TEXT NOT NULL,
  is_default BOOLEAN DEFAULT FALSE,
  position INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
