-- DRAFT MIGRATION 005 — quotes, quote_items, invoices, invoice_items, billing_dispatches
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.

-- Table devis
CREATE TABLE IF NOT EXISTS quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  client_id UUID NOT NULL REFERENCES clients(id),
  vehicle_id UUID REFERENCES vehicles(id),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE,
  discount_amount NUMERIC(10,2) DEFAULT 0 CHECK (discount_amount >= 0),
  discount_percent NUMERIC(5,2) DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  notes TEXT,
  status TEXT CHECK (status IN ('brouillon', 'emise', 'accepte', 'refuse')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table lignes de devis (prix figés au moment de la création — document snapshot)
CREATE TABLE IF NOT EXISTS quote_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID NOT NULL REFERENCES quotes(id),
  service_id UUID NOT NULL REFERENCES services(id),
  label TEXT NOT NULL DEFAULT 'Prestation',
  description TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_ht NUMERIC(10,2) NOT NULL CHECK (unit_price_ht >= 0),
  vat_rate NUMERIC(5,2) NOT NULL CHECK (vat_rate BETWEEN 0 AND 100),
  cost_estimate NUMERIC(10,2) DEFAULT 0 CHECK (cost_estimate >= 0),
  position INTEGER DEFAULT 0
);

-- Table factures
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  client_id UUID NOT NULL REFERENCES clients(id),
  vehicle_id UUID REFERENCES vehicles(id),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  payed_at DATE,
  status TEXT CHECK (status IN ('brouillon', 'emise', 'payee', 'annulee')) DEFAULT 'brouillon',
  amount_ht NUMERIC(10,2) NOT NULL CHECK (amount_ht >= 0),
  vat_rate NUMERIC(5,2) NOT NULL CHECK (vat_rate BETWEEN 0 AND 100),
  vat_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (vat_amount >= 0),
  amount_ttc NUMERIC(10,2) NOT NULL CHECK (amount_ttc >= amount_ht),
  payment_method TEXT,
  transaction_id TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table lignes de facture (prix figés — document snapshot)
CREATE TABLE IF NOT EXISTS invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id),
  service_id UUID NOT NULL REFERENCES services(id),
  label TEXT NOT NULL DEFAULT 'Prestation',
  description TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_ht NUMERIC(10,2) NOT NULL CHECK (unit_price_ht >= 0),
  vat_rate NUMERIC(5,2) NOT NULL CHECK (vat_rate BETWEEN 0 AND 100),
  cost_estimate NUMERIC(10,2) DEFAULT 0 CHECK (cost_estimate >= 0),
  position INTEGER DEFAULT 0
);

-- Table enregistrements d'envoi de factures/relances
CREATE TABLE IF NOT EXISTS billing_dispatches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id),
  dispatch_type TEXT NOT NULL CHECK (dispatch_type IN ('email', 'sms', 'post')),
  sent_at TIMESTAMP WITH TIME ZONE,
  status TEXT CHECK (status IN ('pending', 'sent', 'failed')) DEFAULT 'pending',
  provider_message_id TEXT,
  provider_response JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
