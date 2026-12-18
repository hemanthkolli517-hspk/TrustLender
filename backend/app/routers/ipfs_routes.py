import hashlib
from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..blockchain_client import append_audit_entry, blockchain_client
from ..database import get_db
from ..ipfs_client import ipfs_client
from ..models import LoanApplication, LoanDocument, User

router = APIRouter(prefix="/api/ipfs", tags=["IPFS Document Storage"])


@router.get("/status")
def ipfs_status():
    return ipfs_client.get_status()


def _store_document_to_ipfs(
    db: Session,
    loan: LoanApplication,
    user: User,
    filename: str,
    content: bytes,
    content_type: str,
):
    doc_sha256 = "0x" + hashlib.sha256(content).hexdigest()
    try:
        ipfs_res = ipfs_client.add_file(filename, content, content_type)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"IPFS node unavailable. Start ipfs-service on port 5005 or Kubo daemon: {exc}",
        )

    cid = ipfs_res["cid"]
    engine = ipfs_res.get("engine", "helia-unixfs-local")

    tx_hash = None
    block_number = None
    if loan.contract_loan_id:
        try:
            tx_hash, block_number = blockchain_client.anchor_document_on_chain(
                loan.contract_loan_id, cid, doc_sha256
            )
        except Exception:
            pass

    doc = LoanDocument(
        loan_id=loan.id,
        uploaded_by=user.id,
        filename=filename,
        content_type=content_type,
        file_size=len(content),
        cid=cid,
        sha256_hash=doc_sha256,
        storage_engine=engine,
        tx_hash=tx_hash,
        block_number=block_number,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    append_audit_entry(
        db,
        loan_id=loan.id,
        event_type="IPFS_DOCUMENT_STORED",
        actor_id=user.id,
        actor_role=user.role,
        payload={
            "loan_ref": loan.loan_ref,
            "filename": filename,
            "cid": cid,
            "sha256_hash": doc_sha256,
            "engine": engine,
        },
        contract_loan_id=loan.contract_loan_id,
        tx_hash=tx_hash,
        block_number=block_number,
    )

    return {
        "id": doc.id,
        "loan_id": doc.loan_id,
        "filename": doc.filename,
        "content_type": doc.content_type,
        "file_size": doc.file_size,
        "cid": doc.cid,
        "sha256_hash": doc.sha256_hash,
        "storage_engine": doc.storage_engine,
        "tx_hash": doc.tx_hash,
        "block_number": doc.block_number,
        "created_at": doc.created_at.isoformat() if doc.created_at else None,
    }


@router.post("/upload/{loan_id}")
async def upload_loan_document(
    loan_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    if current_user.role == "borrower" and loan.borrower_id != current_user.id:
        raise HTTPException(status_code=403, detail="Cannot upload documents for another borrower's loan")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    doc_info = _store_document_to_ipfs(
        db=db,
        loan=loan,
        user=current_user,
        filename=file.filename or "agreement.txt",
        content=content,
        content_type=file.content_type or "application/octet-stream",
    )
    return {"document": doc_info}


@router.post("/generate-agreement/{loan_id}")
def generate_sample_agreement(
    loan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")

    agreement_text = f"""====================================================================
FINCHAIN FORGE 2K26 — SIMULATED SMART LOAN AGREEMENT (SYNTHETIC)
====================================================================
Loan Reference     : {loan.loan_ref}
Contract Loan ID   : {loan.contract_loan_id or 'Off-chain fallback'}
Borrower Name      : {loan.borrower.full_name if loan.borrower else 'Demo Borrower'}
Borrower Demo DID  : {loan.borrower.demo_did if loan.borrower else 'did:finchain:demo'}
Wallet Address     : {loan.borrower.wallet_address if loan.borrower else '0x0'}
Loan Purpose       : {loan.purpose}
Principal (Test)   : INR {loan.requested_amount:,.2f} (Simulated Test Units)
Tenure             : {loan.tenure_months} months
AI Risk Category   : {loan.risk_category} (Trust Score: {loan.trust_score}/100)
Current Status     : {loan.status}
Decision Reason    : {loan.decision_reason or 'Pending lender review'}
--------------------------------------------------------------------
DISCLAIMER:
This document is generated for a hackathon demonstration prototype.
No real currency, real Aadhaar/PAN, or real banking rails are used.
====================================================================
"""
    doc_info = _store_document_to_ipfs(
        db=db,
        loan=loan,
        user=current_user,
        filename=f"{loan.loan_ref}_Smart_Loan_Agreement.txt",
        content=agreement_text.encode("utf-8"),
        content_type="text/plain",
    )
    return {"document": doc_info}


@router.get("/documents/{loan_id}")
def list_loan_documents(
    loan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    loan = db.query(LoanApplication).filter(LoanApplication.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    if current_user.role == "borrower" and loan.borrower_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    docs = db.query(LoanDocument).filter(LoanDocument.loan_id == loan_id).order_by(LoanDocument.id.desc()).all()
    return {
        "documents": [
            {
                "id": d.id,
                "loan_id": d.loan_id,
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
            for d in docs
        ]
    }


@router.get("/retrieve/{cid}")
def retrieve_from_ipfs(cid: str):
    try:
        content, content_type = ipfs_client.get_file(cid)
    except Exception as exc:
        raise HTTPException(status_code=404, detail=f"Failed to retrieve CID '{cid}' from IPFS: {exc}")

    sha256_actual = "0x" + hashlib.sha256(content).hexdigest()
    return Response(
        content=content,
        media_type=content_type,
        headers={
            "X-IPFS-CID": cid,
            "X-Content-SHA256": sha256_actual,
        },
    )
