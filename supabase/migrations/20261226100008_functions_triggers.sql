-- DRAFT MIGRATION 008 — fonctions et triggers
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.

-- Schéma private pour les fonctions auxiliaires (hors portée PostgREST)
CREATE SCHEMA IF NOT EXISTS private;

-- Fonction d'appartenance : vérifie si l'utilisateur authentifié
-- (auth.uid()) est membre de l'entreprise p_company_id via company_members.
-- SECURITY INVOKER (défaut) : s'exécute avec les droits de l'appelant ;
-- le RLS de company_members s'applique à sa requête interne.
-- Pas de récursion : la policy SELECT de company_members n'appelle pas
-- cette fonction (elle filtre uniquement via company_members lui-même).
-- search_path est vidé (SET search_path = '') pour forcer les noms
-- de schéma qualifiés (public.company_members).
-- La source de vérité du rôle d'entreprise est company_members.role.
CREATE OR REPLACE FUNCTION private.is_company_member(p_company_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_member_uuid uuid;
BEGIN
  SELECT user_id INTO v_member_uuid
  FROM public.company_members
  WHERE company_id = p_company_id
    AND user_id = auth.uid();
  RETURN v_member_uuid IS NOT NULL;
END;
$$;

-- Sécurisation des permissions de la fonction et du schéma
REVOKE EXECUTE ON FUNCTION private.is_company_member(uuid) FROM PUBLIC, anon;
REVOKE USAGE ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_company_member(uuid) TO authenticated;

-- Rôle de l'utilisateur authentifié dans une entreprise (source de vérité :
-- company_members.role). SECURITY DEFINER : la lecture de company_members
-- contourne le RLS de cette table, ce qui évite toute récursion lorsqu'une
-- policy de company_members appelle cette fonction.
CREATE OR REPLACE FUNCTION private.company_role(p_company_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role
  FROM public.company_members
  WHERE company_id = p_company_id
    AND user_id = auth.uid()
  LIMIT 1;
$$;

-- Vrai si l'utilisateur authentifié possède l'un des rôles listés dans
-- l'entreprise p_company_id. SECURITY DEFINER (voir company_role).
CREATE OR REPLACE FUNCTION private.has_company_role(p_company_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.company_members
    WHERE company_id = p_company_id
      AND user_id = auth.uid()
      AND role = ANY (p_roles)
  );
$$;

REVOKE EXECUTE ON FUNCTION private.company_role(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.has_company_role(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.company_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_company_role(uuid, text[]) TO authenticated;

-- Fonction : mettre à jour updated_at à chaque modification
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Appliquer le trigger updated_at sur toutes les tables transactionnelles
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY[
    'companies', 'users', 'company_members', 'company_invitations',
    'subscriptions', 'clients', 'vehicles', 'services', 'service_price_tiers',
    'quotes', 'quote_items', 'invoices', 'invoice_items', 'billing_dispatches',
    'appointments', 'expenses', 'message_templates'
  ]) LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trigger_update_updated_at ON %I', tbl);
    EXECUTE format(
      'CREATE TRIGGER trigger_update_updated_at BEFORE UPDATE ON %I '
      'FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', tbl);
  END LOOP;
END $$;

-- Fonction : vérifier les limites de souscription (remplace les CHECK sous-requêtes invalides)
CREATE OR REPLACE FUNCTION check_subscription_limits()
RETURNS trigger AS $$
BEGIN
  IF NEW.seats_used > (SELECT seats_limit FROM companies WHERE id = NEW.company_id) THEN
    RAISE EXCEPTION 'seats_used (%) exceeds company seats_limit (%)',
      NEW.seats_used, (SELECT seats_limit FROM companies WHERE id = NEW.company_id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_check_subscription_limits
BEFORE INSERT OR UPDATE ON subscriptions
FOR EACH ROW EXECUTE FUNCTION check_subscription_limits();
