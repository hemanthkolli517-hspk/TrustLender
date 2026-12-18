import json
import secrets
from pathlib import Path
from eth_account import Account

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
DB_PATH = BACKEND_DIR / "finchain_forge.db"
SHARED_CONTRACT_PATH = PROJECT_ROOT / "shared" / "LoanTrustLedger.json"
KEYS_FILE = BACKEND_DIR / ".local_runtime_keys.json"

HARDHAT_RPC_URL = "http://127.0.0.1:8545"
IPFS_SERVICE_URL = "http://127.0.0.1:5005"
KUBO_RPC_URL = "http://127.0.0.1:5001"
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 12


def _load_or_create_runtime_keys() -> dict:
    """Creates local ephemeral dev secrets once without hardcoding credentials in source."""
    if KEYS_FILE.exists():
        try:
            return json.loads(KEYS_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    issuer_acct = Account.create()
    data = {
        "jwt_secret": secrets.token_hex(32),
        "vc_issuer_private_key": issuer_acct.key.hex(),
        "vc_issuer_address": issuer_acct.address,
    }
    KEYS_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")
    return data


_KEYS = _load_or_create_runtime_keys()
JWT_SECRET = _KEYS["jwt_secret"]
VC_ISSUER_PRIVATE_KEY = _KEYS["vc_issuer_private_key"]
VC_ISSUER_ADDRESS = _KEYS["vc_issuer_address"]
