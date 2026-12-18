from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=140)
    password: str = Field(..., min_length=6, max_length=100)
    role: Literal["borrower", "lender", "auditor"] = "borrower"
    wallet_address: Optional[str] = None


class LoginRequest(BaseModel):
    email: str
    password: str


class VerifyVCRequest(BaseModel):
    vc_payload_json: str
    vc_signature: str


class LoanCreateRequest(BaseModel):
    purpose: str = Field(..., min_length=3, max_length=180)
    monthly_income: float = Field(..., gt=0, le=5000000)
    repayment_history_score: float = Field(..., ge=0, le=100)
    existing_debt: float = Field(..., ge=0, le=10000000)
    requested_amount: float = Field(..., gt=0, le=2000000)
    tenure_months: int = Field(..., ge=1, le=120)
    employment_months: int = Field(..., ge=0, le=480)


class RiskPreviewRequest(BaseModel):
    monthly_income: float = Field(..., gt=0, le=5000000)
    repayment_history_score: float = Field(..., ge=0, le=100)
    existing_debt: float = Field(..., ge=0, le=10000000)
    requested_amount: float = Field(..., gt=0, le=2000000)
    tenure_months: int = Field(..., ge=1, le=120)
    employment_months: int = Field(..., ge=0, le=480)


class LoanDecisionRequest(BaseModel):
    approved: bool
    reason: str = Field(..., min_length=4, max_length=500)


class RepaymentRequest(BaseModel):
    amount: float = Field(..., gt=0)


class ContractActionTestRequest(BaseModel):
    loan_id: int
    action: Literal[
        "valid_disburse",
        "invalid_disburse_before_approval",
        "valid_repay",
        "invalid_repay_zero",
        "invalid_repay_overpay",
        "invalid_unauthorized_decision",
    ]
    amount: Optional[float] = 1000.0


class TamperSimulationRequest(BaseModel):
    entry_id: int
    tampered_note: str = Field(default="TAMPERED_AMOUNT_999999", min_length=3, max_length=200)
