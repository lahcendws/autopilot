-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.
-- Purpose: Adapt private.is_company_member to use JOIN with users.id instead of direct auth.uid() comparison.
-- SECURITY DEFINER function adapted for Model A (distinct identifiers).

CREATE OR REPLACE FUNCTION private.is_company_member(p_company_id uuid)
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
);
$$;

-- Explicit ACLs: only authenticated sessions may call this function
REVOKE ALL ON FUNCTION private.is_company_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_company_member(uuid) TO authenticated;