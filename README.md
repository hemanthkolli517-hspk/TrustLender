# FinChain Forge 2K26 — AI-Powered Blockchain-Based Smart Lending & Financial Trust Platform

A complete, locally runnable hackathon prototype integrating **Digital Identity (ECDSA Verifiable Credentials + RBAC)**, **Explainable AI/ML Credit Scoring (scikit-learn)**, **Tamper-Evident Blockchain Audit Trails**, **Solidity Smart Contracts (Hardhat)**, and **Decentralized Document Storage (Helia IPFS / Kubo)**.

> **Safety & Hackathon Compliance Notice:** This prototype uses **synthetic financial data only**, local Hardhat test accounts/units, and simulated disbursements/repayments. It never collects real Aadhaar, PAN, bank credentials, or connects to real payment networks.

---

## Tech Stack
- **Frontend:** React 18 + Vite + Tailwind CSS + Recharts + Ethers.js v6 (`12` complete fintech pages)
- **Backend:** Python FastAPI + Uvicorn + SQLite + Web3.py + Argon2 + PyJWT
- **AI / ML:** Python `scikit-learn` (`RandomForestClassifier` pipeline) + `pandas` + `joblib`
- **Blockchain & Smart Contracts:** Hardhat + Solidity `0.8.24` (`LoanTrustLedger.sol`)
- **Decentralized Storage:** Local Helia UnixFS IPFS node (`ipfs-service`) with automatic Kubo (`127.0.0.1:5001`) support

---

## Quick Start (Windows PowerShell)

> **Windows PowerShell Note:** Use `npm.cmd` and `npx.cmd` instead of `npm`/`npx` if PowerShell blocks `.ps1` wrapper scripts.

### Option A: One-Command Launch
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-all.ps1
```

### Option B: Manual 4-Terminal Launch

1. **Terminal 1 — Hardhat Local Blockchain (`127.0.0.1:8545`)**
```powershell
cd blockchain
New-Item -ItemType Directory -Force -Path .hh-cache | Out-Null
$env:APPDATA = (Resolve-Path .hh-cache).Path
$env:LOCALAPPDATA = (Resolve-Path .hh-cache).Path
$env:HARDHAT_DISABLE_TELEMETRY_PROMPT = "true"
npx.cmd hardhat node
```

2. **Terminal 2 — Deploy Smart Contract & Start IPFS Service (`127.0.0.1:5005`)**
```powershell
cd blockchain
$env:APPDATA = (Resolve-Path .hh-cache).Path
$env:LOCALAPPDATA = (Resolve-Path .hh-cache).Path
$env:HARDHAT_DISABLE_TELEMETRY_PROMPT = "true"
npx.cmd hardhat run scripts/deploy.js --network localhost

cd ..\ipfs-service
node server.js
```

3. **Terminal 3 — FastAPI + ML Backend (`127.0.0.1:8000`)**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

4. **Terminal 4 — React Frontend (`http://localhost:5173`)**
```powershell
cd frontend
npm.cmd run dev
```

---

## Demo Test Credentials

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Borrower** | `borrower@finchain.demo` | `DemoUser@123` | Apply for loans, view AI risk explanation, upload IPFS docs, repay loans |
| **Lender / Admin** | `lender@finchain.demo` | `DemoUser@123` | Review applications, approve/reject with reason, disburse on smart contract |
| **Auditor / Verifier** | `auditor@finchain.demo` | `DemoUser@123` | Verify hash-linked ledger, cross-check EVM hashes, simulate & detect tampering |

---

## Running Automated Tests

1. **Smart Contract Unit Tests (Valid & Invalid EVM Conditions):**
```powershell
cd blockchain
npx.cmd hardhat test
```

2. **End-to-End Integration Test (Requires Hardhat, IPFS, and Backend running):**
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests\test_e2e.py -v
```

---

## Known Limitations (Hackathon Prototype)
- **Synthetic ML Training Data:** Trained on 1,800 generated synthetic financial records; excludes protected personal attributes and real credit bureau histories. Not for production underwriting.
- **Local Test Networks:** Uses local Hardhat (`chainId: 31337`) and local Helia UnixFS blockstore rather than mainnet Ethereum or public IPFS pinning clusters.
- **Simulated Funds:** Disbursement and repayment numbers represent simulated test ledger units only.
