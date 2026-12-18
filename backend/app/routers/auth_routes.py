import json
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import (
    create_access_token,
    get_current_user,
    hash_password,
    issue_verifiable_credential,
    verify_password,
    verify_verifiable_credential,
)
from ..blockchain_client import append_audit_entry, blockchain_client
from ..database import get_db
from ..models import User
from ..schemas import LoginRequest, RegisterRequest, VerifyVCRequest

router = APIRouter(prefix="/api/auth", tags=["Identity & Auth"])


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "demo_did": user.demo_did,
        "wallet_address": user.wallet_address,
        "vc_payload": json.loads(user.vc_payload_json),
        "vc_payload_json": user.vc_payload_json,
        "vc_signature": user.vc_signature,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(req: RegisterRequest, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this demo email already exists")

    demo_did = f"did:finchain:{req.role}:{uuid.uuid4().hex[:12]}"

    # Pick a deterministic Hardhat test wallet if user did not connect MetaMask
    bc_status = blockchain_client.get_status()
    accounts = bc_status.get("test_accounts") or []
    if req.wallet_address:
        wallet = req.wallet_address
    elif req.role == "lender" and len(accounts) >= 2:
        wallet = accounts[0]
    elif req.role == "auditor" and len(accounts) >= 4:
        wallet = accounts[3]
    elif len(accounts) >= 3:
        wallet = accounts[2]
    else:
        wallet = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"

    vc_json, vc_sig = issue_verifiable_credential(
        full_name=req.full_name.strip(),
        email=email,
        role=req.role,
        demo_did=demo_did,
        wallet_address=wallet,
    )

    user = User(
        full_name=req.full_name.strip(),
        email=email,
        password_hash=hash_password(req.password),
        role=req.role,
        demo_did=demo_did,
        wallet_address=wallet,
        vc_payload_json=vc_json,
        vc_signature=vc_sig,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    append_audit_entry(
        db,
        loan_id=None,
        event_type="IDENTITY_VC_ISSUED",
        actor_id=user.id,
        actor_role=user.role,
        payload={
            "demo_did": user.demo_did,
            "role": user.role,
            "wallet_address": user.wallet_address,
            "vc_signature_prefix": user.vc_signature[:22],
        },
    )

    token = create_access_token(user)
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.post("/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token(user)
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return {"user": serialize_user(current_user)}


@router.post("/verify-vc")
def verify_vc(req: VerifyVCRequest):
    return verify_verifiable_credential(req.vc_payload_json, req.vc_signature)


@router.get("/demo-accounts")
def demo_accounts():
    return {
        "note": "Hackathon synthetic test accounts only. Never use real personal credentials.",
        "accounts": [
            {"role": "borrower", "email": "borrower@finchain.demo", "password": "DemoUser@123", "name": "Aarav Demo Borrower"},
            {"role": "lender", "email": "lender@finchain.demo", "password": "DemoUser@123", "name": "Priya Demo Lender"},
            {"role": "auditor", "email": "auditor@finchain.demo", "password": "DemoUser@123", "name": "Vikram Demo Auditor"},
        ],
    }
