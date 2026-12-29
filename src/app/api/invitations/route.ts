import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { canInvite } from '@/features/invitations/rbac'

const inviteSchema = z.object({
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  role: z.enum(['owner', 'admin', 'member', 'viewer']),
  company_id: z.string().uuid('Entreprise invalide'),
})

export async function POST(request: NextRequest) {
  const supabase = await createClient()

  const { data: { session }, error: sessionError } =
    await supabase.auth.getSession()
  if (sessionError || !session?.user) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
  }

  const body = await request.json()
  const parsed = inviteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Données invalides', details: parsed.error.flatten() },
      { status: 400 },
    )
  }

  const { email, phone, role, company_id } = parsed.data
  if (!email && !phone) {
    return NextResponse.json(
      { error: 'Un email ou un numéro WhatsApp est requis' },
      { status: 400 },
    )
  }

  // Récupérer l'utilisateur interne et son rôle dans l'entreprise.
  const { data: userRow } = await supabase
    .from('users')
    .select('id, company_id, role')
    .eq('auth_user_id', session.user.id)
    .single()

  if (!userRow || userRow.company_id !== company_id) {
    return NextResponse.json(
      { error: 'Vous n\'appartenez pas à cette entreprise' },
      { status: 403 },
    )
  }

  // Vérification en base : le rôle invité doit être autorisé par le rôle de l'inviteur.
  if (!canInvite(userRow.role, role)) {
    return NextResponse.json(
      { error: 'Ce rôle ne peut pas être invité par votre rôle' },
      { status: 403 },
    )
  }

  const token = crypto.randomUUID()
  const expires_at = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  const { data: invitation, error } = await supabase
    .from('company_invitations')
    .insert({
      company_id,
      email: email || null,
      phone: phone || null,
      role,
      token,
      invited_by_user_id: userRow.id,
      expires_at,
    })
    .select('id, email, phone, role, token, expires_at, created_at')
    .single()

  if (error) {
    return NextResponse.json(
      { error: 'Impossible de créer l\'invitation', details: error.message },
      { status: 400 },
    )
  }

  return NextResponse.json({ invitation }, { status: 201 })
}
