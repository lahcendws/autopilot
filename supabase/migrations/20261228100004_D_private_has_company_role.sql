-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.
-- Purpose: Adapt private.has_company_role to use JOIN with users.id instead of direct auth.uid() comparison.
-- SECURITY DEFINER function adapted for Model A (distinct identifiers).

-- Adaptation of private.company_role() to use Model A (JOIN users for auth_user_id check)
CREATE OR REPLACE FUNCTION private.company_role(p_company_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
SELECT cm.role
FROM public.company_members cm
JOIN public.users u ON u.id = cm.user_id
WHERE cm.company_id = p_company_id
  AND u.auth_user_id = auth.uid()
LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.has_company_role(p_company_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.company_members cm
    JOIN public.users u ON u.id = cm.user_id
    WHERE cm.company_id = p_company_id
      AND u.auth_user_id = auth.uid()
      AND cm.role = ANY(p_roles)
  );
$$;

-- Explicit ACLs: only authenticated sessions may call these functions
REVOKE ALL ON FUNCTION private.company_role(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.company_role(uuid) TO authenticated;
REVOKE ALL ON FUNCTION private.has_company_role(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_company_role(uuid, text[]) TO authenticated;