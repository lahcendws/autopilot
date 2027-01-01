# PowerShell script to start Supabase for AutoPilot project
# Run this as: powershell -ExecutionPolicy Bypass -File .\start-supabase.ps1

# Stop any existing qlyo-reconstruction project
Write-Host "Stopping existing Supabase project..." -ForegroundColor Cyan
docker stop supabase_db_qlyo-reconstruction 2>$null
docker stop supabase_studio_qlyo-reconstruction 2>$null

# Change to project directory
cd C:\Users\lahcen\autopilot

# Start the AutoPilot Supabase stack
Write-Host "Starting Supabase AutoPilot local stack..." -ForegroundColor Cyan
supabase start

Write-Host "`nSupabase is running!" -ForegroundColor Green
Write-Host "Database port: 55422" -ForegroundColor White
Write-Host "API port: 55421" -ForegroundColor White
Write-Host "Studio: http://127.0.0.1:55423" -ForegroundColor White
Write-Host "`nRun next:`n  node .\\scripts\\create-test-users.mjs`n" -ForegroundColor Cyan