from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..blockchain_client import append_audit_entry, blockchain_client
from ..database import get_db
from ..models import LoanApplication, Repayment, User
from ..schemas import ContractActionTestRequest

router = APIRouter(prefix="/api/contract", tags=["Smart Contracts"])


@router.get("/status")
def contract_status():
    return blockchain_client.get_status()


@router.get("/loans/{loan_id}")
def get_on_chain_loan(loan_id: int, _user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    if not loan.contract_loan_id:
        return {"deployed": False, "on_chain_loan": None}
    return {
        "deployed": True,
        "contract_loan_id": loan.contract_loan_id,
        "on_chain_loan": blockchain_client.get_on_chain_loan(loan.contract_loan_id),
    }


@router.post("/test-condition")
def test_smart_contract_condition(
    req: ContractActionTestRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    loan = db.query(LoanApplication).filter(LoanApplication.id == req.loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    if not loan.contract_loan_id:
        raise HTTPException(
            status_code=400,
            detail="This loan does not have an on-chain contract ID yet. Ensure Hardhat node is running.",
        )

    amount_int = int(round(req.amount or 1000))
    result = blockchain_client.run_condition_test(loan.contract_loan_id, req.action, amount_int)

    # Sync DB state if a valid transaction succeeded
    if result.get("success") and req.action == "valid_disburse" and loan.status == "Approved":
        loan.status = "Disbursed"
        loan.disbursed_amount = loan.requested_amount
        db.commit()
    elif result.get("success") and req.action == "valid_repay" and loan.status == "Disbursed":
        db.add(
            Repayment(
                loan_id=loan.id,
                payer_id=current_user.id,
                amount=float(amount_int),
                tx_hash=result.get("tx_hash"),
                block_number=result.get("block_number"),
                status="Confirmed",
            )
        )
        loan.repaid_amount = round(loan.repaid_amount + float(amount_int), 2)
        if loan.repaid_amount >= loan.requested_amount:
            loan.repaid_amount = loan.requested_amount
            loan.status = "Repaid"
        db.commit()

    append_audit_entry(
        db,
        loan_id=loan.id,
        event_type="SMART_CONTRACT_CONDITION_TEST",
        actor_id=current_user.id,
        actor_role=current_user.role,
        payload={
            "action": req.action,
            "success": result.get("success"),
            "reverted": result.get("reverted"),
            "revert_reason": result.get("revert_reason"),
        },
        contract_loan_id=loan.contract_loan_id,
        tx_hash=result.get("tx_hash"),
        block_number=result.get("block_number"),
    )

    on_chain = blockchain_client.get_on_chain_loan(loan.contract_loan_id)
    return {"test_result": result, "on_chain_state": on_chain}
