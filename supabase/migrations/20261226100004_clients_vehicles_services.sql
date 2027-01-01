-- DRAFT MIGRATION 004 — clients, vehicles, services, service_price_tiers
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.

-- Table clients (définition unique — pas de duplication)
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  type TEXT CHECK (type IN ('particulier', 'professionnel')),
  first_name TEXT,
  last_name TEXT,
  company_name TEXT,
  email TEXT,
  phone TEXT,
  phone_secondary TEXT,
  address_line1 TEXT,
  postal_code TEXT CHECK (postal_code ~ '^\d{5}$'),
  city TEXT,
  siret TEXT,
  vat_number TEXT,
  source TEXT,
  notes TEXT,
  is_pro_fleet BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(company_id, email)
);

-- Table véhicules (liés à un client et à une entreprise)
CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  client_id UUID NOT NULL REFERENCES clients(id),
  plate TEXT CHECK (plate ~ '^(AA-\d{2,4}-AA|\d{1,3} [A-Z]{3} \d{2})$'),
  brand TEXT,
  model TEXT,
  color TEXT,
  year INTEGER CHECK (year BETWEEN 1900 AND EXTRACT(YEAR FROM NOW())),
  category TEXT,
  status TEXT CHECK (status IN ('actif', 'en_reparation', 'envente', 'vendu')),
  registration TEXT,
  status_badge TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(company_id, plate)
);

-- Table prestations / services
CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  name TEXT NOT NULL,
  description TEXT,
  category TEXT CHECK (category IN ('complet', 'exterieur', 'interieur', 'renovation', 'protection', 'option', 'abonnement')),
  base_price_ht NUMERIC(10,2) NOT NULL CHECK (base_price_ht >= 0),
  vat_rate NUMERIC(5,2) NOT NULL CHECK (vat_rate BETWEEN 0 AND 100),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 5 AND 1440),
  online_booking BOOLEAN DEFAULT TRUE,
  active BOOLEAN DEFAULT TRUE,
  archived_at TIMESTAMP WITH TIME ZONE,
  position INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table tiers de prix par quantité
CREATE TABLE IF NOT EXISTS service_price_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  service_id UUID NOT NULL REFERENCES services(id),
  min_quantity INTEGER NOT NULL DEFAULT 1,
  max_quantity INTEGER,
  price_ht NUMERIC(10,2) NOT NULL CHECK (price_ht >= 0),
  vat_rate NUMERIC(5,2) NOT NULL CHECK (vat_rate BETWEEN 0 AND 100),
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
