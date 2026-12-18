# FinChain Forge 2K26 — Local Launch Script (Windows PowerShell)
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "1. Starting Local Hardhat Blockchain Node on :8545..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\blockchain'; New-Item -ItemType Directory -Force -Path .hh-cache | Out-Null; `$env:APPDATA=(Resolve-Path .hh-cache).Path; `$env:LOCALAPPDATA=(Resolve-Path .hh-cache).Path; `$env:HARDHAT_DISABLE_TELEMETRY_PROMPT='true'; npx.cmd hardhat node"

Start-Sleep -Seconds 4

Write-Host "2. Deploying LoanTrustLedger Smart Contract to localhost..." -ForegroundColor Cyan
Push-Location "$Root\blockchain"
New-Item -ItemType Directory -Force -Path .hh-cache | Out-Null
$env:APPDATA = (Resolve-Path .hh-cache).Path
$env:LOCALAPPDATA = (Resolve-Path .hh-cache).Path
$env:HARDHAT_DISABLE_TELEMETRY_PROMPT = "true"
npx.cmd hardhat run scripts/deploy.js --network localhost
Pop-Location

Write-Host "3. Starting Local Helia IPFS Service on :5005..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\ipfs-service'; node server.js"

Write-Host "4. Starting FastAPI + ML Backend on :8000..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000"

Write-Host "5. Starting React + Vite Frontend on :5173..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm.cmd run dev"

Write-Host "`nAll services launched! Open http://localhost:5173 in your browser." -ForegroundColor Green
