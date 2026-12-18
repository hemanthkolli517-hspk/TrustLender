# Architecture, Database, ML & Smart Contract Reference

## 1. System Architecture
```
[React + Tailwind UI (:5173)]
        |  (REST + JWT)
        v
[FastAPI Backend (:8000)] ---> [scikit-learn RandomForest ML Engine]
        |         \
        |          \--> [SQLite DB + SHA-256 Hash-Linked Audit Ledger]
        |
        +---> [Web3.py] ---> [Hardhat Local EVM (:8545) :: LoanTrustLedger.sol]
        +---> [HTTP]    ---> [Helia UnixFS IPFS Node (:5005) / Kubo (:5001)]
```

## 2. Database Schema (`backend/finchain_forge.db`)
- **`users`**: `id`, `full_name`, `email`, `password_hash` (Argon2), `role` (`borrower` | `lender` | `auditor`), `demo_did`, `wallet_address`, `vc_payload_json`, `vc_signature`, `created_at`
- **`loans`**: `id`, `loan_ref`, `borrower_id`, `purpose`, `monthly_income`, `repayment_history_score`, `existing_debt`, `requested_amount`, `tenure_months`, `employment_months`, `debt_to_income_ratio`, `emi_to_income_ratio`, `risk_category`, `trust_score`, `risk_probabilities_json`, `ml_explanation_json`, `risk_data_hash`, `status`, `decision_reason`, `decided_by`, `disbursed_amount`, `repaid_amount`, `contract_loan_id`, `created_at`, `updated_at`
- **`repayments`**: `id`, `loan_id`, `payer_id`, `amount`, `tx_hash`, `block_number`, `status`, `created_at`
- **`documents`**: `id`, `loan_id`, `uploaded_by`, `filename`, `content_type`, `file_size`, `cid`, `sha256_hash`, `storage_engine`, `tx_hash`, `block_number`, `created_at`
- **`audit_ledger`**: `id`, `loan_id`, `event_type`, `actor_id`, `actor_role`, `payload_json`, `payload_hash`, `prev_hash`, `record_hash`, `tx_hash`, `block_number`, `on_chain_verified`, `created_at`

## 3. AI / ML Credit Risk Model (`backend/ml/`)
- **Dataset:** `1,800` synthetic records (`synthetic_credit_data.csv`) with 8 numerical features (`monthly_income`, `repayment_history_score`, `existing_debt`, `requested_loan_amount`, `loan_tenure_months`, `employment_months`, `debt_to_income_ratio`, `emi_to_income_ratio`) and 3 classes (`Low`, `Medium`, `High`).
- **Model:** `Pipeline(StandardScaler, RandomForestClassifier(n_estimators=180, max_depth=10, class_weight="balanced"))`.
- **Explainability:** Each prediction compares applicant features against the `Low`-risk training median baseline weighted by RandomForest `feature_importances_`, showing whether each factor increased or reduced risk.

## 4. Smart Contract (`blockchain/contracts/LoanTrustLedger.sol`)
- **State Machine:** `None -> Pending -> Approved/Rejected -> Disbursed -> Repaid`
- **Enforced Guards:**
  - `createLoan`: positive principal, valid tenure `1..120`, non-zero borrower address.
  - `decideLoan`: only authorized lender, loan must be `Pending`, non-empty reason required.
  - `disburseLoan`: only authorized lender, loan must be `Approved` (reverts on `Pending`, `Rejected`, `Disbursed`, `Repaid`).
  - `recordRepayment`: borrower or lender only, loan must be `Disbursed`, `amount > 0`, `repaidAmount + amount <= principalAmount`.
  - `anchorDocument` & `anchorAuditHash`: stores IPFS CID + SHA-256 hashes on-chain for independent verification.
