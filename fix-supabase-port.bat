@echo off
echo ==========================================
echo Supabase Port Fix Script
echo ==========================================
echo.

:: Stop all running Docker containers
echo Stopping existing containers...
docker stop supabase_db_* supabase_kong_* supabase_studio_* supabase_auth_* supabase_realtime_* supabase_pg_meta_* supabase_storage_* supabase_inbucket_* 2>nul
docker kill $(docker ps -q) 2>nul

:: Remove all Supabase-related containers
echo Removing containers...
docker rm -f supabase_db_* supabase_kong_* supabase_studio_* supabase_auth_* supabase_realtime_* supabase_pg_meta_* supabase_storage_* supabase_inbucket_* 2>nul

:: Remove Supabase networks
echo Removing networks...
docker network rm supabase_net 2>nul

:: Clean up unused Docker volumes and images
echo Cleaning up Docker resources...
docker system prune -a --volumes -f 2>nul

:: Wait a moment for Docker to clean up
timeout /t 3 /nobreak >nul

:: Now start Supabase fresh
echo Starting Supabase AutoPilot stack...
cd /d "C:\Users\lahcen\autopilot"
supabase start

echo.
echo If successful, run:
echo  supabase db reset
echo.
echo Then run:
echo  node .\scripts\create-test-users.mjs
echo.
pause