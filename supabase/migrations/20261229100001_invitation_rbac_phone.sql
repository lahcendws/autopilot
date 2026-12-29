-- DRAFT MIGRATION 010 — invitations RBAC : téléphone (whatsapp), invité_par, RLS rôle
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou Qlyo.
-- Ne modifie pas les migrations 001-009.

-- Canal de contact whatsapp : téléphone optionnel en complément de l'email.
ALTER TABLE company_invitations ADD COLUMN IF NOT EXISTS phone TEXT;

-- Qui a émis l'invitation : permet de vérifier ses droits au moment de l'acceptation.
ALTER TABLE company_invitations ADD COLUMN IF NOT EXISTS invited_by_user_id UUID REFERENCES users(id);

-- Au moins un canal de contact est requis (mail OU whatsapp).
ALTER TABLE company_invitations DROP CONSTRAINT IF EXISTS company_invitations_email_or_phone;
ALTER TABLE company_invitations
  ADD CONSTRAINT company_invitations_email_or_phone
  CHECK (email IS NOT NULL OR phone IS NOT NULL);

-- L'email n'est plus strictement obligatoire : une invitation peut être envoyée par whatsapp.
ALTER TABLE company_invitations ALTER COLUMN email DROP NOT NULL;

-- RLS insertion : seuls owner et admin peuvent inviter, et le rôle proposé
-- doit être autorisé par rapport au rôle de l'inviteur (vérifié en base).
-- owner → admin, member   |   admin → member   |   member/viewer → rien.
DROP POLICY IF EXISTS "company_invitations_insert" ON company_invitations;
CREATE POLICY "company_invitations_insert" ON company_invitations
  FOR INSERT WITH CHECK (
    private.has_company_role(company_id, ARRAY['owner', 'admin'])
    AND (
      (private.company_role(company_id) = 'owner' AND role IN ('admin', 'member'))
      OR (private.company_role(company_id) = 'admin' AND role = 'member')
    )
  );

-- RLS mise à jour : seuls owner et admin de l'entreprise peuvent gérer
-- une invitation (annuler / renvoyer). Le rôle ne se modifie jamais après
-- création (contrôlé côté API : le rôle est figé à l'acceptation).
DROP POLICY IF EXISTS "company_invitations_update" ON company_invitations;
CREATE POLICY "company_invitations_update" ON company_invitations
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner', 'admin']));

-- RLS suppression : annulation d'invitation réservée aux owner/admin.
DROP POLICY IF EXISTS "company_invitations_delete" ON company_invitations;
CREATE POLICY "company_invitations_delete" ON company_invitations
  FOR DELETE USING (private.has_company_role(company_id, ARRAY['owner', 'admin']));

-- RLS acceptation d'invitation : l'utilisateur authentifié peut s'insérer
-- lui-même dans company_members s'il est le destinataire d'une invitation
-- en attente pour cette entreprise, et doit reprendre exactement le rôle de
-- l'invitation (recopie du rôle à l'acceptation, jamais modifiable par lui).
CREATE POLICY "company_members_accept_invitation" ON company_members
  FOR INSERT WITH CHECK (
    company_members.user_id = (
      SELECT id FROM public.users WHERE auth_user_id = auth.uid()
    )
    AND company_members.active = true
    AND company_members.role = (
      SELECT ci.role
      FROM public.company_invitations ci
      WHERE ci.company_id = company_members.company_id
        AND ci.accepted = false
        AND (ci.expires_at IS NULL OR ci.expires_at > now())
        AND (
          (ci.email IS NOT NULL AND ci.email = (SELECT email FROM public.users WHERE auth_user_id = auth.uid()))
          OR (ci.phone IS NOT NULL AND ci.phone = (SELECT phone FROM public.users WHERE auth_user_id = auth.uid()))
        )
      LIMIT 1
    )
    AND EXISTS (
      SELECT 1 FROM public.company_invitations ci
      WHERE ci.company_id = company_members.company_id
        AND ci.accepted = false
        AND (ci.expires_at IS NULL OR ci.expires_at > now())
        AND (
          (ci.email IS NOT NULL AND ci.email = (SELECT email FROM public.users WHERE auth_user_id = auth.uid()))
          OR (ci.phone IS NOT NULL AND ci.phone = (SELECT phone FROM public.users WHERE auth_user_id = auth.uid()))
        )
    )
  );

-- Index sur le token et invited_by pour les requêtes d'acceptation.
CREATE INDEX IF NOT EXISTS idx_company_invitations_token ON company_invitations(token);
CREATE INDEX IF NOT EXISTS idx_company_invitations_invited_by ON company_invitations(invited_by_user_id);

-- L'utilisateur peut lire sa propre ligne users (nécessaire pour matcher
-- une invitation par email/whatsApp avant d'être membre de l'entreprise).
CREATE POLICY "users_select_own_row" ON users
  FOR SELECT USING (auth_user_id = auth.uid());

-- RLS acceptation d'invitation sur company_invitations : le destinataire
-- peut passer son invitation en accepted = true (et renseigner accepted_at).
CREATE POLICY "company_invitations_accept" ON company_invitations
  FOR UPDATE
  USING (
    accepted = false
    AND (
      (email IS NOT NULL AND email = (SELECT email FROM public.users WHERE auth_user_id = auth.uid()))
      OR (phone IS NOT NULL AND phone = (SELECT phone FROM public.users WHERE auth_user_id = auth.uid()))
    )
  )
  WITH CHECK (
    accepted = true
    AND accepted_at IS NOT NULL
  );
