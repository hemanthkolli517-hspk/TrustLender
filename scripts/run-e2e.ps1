$ErrorActionPreference = "Stop"
$Root = "C:\Users\DELL\.gemini\antigravity\scratch\finchain-forge-lending"
$procs = @()

function Wait-Http($Url, $TimeoutSec = 25) {
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
        $code = & curl.exe -s -o NUL -w "%{http_code}" --max-time 2 $Url 2>$null
        if ($code -and $code -ne "000") {
            return $true
        }
        Start-Sleep -Milliseconds 500
    }
    throw "Timed out waiting for $Url"
}

try {
    $hhCache = "$Root\blockchain\.hh-cache"
    New-Item -ItemType Directory -Force -Path $hhCache | Out-Null
    Remove-Item "$Root\backend\finchain_forge.db" -ErrorAction SilentlyContinue
    $env:APPDATA = $hhCache
    $env:LOCALAPPDATA = $hhCache
    $env:HARDHAT_DISABLE_TELEMETRY_PROMPT = "true"

    Write-Host "1. Starting Hardhat node..."
    $p1 = Start-Process -FilePath "npx.cmd" -ArgumentList "hardhat", "node" -WorkingDirectory "$Root\blockchain" -PassThru -WindowStyle Hidden -RedirectStandardOutput "$hhCache\node.out.log" -RedirectStandardError "$hhCache\node.err.log"
    $procs += $p1
    Wait-Http "http://127.0.0.1:8545" 25 | Out-Null

    Write-Host "2. Deploying LoanTrustLedger.sol..."
    Push-Location "$Root\blockchain"
    npx.cmd hardhat run scripts/deploy.js --network localhost
    Pop-Location

    Write-Host "3. Starting Helia IPFS service..."
    $p2 = Start-Process -FilePath "node" -ArgumentList "server.js" -WorkingDirectory "$Root\ipfs-service" -PassThru -WindowStyle Hidden -RedirectStandardOutput "$hhCache\ipfs.out.log" -RedirectStandardError "$hhCache\ipfs.err.log"
    $procs += $p2
    Wait-Http "http://127.0.0.1:5005/health" 25 | Out-Null

    Write-Host "4. Starting FastAPI backend..."
    $p3 = Start-Process -FilePath "$Root\backend\.venv\Scripts\python.exe" -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" -WorkingDirectory "$Root\backend" -PassThru -WindowStyle Hidden -RedirectStandardOutput "$hhCache\api.out.log" -RedirectStandardError "$hhCache\api.err.log"
    $procs += $p3
    Wait-Http "http://127.0.0.1:8000/api/health" 25 | Out-Null

    Write-Host "5. Running E2E pytest suite..."
    Push-Location "$Root\backend"
    & "$Root\backend\.venv\Scripts\python.exe" -m pytest tests\test_e2e.py -v -s
    $testExit = $LASTEXITCODE
    Pop-Location
    if ($testExit -ne 0) {
        Write-Host "--- API ERROR LOG ---"
        Get-Content "$hhCache\api.err.log" -ErrorAction SilentlyContinue
        exit $testExit
    }
} finally {
    foreach ($p in $procs) {
        if ($p -and !$p.HasExited) {
            taskkill /PID $p.Id /T /F 2>$null | Out-Null
        }
    }
}
