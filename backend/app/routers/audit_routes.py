import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_roles
from ..blockchain_client import verify_audit_chain
from ..database import get_db
from ..models import AuditLedgerEntry, User
from ..schemas import TamperSimulationRequest

router = APIRouter(prefix="/api/audit", tags=["Audit & Tamper Detection"])

# In-memory backup of original payload before a demo tamper simulation so auditor can restore cleanly
_TAMPER_BACKUP: dict[int, str] = {}


@router.get("/ledger")
def get_audit_ledger(
    loan_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return verify_audit_chain(db, loan_id=loan_id)


@router.post("/simulate-tamper")
def simulate_tamper(
    req: TamperSimulationRequest,
    _auditor: User = Depends(require_roles(["auditor", "lender"])),
    db: Session = Depends(get_db),
):
    """
    Demonstrates tamper detection by altering an off-chain SQLite payload without updating
    its cryptographic hash chain or on-chain Solidity anchor.
    """
    entry = db.query(AuditLedgerEntry).filter(AuditLedgerEntry.id == req.entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Audit ledger entry not found")

    if entry.id not in _TAMPER_BACKUP:
        _TAMPER_BACKUP[entry.id] = entry.payload_json

    try:
        parsed = json.loads(entry.payload_json)
    except Exception:
        parsed = {"raw": entry.payload_json}

    parsed["_TAMPERED_TEST_FIELD"] = req.tampered_note
    entry.payload_json = json.dumps(parsed, sort_keys=True, separators=(",", ":"))
    db.commit()

    verification = verify_audit_chain(db)
    return {
        "message": f"Simulated off-chain modification on entry #{entry.id}. Verification now detects tampering!",
        "verification": verification,
    }


@router.post("/restore-tamper/{entry_id}")
def restore_tamper(
    entry_id: int,
    _auditor: User = Depends(require_roles(["auditor", "lender"])),
    db: Session = Depends(get_db),
):
    entry = db.query(AuditLedgerEntry).filter(AuditLedgerEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Audit ledger entry not found")

    if entry_id in _TAMPER_BACKUP:
        entry.payload_json = _TAMPER_BACKUP.pop(entry_id)
        db.commit()
    else:
        try:
            parsed = json.loads(entry.payload_json)
            if "_TAMPERED_TEST_FIELD" in parsed:
                del parsed["_TAMPERED_TEST_FIELD"]
                entry.payload_json = json.dumps(parsed, sort_keys=True, separators=(",", ":"))
                db.commit()
        except Exception:
            pass

    verification = verify_audit_chain(db)
    return {
        "message": f"Restored original payload for entry #{entry_id}.",
        "verification": verification,
    }
