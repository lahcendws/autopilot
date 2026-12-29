import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const acceptSchema = z.object({
  token: z.string().uuid('Token d\'invitation invalide'),
})

export async function POST(request: NextRequest) {
  const supabase = await createClient()

  const { data: { session }, error: sessionError } =
    await supabase.auth.getSession()
  if (sessionError || !session?.user) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
  }

  const body = await request.json()
  const { token } = acceptSchema.parse(body)

  // Récupérer l'utilisateur interne (sa ligne est lisible via la policy own-row).
  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('id, email, phone, company_id')
    .eq('auth_user_id', session.user.id)
    .single()

  if (userError || !userRow) {
    return NextResponse.json({ error: 'Utilisateur introuvable' }, { status: 404 })
  }

  // Invitation en attente, non expirée.
  const { data: invitation, error: invError } = await supabase
    .from('company_invitations')
    .select('id, company_id, email, phone, role, accepted, expires_at')
    .eq('token', token)
    .eq('accepted', false)
    .single()

  if (invError || !invitation) {
    return NextResponse.json(
      { error: 'Invitation introuvable ou déjà acceptée' },
      { status: 404 },
    )
  }

  if (
    invitation.expires_at &&
    new Date(invitation.expires_at) < new Date()
  ) {
    return NextResponse.json(
      { error: 'Invitation expirée' },
      { status: 410 },
    )
  }

  // Le destinataire doit correspondre (email ou whatsapp).
  const matchesEmail =
    invitation.email && userRow.email && invitation.email === userRow.email
  const matchesPhone =
    invitation.phone && userRow.phone && invitation.phone === userRow.phone
  if (!matchesEmail && !matchesPhone) {
    return NextResponse.json(
      { error: 'Cette invitation n\'est pas destinée à votre compte' },
      { status: 403 },
    )
  }

  // 1. Créer l'adhésion avec le rôle de l'invitation (recopie du rôle).
  //    Autorisé par la policy company_members_accept_invitation (RLS).
  const { error: memberError } = await supabase
    .from('company_members')
    .insert({
      company_id: invitation.company_id,
      user_id: userRow.id,
      role: invitation.role,
      active: true,
    })

  if (memberError) {
    return NextResponse.json(
      { error: 'Impossible d\'enregistrer l\'adhésion', details: memberError.message },
      { status: 400 },
    )
  }

  // 2. Marquer l'invitation acceptée (policy company_invitations_accept).
  const { error: acceptError } = await supabase
    .from('company_invitations')
    .update({ accepted: true, accepted_at: new Date().toISOString() })
    .eq('id', invitation.id)

  if (acceptError) {
    return NextResponse.json(
      { error: 'Impossible de valider l\'invitation', details: acceptError.message },
      { status: 400 },
    )
  }

  return NextResponse.json({
    invitation: { id: invitation.id, role: invitation.role, accepted: true },
    company_id: invitation.company_id,
  })
}
