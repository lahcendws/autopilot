/*
Supersedes: nothing (new capability)
Called by: RPC endpoint POST /rest/v1/rpc/create_company_with_owner from authenticated users
Instruction: "Prévoir un mécanisme transactionnel sécurisé pour permettre à un utilisateur authentifié de créer une entreprise et d'en devenir automatiquement le premier owner."
Reads/Writes: public.companies (INSERT), public.users (INSERT), public.company_members (INSERT) — all in one transaction.
*/

-- Function: create_company_with_owner(name text, email text, siret text, full_name text)
-- Creates a company, a users row linked to auth.uid(), and a company_members row with role owner.
-- All operations happen atomically in one transaction.
-- SECURITY DEFINER with postgres owner (bypassrls) to bypass RLS during the insert sequence.
-- Guards: auth.uid() must not be NULL; role is hardcoded 'owner'; no arbitrary owner ID accepted.

CREATE OR REPLACE FUNCTION public.create_company_with_owner(
  p_name text,
  p_email text,
  p_siret text DEFAULT NULL,
  p_full_name text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_user_email text;
  v_company_id uuid;
  v_user_row_id uuid;
  v_member_id uuid;
  v_full_name text;
BEGIN
  -- Guard: authenticated user required
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required: auth.uid() is NULL' USING ERRCODE = '42501';
  END IF;

  -- Read email from auth.users (never trust a client-supplied email for the owner row)
  SELECT u.email INTO v_user_email
  FROM auth.users u
  WHERE u.id = v_uid;

  IF v_user_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user not found in auth.users' USING ERRCODE = '42501';
  END IF;

  v_full_name := COALESCE(NULLIF(btrim(p_full_name), ''), split_part(v_user_email, '@', 1));

  -- Guard: prevent duplicate company email
  IF EXISTS (SELECT 1 FROM public.companies c WHERE c.email = p_email) THEN
    RAISE EXCEPTION 'A company with email % already exists', p_email USING ERRCODE = '23505';
  END IF;

  -- Step 1: insert company
  INSERT INTO public.companies (name, email, siret)
  VALUES (p_name, p_email, p_siret)
  RETURNING id INTO v_company_id;

  -- Step 2: insert users row linked to auth.uid() for this company
  INSERT INTO public.users (company_id, auth_user_id, email, full_name, role, active)
  VALUES (v_company_id, v_uid, v_user_email, v_full_name, 'owner', true)
  RETURNING id INTO v_user_row_id;

  -- Step 3: insert company_members row with role hardcoded to 'owner'
  INSERT INTO public.company_members (company_id, user_id, role)
  VALUES (v_company_id, v_user_row_id, 'owner')
  RETURNING id INTO v_member_id;

  -- Return created identifiers
  RETURN jsonb_build_object(
    'company_id', v_company_id,
    'user_id', v_user_row_id,
    'member_id', v_member_id,
    'role', 'owner'
  );
END;
$$;

-- Grant EXECUTE only to authenticated
REVOKE EXECUTE ON FUNCTION public.create_company_with_owner(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_company_with_owner(text, text, text, text) TO authenticated;

COMMENT ON FUNCTION public.create_company_with_owner(text, text, text, text) IS
  'Atomic company creation with automatic first-owner assignment. User identified from auth.uid() only. Role hardcoded to owner.';