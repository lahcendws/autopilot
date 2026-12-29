import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const paramsSchema = z.object({
  id: z.string().uuid('ID d\'invitation invalide'),
})

export async function DELETE(
  request: NextRequest,
  route: { params: Promise<{ id: string }> | { id: string } },
) {
  const supabase = await createClient()

  const { data: { session }, error: sessionError } =
    await supabase.auth.getSession()
  if (sessionError || !session?.user) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
  }

  const resolvedParams = await Promise.resolve(route.params)
  const parsed = paramsSchema.safeParse(resolvedParams)
  if (!parsed.success) {
    return NextResponse.json({ error: 'ID d\'invitation invalide' }, { status: 400 })
  }

  const { data: invitation } = await supabase
    .from('company_invitations')
    .select('company_id')
    .eq('id', parsed.data.id)
    .eq('accepted', false)
    .single()

  if (!invitation) {
    return NextResponse.json({ error: 'Invitation introuvable' }, { status: 404 })
  }

  const { data: userRow } = await supabase
    .from('users')
    .select('role')
    .eq('auth_user_id', session.user.id)
    .single()

  if (!userRow || (userRow.role !== 'owner' && userRow.role !== 'admin')) {
    return NextResponse.json(
      { error: 'Réservé au propriétaire et à l\'administrateur' },
      { status: 403 },
    )
  }

  const { error } = await supabase
    .from('company_invitations')
    .delete()
    .eq('id', parsed.data.id)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  return NextResponse.json({ ok: true })
}
