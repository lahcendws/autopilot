-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.
-- Purpose: Replace all RLS policies that compare auth.uid() directly with company_members.user_id.
-- Under Model A: company_members.user_id = users.id (internal UUID), while auth.uid() = auth.users id.
-- Dependencies: migration C (private.current_user_internal_id()), migration D (private.company_role(), private.has_company_role()).
-- These policies must be applied AFTER C and D.

-- --- company_members policies -------------------------------------------------

-- Select: member sees own row; owner sees all rows of their company.
DROP POLICY IF EXISTS company_members_select_fixed ON public.company_members;
CREATE POLICY company_members_select_fixed
ON public.company_members
FOR SELECT
TO public
USING (
    user_id = (SELECT private.current_user_internal_id())
    OR private.has_company_role(company_id, ARRAY['owner'::text])
);

-- Insert: owner/admin can add members.
DROP POLICY IF EXISTS company_members_insert_fixed ON public.company_members;
CREATE POLICY company_members_insert_fixed
ON public.company_members
FOR INSERT
TO public
WITH CHECK (
    private.has_company_role(company_id, ARRAY['owner'::text, 'admin'::text])
);

-- Update: owner/admin can update members.
DROP POLICY IF EXISTS company_members_update_fixed ON public.company_members;
CREATE POLICY company_members_update_fixed
ON public.company_members
FOR UPDATE
TO public
USING (
    private.has_company_role(company_id, ARRAY['owner'::text, 'admin'::text])
)
WITH CHECK (
    private.has_company_role(company_id, ARRAY['owner'::text, 'admin'::text])
);

-- Delete: owner can remove members; never delete oneself.
DROP POLICY IF EXISTS company_members_delete_fixed ON public.company_members;
CREATE POLICY company_members_delete_fixed
ON public.company_members
FOR DELETE
TO public
USING (
    private.has_company_role(company_id, ARRAY['owner'::text])
    AND user_id <> (SELECT private.current_user_internal_id())
);

-- --- companies policies -------------------------------------------------------

-- Select/delete/update: owner of the company can manage their company.
DROP POLICY IF EXISTS companies_select ON public.companies;
CREATE POLICY companies_select
ON public.companies
FOR SELECT
TO public
USING (
    EXISTS (
        SELECT 1
        FROM public.company_members cm
        WHERE cm.company_id = companies.id
          AND cm.user_id = (SELECT private.current_user_internal_id())
          AND cm.role = 'owner'::text
    )
);

DROP POLICY IF EXISTS companies_delete ON public.companies;
CREATE POLICY companies_delete
ON public.companies
FOR DELETE
TO public
USING (
    EXISTS (
        SELECT 1
        FROM public.company_members cm
        WHERE cm.company_id = companies.id
          AND cm.user_id = (SELECT private.current_user_internal_id())
          AND cm.role = 'owner'::text
    )
);

DROP POLICY IF EXISTS companies_update ON public.companies;
CREATE POLICY companies_update
ON public.companies
FOR UPDATE
TO public
USING (
    EXISTS (
        SELECT 1
        FROM public.company_members cm
        WHERE cm.company_id = companies.id
          AND cm.user_id = (SELECT private.current_user_internal_id())
          AND cm.role = 'owner'::text
    )
);

-- Note: companies_insert is handled separately (phase E4.4.4-C: REVOKE INSERT ON public.companies), not by a RLS policy here.
