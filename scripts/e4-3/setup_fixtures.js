/*
Supersedes: previous setup_fixtures.js (rewritten to insert rows into public.users
and public.company_members, which were missing; the prior version only created
auth users, leaving the RLS helper functions (private.has_company_role) always
returning false, breaking all tenant tests).
Purpose: Creates temp auth users (A-F), companies (A, B), public.users rows,
company_members assignments, and sample clients/services for E4.3 tests.
Reads/Writes: Writes ./scripts/e4-3/fixtures.json for tests to consume.
Caller: scripts/e4-3/run_all.js (setup -> test -> cleanup).
Instruction: "Préparer et exécuter des tests reproductibles... Étape E4.3.2 — Préparation des comptes et données de test."
*/
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:55421';
const PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SERVICE_ROLE_KEY) {
  console.error("SUPABASE_SERVICE_ROLE_KEY is required");
  process.exit(1);
}

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function main() {
  console.log("=== Setting up E4.3 Test Fixtures ===");
  const prefix = `E43_TEST_${Date.now()}_`;

  // 1. Create Auth Users
  const userDefs = [
    { key: 'userA', email: `${prefix}userA@example.com`, role: 'owner', company: 'A' },
    { key: 'userB', email: `${prefix}userB@example.com`, role: 'admin', company: 'A' },
    { key: 'userC', email: `${prefix}userC@example.com`, role: 'member', company: 'A' },
    { key: 'userD', email: `${prefix}userD@example.com`, role: 'viewer', company: 'A' },
    { key: 'userE', email: `${prefix}userE@example.com`, role: 'owner', company: 'B' },
    { key: 'userF', email: `${prefix}userF@example.com`, role: 'viewer', company: null }
  ];

  const createdUsers = {};

  for (const u of userDefs) {
    const { data, error } = await adminClient.auth.admin.createUser({
      email: u.email,
      password: 'Password123!',
      email_confirm: true
    });
    if (error) throw new Error(`Failed to create ${u.email}: ${error.message}`);

    const anonClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: authData, error: authError } = await anonClient.auth.signInWithPassword({
      email: u.email,
      password: 'Password123!'
    });
    if (authError) throw new Error(`Failed to sign in ${u.email}: ${authError.message}`);

    createdUsers[u.key] = {
      id: data.user.id,
      email: u.email,
      token: authData.session.access_token,
      company: u.company,
      role: u.role
    };
  }

  // 2. Create Companies A and B
  const { data: compA, error: errA } = await adminClient.from('companies').insert({
    name: `${prefix}Company_A`,
    email: `${prefix}compA@example.com`,
    siret: '12345678901234'
  }).select().single();
  if (errA) throw new Error(`Failed to create Company A: ${errA.message}`);

  const { data: compB, error: errB } = await adminClient.from('companies').insert({
    name: `${prefix}Company_B`,
    email: `${prefix}compB@example.com`,
    siret: '98765432109876'
  }).select().single();
  if (errB) throw new Error(`Failed to create Company B: ${errB.message}`);

  // 3. Attach Members: insert public.users rows (FK target) and company_members rows
  for (const u of userDefs) {
    const created = createdUsers[u.key];
    const companyId = u.company === 'A' ? compA.id : (u.company === 'B' ? compB.id : null);
    // public.users.company_id is NOT NULL — for userF (no company) we insert with
    // compA.id as placeholder; userF's "no company" state is expressed by the absence
    // of a company_members row (which is what all RLS policies check).
    const uCompId = companyId || compA.id;
    const { error: uErr } = await adminClient.from('users').insert({
      id: created.id,
      auth_user_id: created.id,
      company_id: uCompId,
      email: created.email,
      full_name: `User ${u.key.slice(-1).toUpperCase()}`,
      role: u.role,
      active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    if (uErr) throw new Error(`Failed to insert user row for ${u.key}: ${uErr.message}`);

    if (companyId) {
      const { error: mErr } = await adminClient.from('company_members').insert({
        company_id: companyId,
        user_id: created.id,
        role: u.role
      });
      if (mErr) throw new Error(`Failed to insert company_members for ${u.key}: ${mErr.message}`);
    }
  }

  // 4. Create sample data for Company A & B
  const { data: clientA, error: errClientA } = await adminClient.from('clients').insert({
    company_id: compA.id,
    type: 'particulier',
    first_name: 'Client',
    last_name: 'A',
    email: `${prefix}clientA@example.com`
  }).select().single();
  if (errClientA) throw new Error(`Failed to create Client A: ${errClientA.message}`);

  const { data: clientB, error: errClientB } = await adminClient.from('clients').insert({
    company_id: compB.id,
    type: 'particulier',
    first_name: 'Client',
    last_name: 'B',
    email: `${prefix}clientB@example.com`
  }).select().single();
  if (errClientB) throw new Error(`Failed to create Client B: ${errClientB.message}`);

  const { data: serviceA, error: errServiceA } = await adminClient.from('services').insert({
    company_id: compA.id,
    name: 'Service A',
    base_price_ht: 100,
    vat_rate: 20,
    duration_minutes: 60
  }).select().single();
  if (errServiceA) throw new Error(`Failed to create Service A: ${errServiceA.message}`);

  const fixtures = {
    prefix,
    companyA: compA,
    companyB: compB,
    clientA,
    clientB,
    serviceA,
    users: createdUsers
  };

  fs.writeFileSync('./scripts/e4-3/fixtures.json', JSON.stringify(fixtures, null, 2));
  console.log("Fixtures created successfully.");
}

main().catch(err => {
  console.error("Setup failed:", err);
  process.exit(1);
});
