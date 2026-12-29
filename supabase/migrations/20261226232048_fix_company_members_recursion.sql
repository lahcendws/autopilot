/*
Supersedes: migration 20261226100009_rls_policies.sql sections for company_members policies
Called by: `npx supabase migration up --local` applied to local Supabase instance (port 55422)
Instruction: Fix infinite recursion (42P17) in company_members policies without disabling RLS or modifying migrations 001-009.
Reads: public.company_members table via private.has_company_role (SECURITY DEFINER, owned by postgres with bypassrls).
Writes: drops old recursive policies, adds replacement policies on company_members.
*/

-- Fix infinite recursion (42P17) in company_members policies.
-- The original policies contained self-referencing subqueries:
--   SELECT ... FROM company_members cm WHERE cm.company_id = company_members.company_id
-- inside policies ON company_members. Evaluating the policy re-queries company_members,
-- which re-applies RLS on company_members, which re-evaluates the policy: infinite recursion.
-- Fix: replace self-referencing subqueries with calls to private.has_company_role, which is
-- SECURITY DEFINER owned by postgres (table owner with rolbypassrls), so its read of
-- company_members does not apply RLS and cannot recurse.

DROP POLICY IF EXISTS "company_members_select" ON public.company_members;
DROP POLICY IF EXISTS "company_members_insert" ON public.company_members;
DROP POLICY IF EXISTS "company_members_update" ON public.company_members;
DROP POLICY IF EXISTS "company_members_delete" ON public.company_members;
DROP POLICY IF EXISTS "company_members_select_fixed" ON public.company_members;
DROP POLICY IF EXISTS "company_members_insert_fixed" ON public.company_members;
DROP POLICY IF EXISTS "company_members_update_fixed" ON public.company_members;
DROP POLICY IF EXISTS "company_members_delete_fixed" ON public.company_members;

-- 1. company_members_select: user sees own row; owner sees all rows of their company
CREATE POLICY "company_members_select_fixed" ON public.company_members
FOR SELECT USING (
  public.company_members.user_id = auth.uid()
  OR private.has_company_role(public.company_members.company_id, ARRAY['owner'])
);

-- 2. company_members_insert: owner/admin of target company can add members (not self)
CREATE POLICY "company_members_insert_fixed" ON public.company_members
FOR INSERT WITH CHECK (
  private.has_company_role(public.company_members.company_id, ARRAY['owner', 'admin'])
  AND public.company_members.user_id <> auth.uid()
);

-- 3. company_members_update: owner/admin of target company can edit members (not self)
CREATE POLICY "company_members_update_fixed" ON public.company_members
FOR UPDATE USING (
  private.has_company_role(public.company_members.company_id, ARRAY['owner', 'admin'])
  AND public.company_members.user_id <> auth.uid()
)
WITH CHECK (
  private.has_company_role(public.company_members.company_id, ARRAY['owner', 'admin'])
  AND public.company_members.user_id <> auth.uid()
);

-- 4. company_members_delete: owner of target company can remove members (not self)
CREATE POLICY "company_members_delete_fixed" ON public.company_members
FOR DELETE USING (
  private.has_company_role(public.company_members.company_id, ARRAY['owner'])
  AND public.company_members.user_id <> auth.uid()
);