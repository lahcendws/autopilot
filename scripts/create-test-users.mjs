/**
 * Crée (ou répare) les utilisateurs de test de l'application AutoPilot via l'API d'administration Supabase,
 * puis vérifie que chacun peut se connecter (signInWithPassword).
 *
 * LOCAL UNIQUEMENT : refuse de s'exécuter si l'URL n'est pas 127.0.0.1 / localhost.
 *
 * Usage (depuis la racine du projet) :
 *   node scripts/create-test-users.mjs
 *
 * Le script lit .env.local (URL depuis NEXT_PUBLIC_SUPABASE_URL, service role key depuis
 * SUPABASE_SERVICE_ROLE_KEY ou depuis le docker.env de supabase). Si Supabase n'est pas
 * accessible, il tente `supabase start` puis retry.
 *
 * Il crée les comptes auth + les lignes publiques `users`, puis vérifie la connexion de chacun.
 */
import { existsSync, readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { parseEnv } from 'node:util'
import { createClient } from '@supabase/supabase-js'

const ENV_FILE = process.env.ENV_FILE ?? '.env.local'
if (existsSync(ENV_FILE)) {
  Object.assign(process.env, parseEnv(readFileSync(ENV_FILE, 'utf8').replace(/^\uFEFF/, '')))
  console.log(`Variables lues depuis ${ENV_FILE}`)
} else {
  console.warn(`${ENV_FILE} introuvable (dossier courant : ${process.cwd()}) : variables de la session utilisées.`)
}

let url = process.env.NEXT_PUBLIC_SUPABASE_URL
let serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

// Fallback : récupérer la service role key depuis le docker.env de supabase.
if (!serviceRoleKey) {
  const secretsDir = 'supabase/.temp/start-secrets'
  if (existsSync(secretsDir)) {
    const entries = await import('node:fs/promises').then((fs) => fs.readdir(secretsDir))
    for (const entry of entries) {
      const candidate = `${secretsDir}/${entry}/env/docker.env`
      if (existsSync(candidate)) {
        const env = parseEnv(readFileSync(candidate, 'utf8').replace(/^\uFEFF/, ''))
        serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY
        console.log(`Service role key lue depuis ${candidate}`)
        break
      }
    }
  }
}

if (!url || !anonKey || !serviceRoleKey) {
  console.error('NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY et SUPABASE_SERVICE_ROLE_KEY sont requis.')
  process.exit(1)
}

// Garde-fou : ces comptes ont un mot de passe connu, ils ne doivent jamais exister sur un projet distant.
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(url)) {
  console.error(`Abandon : l'URL Supabase n'est pas locale (hôte : ${new URL(url).host}).`)
  process.exit(1)
}

const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })

// Utilisateurs attendus par le seed SQL de l'application (supabase/seed.sql).
const PASSWORD = process.env.TEST_PASSWORD ?? 'password123'
const COMPANY_ID = 'c1111111-1111-1111-1111-111111111111'
const USERS = [
  { id: 'b1111111-2222-2222-2222-222222222222', email: 'proprietaire@AutoPilot-detail.fr', first: 'Jean', last: 'Dupont', role: 'owner' },
  { id: 'c2222222-2222-2222-2222-222222222222', email: 'admin@AutoPilot-detail.fr', first: 'Sophie', last: 'Martin', role: 'admin' },
  { id: 'd2222222-2222-2222-2222-222222222222', email: 'technicien@AutoPilot-detail.fr', first: 'Lucas', last: 'Bernard', role: 'member' },
  { id: 'e2222222-2222-2222-2222-222222222222', email: 'observateur@AutoPilot-detail.fr', first: 'Claire', last: 'Petit', role: 'viewer' },
]

function explain(err) {
  return [err?.name, err?.status !== undefined ? `statut ${err.status}` : null, err?.message].filter(Boolean).join(' · ')
}

async function testReachable() {
  try {
    const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: serviceRoleKey } })
    return res.ok
  } catch {
    return false
  }
}

async function waitForSupabase(timeoutMs = 120000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await testReachable()) return true
    await new Promise((r) => setTimeout(r, 2000))
  }
  return false
}

if (!(await testReachable())) {
  console.log('Supabase inaccessible. Lancement de `supabase start`…')
  try {
    execSync('npx supabase start', {
      cwd: process.cwd(),
      stdio: 'pipe',
      encoding: 'utf8',
      timeout: 180000,
    })
  } catch (err) {
    const output = err.stdout ? err.stdout.toString() : ''
    const stderr = err.stderr ? err.stderr.toString() : ''
    console.error(`Échec de supabase start : ${err.message}`)
    console.error(output)
    console.error(stderr)
    process.exit(1)
  }
  if (!(await waitForSupabase())) {
    console.error(`Impossible de joindre ${url} après démarrage. Vérifiez que Docker est en cours.`)
    process.exit(1)
  }
  console.log(`Supabase joignable sur ${url}.`)
}

async function assertReachable() {
  if (!(await testReachable())) {
    console.error(`Impossible de joindre ${url}. Vérifiez que supabase est démarré (supabase start).`)
    process.exit(1)
  }
  const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: serviceRoleKey } })
  console.log(`Supabase joignable sur ${url} (HTTP ${res.status})`)
}

async function ensureAuthUser({ id, email, first, last, role }) {
  const attrs = {
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { first_name: first, last_name: last, full_name: `${first} ${last}`, role },
  }

  const { data, error } = await admin.auth.admin.createUser({ id, ...attrs })
  if (!error) {
    if (data.user.id !== id) throw new Error(`${email} créé avec l'id ${data.user.id} au lieu de ${id}`)
    return 'créé'
  }

  if (/already|exists|registered/i.test(error.message)) {
    const { error: upErr } = await admin.auth.admin.updateUserById(id, { password: PASSWORD, email_confirm: true, user_metadata: attrs.user_metadata })
    if (upErr) throw upErr
    return 'déjà présent, mis à jour'
  }
  throw error
}

async function ensureCompany() {
  const now = new Date().toISOString()
  const { error } = await admin
    .from('companies')
    .upsert({
      id: COMPANY_ID,
      name: 'AutoPilot Detail Auto',
      email: 'contact@AutoPilot-detail.fr',
      subscription_status: 'active',
      plan_code: 'starter',
      seats_limit: 10,
      vat_exemption: false,
      booking_enabled: true,
      created_at: now,
      updated_at: now,
    }, { onConflict: 'id' })

  if (error) throw error
  return 'company upsertée'
}

async function ensureCompanyMembers() {
  const now = new Date().toISOString()
  const members = USERS.map((u, i) => ({
    id: [
      'f2222222-2222-2222-2222-222222222222',
      'a3333333-3333-3333-3333-333333333333',
      'b3333333-3333-3333-3333-333333333333',
      'c3333333-3333-3333-3333-333333333333',
    ][i],
    company_id: COMPANY_ID,
    user_id: u.id,
    role: u.role,
    joined_at: now,
    active: true,
  }))
  const { error } = await admin.from('company_members').upsert(members, { onConflict: 'id' })
  if (error) throw error
  return 'company_members upsertés'
}

async function ensurePublicUser({ id, email, first, last, role }) {
  const full_name = `${first} ${last}`
  const now = new Date().toISOString()

  // Le service role key bypass RLS : upsert direct dans la table publique users.
  const { error } = await admin
    .from('users')
    .upsert({
      id,
      auth_user_id: id,
      company_id: COMPANY_ID,
      email,
      phone: null,
      full_name,
      role,
      active: true,
      last_login: null,
      created_at: now,
      updated_at: now,
    }, { onConflict: 'id' })

  if (error) throw error
  return 'public user upserté'
}

async function testConnexion({ email }) {
  const { data, error } = await client.auth.signInWithPassword({ email, password: PASSWORD })
  if (error) return `ÉCHEC connexion — ${explain(error)}`
  if (!data.user) return 'ÉCHEC connexion — aucun utilisateur renvoyé'
  await client.auth.signOut()
  return `connecté (${data.user.email})`
}

await assertReachable()
await ensureCompany()

let failed = 0
for (const user of USERS) {
  let statut
  try {
    statut = await ensureAuthUser(user)
    await ensurePublicUser(user)
  } catch (err) {
    failed++
    console.error(`${user.email} : ÉCHEC — ${explain(err)}`)
    continue
  }
  const connexion = await testConnexion(user)
  console.log(`${user.email} : ${statut} · ${connexion}`)
}

if (failed) {
  console.error(`\n${failed} utilisateur(s) non créé(s). Vérifie : supabase status, puis l'URL ${url}`)
  process.exit(1)
}

await ensureCompanyMembers()
console.log('\nUtilisateurs de test prêts et connexions vérifiées.')
