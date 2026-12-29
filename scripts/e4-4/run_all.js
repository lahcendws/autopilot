#!/usr/bin/env node
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const SUPABASE_URL = process.env.SUPABASE_URL || 'http://127.0.0.1:55421';
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || '';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const anonClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

async function main() {
  console.log('=== E4.4 Setup & Test Execution ===');
  
  // 1. Setup fixtures
  console.log('Running E4.4 fixture setup...');
  const { execSync } = require('child_process');
  execSync('node scripts/e4-4/setup_fixtures.js', { stdio: 'inherit' });

  // 2. Run E4.3 test campaign (modified to use E44_TEST_ prefix)
  console.log('Running E4.3 test campaign...');
  execSync('node scripts/e4-3/test_run.js', { stdio: 'inherit' });

  // 3. Cleanup
  console.log('Running cleanup...');
  execSync('node scripts/e4-3/cleanup.js', { stdio: 'inherit' });
  
  console.log('=== E4.4 Setup & Test Execution Completed ===');
}

main().catch(err => {
  console.error('ERROR:', err.message);
  process.exit(1);
}