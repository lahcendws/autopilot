# PowerShell script to stop Supabase
# Run this as: powershell -ExecutionPolicy Bypass -File .\stop-supabase.ps1

Write-Host "Stopping Supabase..." -ForegroundColor Cyan
docker stop supabase_db_qlyo-reconstruction 2>$null
docker stop supabase_studio_qlyo-reconstruction 2>$null
Write-Host "Supabase stopped." -ForegroundColor Green