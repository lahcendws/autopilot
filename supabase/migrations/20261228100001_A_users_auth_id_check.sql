-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou AutoPilot.
-- Purpose: Constrain users.auth_user_id (NOT NULL + FK to auth.users(id)) so RLS works under Model A.
-- Model A: users.id and users.auth_user_id are distinct identifiers by design — they are never equated.

DO $$
BEGIN
    -- Step 1: Add NOT NULL constraint to users.auth_user_id
    ALTER TABLE public.users
    ALTER COLUMN auth_user_id SET NOT NULL;

    -- Step 2: Add FK constraint to auth.users(id)
    ALTER TABLE public.users
    ADD CONSTRAINT users_auth_user_id_fk
    FOREIGN KEY (auth_user_id) REFERENCES auth.users(id);

    -- No backfill: users.auth_user_id ≠ users.id by design (Model A)
END $$;

-- After this migration, we will create the fix for create_company_with_owner
-- to use users.id instead of auth.uid() for company_members.user_id