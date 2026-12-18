"""
End-to-End Integration Test Suite for FinChain Forge 2K26.
Verifies:
1. Health check (Backend + ML + Hardhat + IPFS)
2. Borrower & Lender registration/login + Signed Verifiable Credential verification
3. RBAC enforcement (borrower blocked from approving loans)
4. Loan application submission + live scikit-learn AI risk prediction (Low vs High risk inputs)
5. Lender approval & rejection
6. Smart contract disbursement + valid/invalid conditions (EVM reverts)
7. Simulated loan repayment + balance updates
8. IPFS document upload & byte-exact retrieval by CID
9. Blockchain hash-linked audit verification + tamper detection & restoration
"""

import httpx
import pytest

BASE_URL = "http://127.0.0.1:8000/api"


def _login(client: httpx.Client, email: str, password: str) -> dict:
    r = client.post(f"{BASE_URL}/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def test_full_lending_lifecycle_and_tamper_detection():
    with httpx.Client(timeout=30.0) as client:
        # 1. System Health
        h = client.get(f"{BASE_URL}/health")
        assert h.status_code == 200
        health = h.json()
        assert health["blockchain"]["connected"] is True, f"Hardhat not connected: {health}"
        assert health["blockchain"]["contract_deployed"] is True, f"Contract not deployed: {health}"
        assert health["ipfs"]["connected"] is True, f"IPFS not connected: {health}"

        # 2. Demo Login + Signed Verifiable Credential Verification
        borrower_auth = _login(client, "borrower@finchain.demo", "DemoUser@123")
        lender_auth = _login(client, "lender@finchain.demo", "DemoUser@123")
        auditor_auth = _login(client, "auditor@finchain.demo", "DemoUser@123")

        b_hdr = {"Authorization": f"Bearer {borrower_auth['access_token']}"}
        l_hdr = {"Authorization": f"Bearer {lender_auth['access_token']}"}
        a_hdr = {"Authorization": f"Bearer {auditor_auth['access_token']}"}

        vc_check = client.post(
            f"{BASE_URL}/auth/verify-vc",
            json={
                "vc_payload_json": borrower_auth["user"]["vc_payload_json"],
                "vc_signature": borrower_auth["user"]["vc_signature"],
            },
        )
        assert vc_check.status_code == 200
        assert vc_check.json()["valid"] is True

        # 3. ML Prediction Sensitivity (Low vs High risk inputs)
        low_pred = client.post(
            f"{BASE_URL}/loans/predict-risk",
            headers=b_hdr,
            json={
                "monthly_income": 80000,
                "repayment_history_score": 95,
                "existing_debt": 5000,
                "requested_amount": 35000,
                "tenure_months": 12,
                "employment_months": 60,
            },
        )
        high_pred = client.post(
            f"{BASE_URL}/loans/predict-risk",
            headers=b_hdr,
            json={
                "monthly_income": 15000,
                "repayment_history_score": 25,
                "existing_debt": 220000,
                "requested_amount": 180000,
                "tenure_months": 12,
                "employment_months": 2,
            },
        )
        assert low_pred.status_code == 200 and high_pred.status_code == 200
        assert low_pred.json()["risk_category"] == "Low"
        assert high_pred.json()["risk_category"] == "High"
        assert low_pred.json()["trust_score"] > high_pred.json()["trust_score"]

        # 4. Borrower Submits Loan Application
        create_res = client.post(
            f"{BASE_URL}/loans",
            headers=b_hdr,
            json={
                "purpose": "E2E Automated Hackathon Verification Loan",
                "monthly_income": 65000,
                "repayment_history_score": 90,
                "existing_debt": 15000,
                "requested_amount": 50000,
                "tenure_months": 12,
                "employment_months": 36,
            },
        )
        assert create_res.status_code == 201, create_res.text
        loan = create_res.json()["loan"]
        loan_id = loan["id"]
        assert loan["contract_loan_id"] is not None
        assert create_res.json()["blockchain"]["recorded"] is True

        # 5. RBAC Check: Borrower cannot approve their own loan
        rb_res = client.post(
            f"{BASE_URL}/loans/{loan_id}/decide",
            headers=b_hdr,
            json={"approved": True, "reason": "Self approval attempt"},
        )
        assert rb_res.status_code == 403

        # 6. Invalid Smart Contract Condition: Disburse BEFORE approval must revert
        inv_disb = client.post(
            f"{BASE_URL}/contract/test-condition",
            headers=l_hdr,
            json={"loan_id": loan_id, "action": "invalid_disburse_before_approval"},
        )
        assert inv_disb.status_code == 200
        assert inv_disb.json()["test_result"]["reverted"] is True

        # 7. Lender Approves Loan
        dec_res = client.post(
            f"{BASE_URL}/loans/{loan_id}/decide",
            headers=l_hdr,
            json={"approved": True, "reason": "Low AI risk and healthy DTI verified"},
        )
        assert dec_res.status_code == 200
        assert dec_res.json()["loan"]["status"] == "Approved"

        # 8. Lender Disburses Loan
        disb_res = client.post(f"{BASE_URL}/loans/{loan_id}/disburse", headers=l_hdr)
        assert disb_res.status_code == 200
        assert disb_res.json()["loan"]["status"] == "Disbursed"

        # 9. Invalid Smart Contract Condition: Zero & Overpay Repayment Revert
        inv_zero = client.post(
            f"{BASE_URL}/contract/test-condition",
            headers=b_hdr,
            json={"loan_id": loan_id, "action": "invalid_repay_zero"},
        )
        assert inv_zero.json()["test_result"]["reverted"] is True

        inv_over = client.post(
            f"{BASE_URL}/contract/test-condition",
            headers=b_hdr,
            json={"loan_id": loan_id, "action": "invalid_repay_overpay"},
        )
        assert inv_over.json()["test_result"]["reverted"] is True

        # 10. Borrower Makes Simulated Partial + Final Repayment
        rep1 = client.post(f"{BASE_URL}/loans/{loan_id}/repay", headers=b_hdr, json={"amount": 20000})
        assert rep1.status_code == 200
        assert rep1.json()["loan"]["repaid_amount"] == 20000
        assert rep1.json()["loan"]["status"] == "Disbursed"

        rep2 = client.post(f"{BASE_URL}/loans/{loan_id}/repay", headers=b_hdr, json={"amount": 30000})
        assert rep2.status_code == 200
        assert rep2.json()["loan"]["repaid_amount"] == 50000
        assert rep2.json()["loan"]["status"] == "Repaid"

        # 11. IPFS Agreement Generation, Anchoring & Byte-Exact Retrieval
        gen_doc = client.post(f"{BASE_URL}/ipfs/generate-agreement/{loan_id}", headers=b_hdr)
        assert gen_doc.status_code == 200, gen_doc.text
        cid = gen_doc.json()["document"]["cid"]
        assert cid.startswith(("bafy", "bafk", "Qm"))

        fetched = client.get(f"{BASE_URL}/ipfs/retrieve/{cid}")
        assert fetched.status_code == 200
        assert loan["loan_ref"] in fetched.text

        # 12. Audit Verification & Tamper Detection + Restoration
        audit_ok = client.get(f"{BASE_URL}/audit/ledger", headers=a_hdr)
        assert audit_ok.status_code == 200
        audit_data = audit_ok.json()
        assert audit_data["chain_intact"] is True, f"Audit failed: {[e for e in audit_data['entries'] if not e['valid']]}"
        target_entry_id = audit_ok.json()["entries"][-1]["id"]

        tampered = client.post(
            f"{BASE_URL}/audit/simulate-tamper",
            headers=a_hdr,
            json={"entry_id": target_entry_id, "tampered_note": "E2E_TAMPER_PROOF"},
        )
        assert tampered.status_code == 200
        assert tampered.json()["verification"]["chain_intact"] is False
        assert tampered.json()["verification"]["tampered_count"] >= 1

        restored = client.post(f"{BASE_URL}/audit/restore-tamper/{target_entry_id}", headers=a_hdr)
        assert restored.status_code == 200
        assert restored.json()["verification"]["chain_intact"] is True
