# 5-Minute Hackathon Presentation Script & Judges' Q&A

## 5-Minute Live Demo Script

### Minute 0:00 – 0:45 | Problem & Solution Overview
- Show the **Landing Page** (`/`): highlight the live status strip showing FastAPI+ML, Hardhat Local Blockchain, and Helia IPFS all online.
- Explain the 3 lending trust gaps: opaque credit scoring, mutable off-chain audit logs, and unverified loan documents.

### Minute 0:45 – 1:45 | Digital Identity & Explainable AI Scoring (Borrower Flow)
- Open `/auth` and click **Login** on `borrower@finchain.demo`.
- On **Borrower Dashboard**, click **Verify Signature** on the Verifiable Credential card to prove live ECDSA `secp256k1` verification without collecting real Aadhaar/PAN.
- Go to **Apply for Loan** (`/apply`), pick a preset or enter values, click **Preview AI Credit Risk**, and submit.
- Show **AI Risk Results** (`/risk-results`): point out `Low/Medium/High` probabilities, Trust Score, influential financial drivers, and explicit model limitations.

### Minute 1:45 – 3:00 | Lender Decision & Smart Contract Rules
- Switch to `lender@finchain.demo`.
- Open **Approve / Reject** (`/lender/review`), enter a reason, and click **Approve Loan**.
- Open **Smart Contracts** (`/smart-contracts`):
  - Execute an **invalid transaction** (e.g. `Zero Repayment` or `Unauthorized Lender Call`) to show the Solidity EVM reverting it live.
  - Execute **Disburse Approved Loan** to move the on-chain struct to `Disbursed`.

### Minute 3:00 – 4:00 | Repayment & IPFS Document Storage
- Switch back to Borrower (or stay as Lender) and open **Repayment** (`/repayment`) to submit a simulated repayment; watch the progress bar and on-chain `repaidAmount` update.
- Open **IPFS Documents** (`/ipfs-documents`), click **Generate & Pin Sample Loan Agreement to IPFS**, display the returned CID (`bafy...`) and on-chain anchor `tx_hash`, then click **Retrieve from IPFS** to prove byte-exact retrieval.

### Minute 4:00 – 5:00 | Auditor Verification & Live Tamper Detection
- Switch to `auditor@finchain.demo` (`/auditor`).
- Show **AUDIT PASSED: Zero Tampering Detected**.
- Click **Simulate Tamper** on any entry—immediately show the red **TAMPERING DETECTED** alert pinpointing both the SHA-256 chain break and on-chain mismatch, then click **Restore Integrity** to recover cleanly.

---

## Anticipated Judges' Questions & Answers

1. **Q: Are your AI predictions rule-based or hard-coded?**
   - **A:** No. We trained a `scikit-learn` `RandomForestClassifier` pipeline on 1,800 synthetic financial records (`generate_dataset.py` + `train_model.py`), saved as `credit_risk_model.joblib`, and evaluated on a held-out 20% stratified test split. Per-prediction explanations compare applicant metrics to the low-risk training baseline weighted by the forest's learned feature importances.

2. **Q: Why use both a SQLite hash-chain AND Solidity smart contracts?**
   - **A:** Storing full JSON payloads directly in Ethereum storage is expensive and bloats state. Instead, we store a `prev_hash -> record_hash` SHA-256 chain in SQLite for rich auditability AND anchor those `bytes32` hashes on-chain in `LoanTrustLedger.sol`. If anyone alters the SQLite database directly, both the local SHA-256 chain AND the Solidity `verifyRecordHash()` check immediately catch it.

3. **Q: Is your IPFS integration real or mocked?**
   - **A:** It is real. `ipfs-service` runs Protocol Labs' **Helia** UnixFS IPFS node with a persistent disk blockstore (`blockstore-fs`), producing genuine content-addressed CIDv1 identifiers (`bafy...`) from chunked UnixFS DAG blocks—and `ipfs_client.py` also automatically connects to a local Kubo daemon (`127.0.0.1:5001`) if available.

4. **Q: How do you protect user privacy and comply with financial regulations?**
   - **A:** The platform strictly uses synthetic identities and demo test units. No Aadhaar, PAN, bank accounts, or protected attributes (gender, caste, religion, age) are collected or used by the ML model. All transactions are explicitly labeled as local test simulations.

5. **Q: What happens if someone tries to disburse an unapproved loan or over-repay?**
   - **A:** `LoanTrustLedger.sol` enforces strict `require` guards (`LoanStatus.Approved` before `disburseLoan`, `LoanStatus.Disbursed` and `repaidAmount + amount <= principalAmount` in `recordRepayment`), which cause the EVM to revert the transaction and preserve ledger invariants.
