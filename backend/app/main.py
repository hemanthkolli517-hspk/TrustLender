import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .auth import hash_password, issue_verifiable_credential
from .blockchain_client import append_audit_entry, blockchain_client
from .database import Base, SessionLocal, engine
from .ipfs_client import ipfs_client
from .models import User
from .routers import audit_routes, auth_routes, contract_routes, ipfs_routes, loan_routes


def seed_demo_users(db: Session):
    bc_status = blockchain_client.get_status()
    accounts = bc_status.get("test_accounts") or [
        "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
        "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
        "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
    ]
    demo_specs = [
        ("Aarav Demo Borrower", "borrower@finchain.demo", "borrower", accounts[2] if len(accounts) > 2 else accounts[0]),
        ("Priya Demo Lender", "lender@finchain.demo", "lender", accounts[0]),
        ("Vikram Demo Auditor", "auditor@finchain.demo", "auditor", accounts[3] if len(accounts) > 3 else accounts[0]),
    ]
    for full_name, email, role, wallet in demo_specs:
        if db.query(User).filter(User.email == email).first():
            continue
        did = f"did:finchain:{role}:{uuid.uuid4().hex[:10]}"
        vc_json, vc_sig = issue_verifiable_credential(full_name, email, role, did, wallet)
        u = User(
            full_name=full_name,
            email=email,
            password_hash=hash_password("DemoUser@123"),
            role=role,
            demo_did=did,
            wallet_address=wallet,
            vc_payload_json=vc_json,
            vc_signature=vc_sig,
        )
        db.add(u)
        db.commit()
        db.refresh(u)
        append_audit_entry(
            db,
            loan_id=None,
            event_type="DEMO_IDENTITY_SEEDED",
            actor_id=u.id,
            actor_role=u.role,
            payload={"demo_did": u.demo_did, "role": u.role, "wallet_address": u.wallet_address},
        )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_users(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="FinChain Forge 2K26 — Smart Lending & Financial Trust API",
    version="1.0.0",
    description="AI-Powered Blockchain-Based Smart Lending & Financial Trust Platform (Hackathon Prototype)",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(loan_routes.router)
app.include_router(contract_routes.router)
app.include_router(ipfs_routes.router)
app.include_router(audit_routes.router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "blockchain": blockchain_client.get_status(),
        "ipfs": ipfs_client.get_status(),
    }
