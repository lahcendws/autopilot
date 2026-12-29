// E4.3 cleanup — standalone script run after the test campaign
// (also invoked by run_all.js in its finally block).
// Deletes ONLY the fixtures created by setup_fixtures.js (exact IDs from
// fixtures.json); never TRUNCATE / DROP / global delete.
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL || 'http://127.0.0.1:55421';
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const fixturesPath = path.join(__dirname, 'fixtures.json');

async function main() {
  if (!fs.existsSync(fixturesPath)) {
    console.log('Aucun fixtures.json trouvé — rien à nettoyer.');
    return;
  }
  const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
  if (!SERVICE_ROLE_KEY) {
    console.error('SUPABASE_SERVICE_ROLE_KEY manquante — impossible de nettoyer les utilisateurs.');
    console.error('Fixtures restants (UUID uniquement) :');
    console.error(JSON.stringify({
      companies: [fixtures.companyA?.id, fixtures.companyB?.id],
      users: Object.values(fixtures.users || {}).map(u => u.id),
    }, null, 2));
    process.exit(1);
  }
  const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const errors = [];

  // Delete only our own test companies (by exact IDs from fixtures).
  const companyIds = [fixtures.companyA?.id, fixtures.companyB?.id].filter(Boolean);
  if (companyIds.length) {
    const { error: compErr } = await adminClient
      .from('companies')
      .delete()
      .in('id', companyIds);
    if (compErr) errors.push(`companies: ${compErr.message}`);
  }

  // Delete only our own test auth users (by exact IDs from fixtures).
  for (const user of Object.values(fixtures.users || {})) {
    const { error: userErr } = await adminClient.auth.admin.deleteUser(user.id);
    if (userErr) errors.push(`user ${user.id}: ${userErr.message}`);
  }

  if (errors.length) {
    console.error('Nettoyage incomplet :');
    for (const e of errors) console.error(` - ${e}`);
    console.error('Fixtures restants (UUID uniquement) :');
    console.error(JSON.stringify({
      companies: companyIds,
      users: Object.values(fixtures.users || {}).map(u => u.id),
    }, null, 2));
    process.exit(1);
  }
  fs.unlinkSync(fixturesPath);
  console.log('Nettoyage terminé : 2 sociétés et 6 utilisateurs de test supprimés, fixtures.json retiré.');
}

main().catch(e => {
  console.error('Erreur de nettoyage :', e.message);
  process.exit(1);
});
