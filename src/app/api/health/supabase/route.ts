export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL

  if (!url) {
    return Response.json(
      { ok: false, error: 'Supabase URL missing' },
      { status: 500 }
    )
  }

  try {
    const response = await fetch(
      new URL('/auth/v1/health', url),
      { cache: 'no-store' }
    )

    return Response.json(
      {
        service: 'Supabase Auth',
        ok: response.ok,
        upstreamStatus: response.status,
      },
      { status: response.ok ? 200 : 502 }
    )
  } catch {
    return Response.json(
      {
        service: 'Supabase Auth',
        ok: false,
        error: 'Unable to reach local Supabase',
      },
      { status: 502 }
    )
  }
}
