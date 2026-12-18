import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Iterable
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from eth_account import Account
from eth_account.messages import encode_defunct
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy.orm import Session

from .config import JWT_ALGORITHM, JWT_EXPIRE_HOURS, JWT_SECRET, VC_ISSUER_ADDRESS, VC_ISSUER_PRIVATE_KEY
from .database import get_db
from .models import User

pwd_hasher = PasswordHasher()
security_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return pwd_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return pwd_hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "did": user.demo_did,
        "full_name": user.full_name,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=JWT_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def issue_verifiable_credential(full_name: str, email: str, role: str, demo_did: str, wallet_address: str):
    """Issues a W3C-style JSON Verifiable Credential signed with ECDSA secp256k1."""
    vc_payload = {
        "@context": ["https://www.w3.org/2018/credentials/v1"],
        "id": f"urn:uuid:{uuid.uuid4()}",
        "type": ["VerifiableCredential", "FinChainDemoIdentityCredential"],
        "issuer": {
            "id": f"did:finchain:issuer:{VC_ISSUER_ADDRESS.lower()}",
            "name": "FinChain Forge Demo Identity Authority",
            "signerAddress": VC_ISSUER_ADDRESS,
        },
        "issuanceDate": datetime.now(timezone.utc).isoformat(),
        "credentialSubject": {
            "id": demo_did,
            "fullName": full_name,
            "demoEmail": email,
            "role": role,
            "walletAddress": wallet_address,
            "verificationTier": "SYNTHETIC_DEMO_VERIFIED",
        },
        "notice": "Hackathon demonstration credential using synthetic profile data only.",
    }
    canonical_json = json.dumps(vc_payload, sort_keys=True, separators=(",", ":"))
    msg = encode_defunct(text=canonical_json)
    signed = Account.sign_message(msg, private_key=VC_ISSUER_PRIVATE_KEY)
    return canonical_json, signed.signature.hex()


def verify_verifiable_credential(vc_payload_json: str, vc_signature: str) -> dict:
    try:
        parsed = json.loads(vc_payload_json)
        canonical_json = json.dumps(parsed, sort_keys=True, separators=(",", ":"))
        msg = encode_defunct(text=canonical_json)
        recovered = Account.recover_message(msg, signature=vc_signature)
        expected = VC_ISSUER_ADDRESS
        valid = recovered.lower() == expected.lower()
        return {
            "valid": valid,
            "recovered_signer": recovered,
            "expected_issuer": expected,
            "subject_did": parsed.get("credentialSubject", {}).get("id"),
            "role": parsed.get("credentialSubject", {}).get("role"),
        }
    except Exception as exc:
        return {
            "valid": False,
            "error": str(exc),
            "expected_issuer": VC_ISSUER_ADDRESS,
        }


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = int(payload["sub"])
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def require_roles(allowed_roles: Iterable[str]):
    allowed = set(allowed_roles)

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{current_user.role}' is not authorized. Required: {sorted(allowed)}",
            )
        return current_user

    return _checker
