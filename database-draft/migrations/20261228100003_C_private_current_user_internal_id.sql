-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.
-- Purpose: Securely retrieve users.id from auth.uid() for RLS policies.
-- SECURITY DEFINER function owned by a role with RLS bypass privileges.
-- Returns users.id for the current authenticated user.

CREATE OR REPLACE FUNCTION private.current_user_internal_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
    v_user_id uuid;
BEGIN
    -- Find the user record by matching auth_user_id to the current session's auth.uid()
    SELECT u.id INTO v_user_id
    FROM public.users u
    WHERE u.auth_user_id = auth.uid();
    
    -- Should not return NULL if auth.uid() is valid
    RETURN v_user_id;
END;
$$;

-- Explicit ACLs: only authenticated sessions may call this function
REVOKE ALL ON FUNCTION private.current_user_internal_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_user_internal_id() TO authenticated;