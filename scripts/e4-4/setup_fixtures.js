/*
Supersedes: scripts/e4-3/setup_fixtures.js (rewritten to use E44_TEST_ prefix and correct schema columns).
Called by: `node scripts/e4-4/setup_fixtures.js`
Instruction: Create temporary E4.4 test fixtures on local Supabase instance.
Reads/Writes: ./scripts/e4-4/fixtures.json
*/

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const SUPABASE_URL = process.env.SUPABASE_URL || 'http://127.0.0.1:55421';
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const fixturesPath = path.join(__dirname, 'fixtures.json');

async function main() {
  const prefix = `E44_TEST_${Date.now()}_`;
  const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });

  // 1. Create auth users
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
      email: u.email, password: 'Password123!', email_confirm: true
    });
    if (error) throw new Error(`Failed to create ${u.email}: ${error.message}`);

    const anonClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await anonClient.auth.signInWithPassword({ email: u.email, password: 'Password123!' });
    if (authError) throw new Error(`Failed to sign in ${u.email}: ${authError.message}`);

    createdUsers[u.key] = { id: data.user.id, email: u.email, token: authData.session.access_token, company: u.company, role: u.role };
  }

  // 2. Create companies A and B
  const { data: compA, error: errA } = await adminClient.from('companies').insert({
    name: `${prefix}Company_A`, email: `${prefix}compA@example.com`, siret: '12345678901234'
  }).select().single();
  if (errA) throw new Error(`Failed to create Company A: ${errA.message}`);

  const { data: compB, error: errB } = await adminClient.from('companies').insert({
    name: `${prefix}Company_B`, email: `${prefix}compB@example.com`, siret: '98765432109876'
  }).select().single();
  if (errB) throw new Error(`Failed to create Company B: ${errB.message}`);

  // 3. Insert public.users rows and company_members assignments
  for (const u of userDefs) {
    const created = createdUsers[u.key];
    const companyId = u.company === 'A' ? compA.id : (u.company === 'B' ? compB.id : null);
    const uCompId = companyId || compA.id; // NOT NULL constraint; userF gets placeholder

    const { error: uErr } = await adminClient.from('users').insert({
      id: created.id, auth_user_id: created.id, company_id: uCompId,
      email: created.email, full_name: `User ${u.key.slice(-1).toUpperCase()}`,
      role: u.role, active: true,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    });
    if (uErr) throw new Error(`Failed to insert user row for ${u.key}: ${uErr.message}`);

    if (companyId) {
      const { error: mErr } = await adminClient.from('company_members').insert({
        company_id: companyId, user_id: created.id, role: u.role
      });
      if (mErr) throw new Error(`Failed to insert company_members for ${u.key}: ${mErr.message}`);
    }
  }

  // 4. Sample data for Company A
  const { data: clientA, error: errClientA } = await adminClient.from('clients').insert({
    company_id: compA.id, type: 'particulier', first_name: 'Client', last_name: 'A', email: `${prefix}clientA@example.com`
  }).select().single();
  if (errClientA) throw new Error(`Failed to create Client A: ${errClientA.message}`);

  const { data: serviceA, error: errServiceA } = await adminClient.from('services').insert({
    company_id: compA.id, name: 'Service A', base_price_ht: 100, vat_rate: 20, duration_minutes: 60
  }).select().single();
  if (errServiceA) throw new Error(`Failed to create Service A: ${errServiceA.message}`);

  const fixtures = { prefix, companyA: compA, companyB: compB, clientA, serviceA, users: createdUsers };
  fs.writeFileSync(fixturesPath, JSON.stringify(fixtures, null, 2));
  console.log(`Fixtures created successfully: prefix=${prefix}`);
}

main().catch(err => { console.error('Setup failed:', err.message); process.exit(1); });