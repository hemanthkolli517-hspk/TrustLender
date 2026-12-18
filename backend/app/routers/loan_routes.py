import json
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_roles
from ..blockchain_client import append_audit_entry, blockchain_client, canonical_json, sha256_hex
from ..database import get_db
from ..ml_engine import ml_engine
from ..models import LoanApplication, Repayment, User
from ..schemas import LoanCreateRequest, LoanDecisionRequest, RepaymentRequest, RiskPreviewRequest

router = APIRouter(prefix="/api/loans", tags=["Loans & ML Risk"])


def serialize_loan(loan: LoanApplication, include_details: bool = False) -> dict:
    data = {
        "id": loan.id,
        "loan_ref": loan.loan_ref,
        "borrower_id": loan.borrower_id,
        "borrower_name": loan.borrower.full_name if loan.borrower else None,
        "borrower_did": loan.borrower.demo_did if loan.borrower else None,
        "borrower_wallet": loan.borrower.wallet_address if loan.borrower else None,
        "purpose": loan.purpose,
        "monthly_income": loan.monthly_income,
        "repayment_history_score": loan.repayment_history_score,
        "existing_debt": loan.existing_debt,
        "requested_amount": loan.requested_amount,
        "tenure_months": loan.tenure_months,
        "employment_months": loan.employment_months,
        "debt_to_income_ratio": loan.debt_to_income_ratio,
        "emi_to_income_ratio": loan.emi_to_income_ratio,
        "risk_category": loan.risk_category,
        "trust_score": loan.trust_score,
        "risk_probabilities": json.loads(loan.risk_probabilities_json),
        "risk_data_hash": loan.risk_data_hash,
        "status": loan.status,
        "decision_reason": loan.decision_reason,
        "disbursed_amount": loan.disbursed_amount,
        "repaid_amount": loan.repaid_amount,
        "remaining_balance": round(max(loan.requested_amount - loan.repaid_amount, 0.0), 2),
        "contract_loan_id": loan.contract_loan_id,
        "created_at": loan.created_at.isoformat() if loan.created_at else None,
        "updated_at": loan.updated_at.isoformat() if loan.updated_at else None,
    }
    if include_details:
        data["ml_explanation"] = json.loads(loan.ml_explanation_json)
        data["repayments"] = [
            {
                "id": r.id,
                "amount": r.amount,
                "tx_hash": r.tx_hash,
                "block_number": r.block_number,
                "status": r.status,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in loan.repayments
        ]
        data["documents"] = [
            {
                "id": d.id,
                "filename": d.filename,
                "content_type": d.content_type,
                "file_size": d.file_size,
                "cid": d.cid,
                "sha256_hash": d.sha256_hash,
                "storage_engine": d.storage_engine,
                "tx_hash": d.tx_hash,
                "block_number": d.block_number,
                "created_at": d.created_at.isoformat() if d.created_at else None,
            }
            for d in loan.documents
        ]
    return data


@router.get("/ml-metadata")
def get_ml_metadata():
    return ml_engine.get_metadata()


@router.post("/predict-risk")
def preview_risk(req: RiskPreviewRequest, _user: User = Depends(get_current_user)):
    return ml_engine.predict(
        monthly_income=req.monthly_income,
        repayment_history_score=req.repayment_history_score,
        existing_debt=req.existing_debt,
        requested_amount=req.requested_amount,
        tenure_months=req.tenure_months,
        employment_months=req.employment_months,
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def submit_loan(
    req: LoanCreateRequest,
    current_user: User = Depends(require_roles(["borrower"])),
    db: Session = Depends(get_db),
):
    ml_result = ml_engine.predict(
        monthly_income=req.monthly_income,
        repayment_history_score=req.repayment_history_score,
        existing_debt=req.existing_debt,
        requested_amount=req.requested_amount,
        tenure_months=req.tenure_months,
        employment_months=req.employment_months,
    )

    loan_ref = f"LN-{uuid.uuid4().hex[:6].upper()}"
    risk_payload = {
        "loan_ref": loan_ref,
        "borrower_did": current_user.demo_did,
        "requested_amount": req.requested_amount,
        "risk_category": ml_result["risk_category"],
        "trust_score": ml_result["trust_score"],
        "probabilities": ml_result["probabilities"],
    }
    risk_data_hash = sha256_hex(canonical_json(risk_payload))

    contract_loan_id = None
    tx_hash = None
    block_number = None
    try:
        contract_loan_id, tx_hash, block_number = blockchain_client.create_loan_on_chain(
            loan_ref=loan_ref,
            borrower_wallet=current_user.wallet_address,
            principal_amount=int(round(req.requested_amount)),
            tenure_months=req.tenure_months,
            risk_category=ml_result["risk_category"],
            risk_data_hash_hex=risk_data_hash,
        )
    except Exception:
        contract_loan_id = None

    loan = LoanApplication(
        loan_ref=loan_ref,
        borrower_id=current_user.id,
        purpose=req.purpose.strip(),
        monthly_income=req.monthly_income,
        repayment_history_score=req.repayment_history_score,
        existing_debt=req.existing_debt,
        requested_amount=req.requested_amount,
        tenure_months=req.tenure_months,
        employment_months=req.employment_months,
        debt_to_income_ratio=ml_result["debt_to_income_ratio"],
        emi_to_income_ratio=ml_result["emi_to_income_ratio"],
        risk_category=ml_result["risk_category"],
        trust_score=ml_result["trust_score"],
        risk_probabilities_json=json.dumps(ml_result["probabilities"]),
        ml_explanation_json=json.dumps(ml_result),
        risk_data_hash=risk_data_hash,
        status="Pending",
        contract_loan_id=contract_loan_id,
    )
    db.add(loan)
    db.commit()
    db.refresh(loan)

    append_audit_entry(
        db,
        loan_id=loan.id,
        event_type="LOAN_APPLIED_AND_AI_SCORED",
        actor_id=current_user.id,
        actor_role=current_user.role,
        payload={
            "loan_ref": loan.loan_ref,
            "requested_amount": loan.requested_amount,
            "tenure_months": loan.tenure_months,
            "risk_category": loan.risk_category,
            "trust_score": loan.trust_score,
            "risk_data_hash": risk_data_hash,
        },
        contract_loan_id=contract_loan_id,
        tx_hash=tx_hash,
        block_number=block_number,
    )

    return {
        "loan": serialize_loan(loan, include_details=True),
        "blockchain": {
            "recorded": tx_hash is not None,
            "contract_loan_id": contract_loan_id,
            "tx_hash": tx_hash,
            "block_number": block_number,
        },
    }


@router.get("")
def list_loans(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = db.query(LoanApplication).order_by(LoanApplication.id.desc())
    if current_user.role == "borrower":
        query = query.filter(LoanApplication.borrower_id == current_user.id)
    loans = query.all()
    return {"loans": [serialize_loan(l, include_details=True) for l in loans]}


@router.get("/{loan_id}")
def get_loan(loan_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan application not found")
    if current_user.role == "borrower" and loan.borrower_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied to another borrower's loan")

    on_chain = (
        blockchain_client.get_on_chain_loan(loan.contract_loan_id)
        if loan.contract_loan_id
        else None
    )
    return {"loan": serialize_loan(loan, include_details=True), "on_chain_state": on_chain}


@router.post("/{loan_id}/decide")
def decide_loan(
    loan_id: int,
    req: LoanDecisionRequest,
    current_user: User = Depends(require_roles(["lender"])),
    db: Session = Depends(get_db),
):
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    if loan.status != "Pending":
        raise HTTPException(status_code=400, detail=f"Loan is already '{loan.status}', cannot decide again")

    tx_hash = None
    block_number = None
    if loan.contract_loan_id:
        try:
            tx_hash, block_number = blockchain_client.decide_loan_on_chain(
                loan.contract_loan_id, req.approved, req.reason.strip()
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Smart contract rejected decision: {exc}")

    loan.status = "Approved" if req.approved else "Rejected"
    loan.decision_reason = req.reason.strip()
    loan.decided_by = current_user.id
    db.commit()
    db.refresh(loan)

    append_audit_entry(
        db,
        loan_id=loan.id,
        event_type="LOAN_APPROVED" if req.approved else "LOAN_REJECTED",
        actor_id=current_user.id,
        actor_role=current_user.role,
        payload={
            "loan_ref": loan.loan_ref,
            "approved": req.approved,
            "reason": loan.decision_reason,
            "decided_by": current_user.email,
        },
        contract_loan_id=loan.contract_loan_id,
        tx_hash=tx_hash,
        block_number=block_number,
    )

    return {
        "loan": serialize_loan(loan, include_details=True),
        "tx_hash": tx_hash,
        "block_number": block_number,
    }


@router.post("/{loan_id}/disburse")
def disburse_loan(
    loan_id: int,
    current_user: User = Depends(require_roles(["lender"])),
    db: Session = Depends(get_db),
):
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    if loan.status != "Approved":
        raise HTTPException(
            status_code=400,
            detail=f"Smart contract rule: loan must be 'Approved' before disbursement (current: '{loan.status}')",
        )

    tx_hash = None
    block_number = None
    if loan.contract_loan_id:
        try:
            tx_hash, block_number = blockchain_client.disburse_loan_on_chain(loan.contract_loan_id)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Smart contract disburse failed: {exc}")

    loan.status = "Disbursed"
    loan.disbursed_amount = loan.requested_amount
    db.commit()
    db.refresh(loan)

    append_audit_entry(
        db,
        loan_id=loan.id,
        event_type="LOAN_DISBURSED_SIMULATED",
        actor_id=current_user.id,
        actor_role=current_user.role,
        payload={
            "loan_ref": loan.loan_ref,
            "disbursed_amount": loan.disbursed_amount,
            "simulation": True,
        },
        contract_loan_id=loan.contract_loan_id,
        tx_hash=tx_hash,
        block_number=block_number,
    )

    return {
        "loan": serialize_loan(loan, include_details=True),
        "tx_hash": tx_hash,
        "block_number": block_number,
    }


@router.post("/{loan_id}/repay")
def repay_loan(
    loan_id: int,
    req: RepaymentRequest,
    current_user: User = Depends(require_roles(["borrower", "lender"])),
    db: Session = Depends(get_db),
):
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    if current_user.role == "borrower" and loan.borrower_id != current_user.id:
        raise HTTPException(status_code=403, detail="Borrowers can only repay their own loans")
    if loan.status != "Disbursed":
        raise HTTPException(
            status_code=400,
            detail=f"Loan must be 'Disbursed' to accept repayments (current: '{loan.status}')",
        )

    remaining = round(loan.requested_amount - loan.repaid_amount, 2)
    if req.amount > remaining + 0.01:
        raise HTTPException(
            status_code=400,
            detail=f"Repayment ({req.amount}) exceeds remaining balance ({remaining})",
        )

    amount_int = int(round(req.amount))
    if amount_int <= 0:
        raise HTTPException(status_code=400, detail="Repayment amount must be positive")

    tx_hash = None
    block_number = None
    if loan.contract_loan_id:
        try:
            tx_hash, block_number = blockchain_client.record_repayment_on_chain(
                loan.contract_loan_id, amount_int
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Smart contract repayment reverted: {exc}")

    repayment = Repayment(
        loan_id=loan.id,
        payer_id=current_user.id,
        amount=float(amount_int),
        tx_hash=tx_hash,
        block_number=block_number,
        status="Confirmed",
    )
    db.add(repayment)

    loan.repaid_amount = round(loan.repaid_amount + float(amount_int), 2)
    if loan.repaid_amount >= loan.requested_amount:
        loan.repaid_amount = loan.requested_amount
        loan.status = "Repaid"

    db.commit()
    db.refresh(loan)

    append_audit_entry(
        db,
        loan_id=loan.id,
        event_type="REPAYMENT_RECORDED_SIMULATED",
        actor_id=current_user.id,
        actor_role=current_user.role,
        payload={
            "loan_ref": loan.loan_ref,
            "repayment_amount": float(amount_int),
            "total_repaid": loan.repaid_amount,
            "status": loan.status,
            "simulation": True,
        },
        contract_loan_id=loan.contract_loan_id,
        tx_hash=tx_hash,
        block_number=block_number,
    )

    return {
        "loan": serialize_loan(loan, include_details=True),
        "tx_hash": tx_hash,
        "block_number": block_number,
    }
