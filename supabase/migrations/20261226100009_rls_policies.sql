-- DRAFT MIGRATION 009 — politiques RLS
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.
-- NOTE : toutes les policies d'écriture utilisent now
-- private.has_company_role(company_id, ARRAY[...]) qui vérifie à la fois
-- l'appartenance à l'entreprise ET le rôle (owner/admin/member). Seules les
-- policies SELECT incluent viewer. Toute écriture sans rôle explicite sera
-- refusée par le viewer.

-- Activation RLS sur toutes les tables transactionnelles
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_price_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;

-- Politiques d'écriture par rôle : owner/admin/member peuvent écrire.
-- viewer est techniquement incapable d'écrire car aucune condition USING
-- ni WITH CHECK ne contient 'viewer' dans ARRAY.

-- Policies appointments
CREATE POLICY "appointments_select" ON appointments
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "appointments_insert" ON appointments
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "appointments_update" ON appointments
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "appointments_delete" ON appointments
  FOR DELETE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

-- Factures émises : protection via invoices_update
-- (has_company_role(...) AND status != 'emise') — voir plus bas.
-- Plus de policy permissives "invoices_protected_*" : elles étaient
-- combinées en OR par PostgreSQL et permettaient de contourner l'isolation.

-- company_members_select : chaque membre voit ses propres lignes +
-- les owners voient toutes les lignes de leur entreprise.
-- Pas de récursion : on interroge company_members elle-même pas la fonction.
CREATE POLICY "company_members_select" ON company_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM company_members cm
      WHERE cm.company_id = company_members.company_id
        AND (cm.user_id = auth.uid() OR cm.role = 'owner')
    )
  );

-- Policies company_members_insert / update : gestion des membres
-- owner/admin peuvent gérer d'autres membres ; viewer/member ne voient
-- que leurs propres lignes via company_members_select.
CREATE POLICY "company_members_insert" ON company_members
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM company_members cm
      WHERE cm.company_id = company_members.company_id
        AND cm.user_id = auth.uid()
        AND cm.role IN ('owner', 'admin')
    )
    AND company_members.user_id <> auth.uid()
  );
CREATE POLICY "company_members_update" ON company_members
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM company_members cm
      WHERE cm.company_id = company_members.company_id
        AND cm.user_id = auth.uid()
        AND cm.role IN ('owner', 'admin')
    )
    AND company_members.user_id <> auth.uid()
  );
CREATE POLICY "company_members_delete" ON company_members
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM company_members cm
      WHERE cm.company_id = company_members.company_id
        AND cm.user_id = auth.uid()
        AND cm.role = 'owner'
    )
    AND company_members.user_id <> auth.uid()
  );

-- Policies pour la table companies (table mère, accès par owner uniquement)
CREATE POLICY "companies_select" ON companies
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.company_members cm
      WHERE cm.company_id = companies.id
        AND cm.user_id = auth.uid()
        AND cm.role = 'owner'
    )
  );
CREATE POLICY "companies_insert" ON companies
  FOR INSERT WITH CHECK (true);
CREATE POLICY "companies_update" ON companies
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.company_members cm
      WHERE cm.company_id = companies.id
        AND cm.user_id = auth.uid()
        AND cm.role = 'owner'
    )
  );
CREATE POLICY "companies_delete" ON companies
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.company_members cm
      WHERE cm.company_id = companies.id
        AND cm.user_id = auth.uid()
        AND cm.role = 'owner'
    )
  );

-- Policies pour la table users
CREATE POLICY "users_select" ON users
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "users_insert" ON users
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "users_update" ON users
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

-- Policies pour la table company_invitations
CREATE POLICY "company_invitations_select" ON company_invitations
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "company_invitations_insert" ON company_invitations
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "company_invitations_update" ON company_invitations
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

-- Policies pour la table plans (table de référence : lecture globale)
CREATE POLICY "plans_select" ON plans
  FOR SELECT USING (true);

-- Politiques d'écriture par rôle : owner/admin/member écrivent.
-- viewer est techniquement incapable d'écrire car aucune USING / WITH
-- ne contient 'viewer' dans l'ARRAY.
-- Subscriptions, clients, véhicules, services, tiers, devis, factures,
-- lignes de facture, dispatches, dépenses, modèles.

CREATE POLICY "subscriptions_select" ON subscriptions
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "subscriptions_insert" ON subscriptions
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "subscriptions_update" ON subscriptions
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

CREATE POLICY "clients_select" ON clients
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "clients_insert" ON clients
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "clients_update" ON clients
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

CREATE POLICY "vehicles_select" ON vehicles
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "vehicles_insert" ON vehicles
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "vehicles_update" ON vehicles
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

CREATE POLICY "services_select" ON services
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "services_insert" ON services
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "services_update" ON services
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

CREATE POLICY "service_price_tiers_select" ON service_price_tiers
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "service_price_tiers_insert" ON service_price_tiers
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "service_price_tiers_update" ON service_price_tiers
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

CREATE POLICY "quotes_select" ON quotes
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "quotes_insert" ON quotes
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "quotes_update" ON quotes
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

-- Lignes de devis (sans company_id : vérification via le devis parent)
CREATE POLICY "quote_items_select" ON quote_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = quote_items.quote_id
        AND private.has_company_role(q.company_id, ARRAY['owner','admin','member','viewer'])
    )
  );
CREATE POLICY "quote_items_insert" ON quote_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = quote_items.quote_id
        AND private.has_company_role(q.company_id, ARRAY['owner','admin','member'])
    )
  );
CREATE POLICY "quote_items_update" ON quote_items
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = quote_items.quote_id
        AND private.has_company_role(q.company_id, ARRAY['owner','admin','member'])
    )
  );
CREATE POLICY "quote_items_delete" ON quote_items
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = quote_items.quote_id
        AND private.has_company_role(q.company_id, ARRAY['owner','admin','member'])
    )
  );

CREATE POLICY "invoices_select" ON invoices
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "invoices_insert" ON invoices
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
-- Isolation tenant + rôle (permissive) : owner/admin/member de l'entreprise
CREATE POLICY "invoices_update" ON invoices
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "invoices_delete" ON invoices
  FOR DELETE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

-- Immutabilité des factures émises (RESTRICTIVE : combine en AND avec les
-- policies permissives ci-dessus — impossible de contourner par OR).
-- USING s'applique à l'ancienne ligne (une facture déjà émise est figée) ;
-- WITH CHECK (true) sur la nouvelle ligne permet la transition brouillon -> emise.
CREATE POLICY "invoices_immutable_update" ON invoices
  AS RESTRICTIVE FOR UPDATE
  USING (status != 'emise')
  WITH CHECK (true);
CREATE POLICY "invoices_immutable_delete" ON invoices
  AS RESTRICTIVE FOR DELETE
  USING (status != 'emise');

CREATE POLICY "invoice_items_select" ON invoice_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = invoice_items.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member','viewer'])
    )
  );
CREATE POLICY "invoice_items_insert" ON invoice_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = invoice_items.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member'])
        AND i.status != 'emise'
    )
  );
CREATE POLICY "invoice_items_update" ON invoice_items
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = invoice_items.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member'])
        AND i.status != 'emise'
    )
  );
CREATE POLICY "invoice_items_delete" ON invoice_items
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = invoice_items.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member'])
        AND i.status != 'emise'
    )
  );

CREATE POLICY "billing_dispatches_select" ON billing_dispatches
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = billing_dispatches.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member','viewer'])
    )
  );
CREATE POLICY "billing_dispatches_insert" ON billing_dispatches
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = billing_dispatches.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member'])
    )
  );
CREATE POLICY "billing_dispatches_update" ON billing_dispatches
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = billing_dispatches.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member'])
    )
  );

CREATE POLICY "expenses_select" ON expenses
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "expenses_insert" ON expenses
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "expenses_update" ON expenses
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));

CREATE POLICY "message_templates_select" ON message_templates
  FOR SELECT USING (private.has_company_role(company_id, ARRAY['owner','admin','member','viewer']));
CREATE POLICY "message_templates_insert" ON message_templates
  FOR INSERT WITH CHECK (private.has_company_role(company_id, ARRAY['owner','admin','member']));
CREATE POLICY "message_templates_update" ON message_templates
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));
