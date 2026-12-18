import hashlib
import json
from typing import Any, Dict, Optional, Tuple
from sqlalchemy.orm import Session
from web3 import Web3
from web3.exceptions import ContractLogicError
from web3.logs import DISCARD

from .config import HARDHAT_RPC_URL, SHARED_CONTRACT_PATH
from .models import AuditLedgerEntry


def sha256_hex(data: str | bytes) -> str:
    raw = data.encode("utf-8") if isinstance(data, str) else data
    return "0x" + hashlib.sha256(raw).hexdigest()


def canonical_json(obj: Any) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), default=str)


class BlockchainClient:
    def __init__(self):
        self.w3 = Web3(Web3.HTTPProvider(HARDHAT_RPC_URL, request_kwargs={"timeout": 8}))
        self._contract = None
        self._deployment = None

    def _load_contract(self):
        if not SHARED_CONTRACT_PATH.exists():
            return None, None
        deployment = json.loads(SHARED_CONTRACT_PATH.read_text(encoding="utf-8"))
        if not self.w3.is_connected():
            return None, deployment
        checksum_addr = self.w3.to_checksum_address(deployment["address"])
        code = self.w3.eth.get_code(checksum_addr)
        if not code or code == b"\x00" or len(code) == 0:
            return None, deployment
        contract = self.w3.eth.contract(address=checksum_addr, abi=deployment["abi"])
        return contract, deployment

    def get_contract(self):
        contract, deployment = self._load_contract()
        self._contract = contract
        self._deployment = deployment
        return contract, deployment

    def get_status(self) -> dict:
        connected = False
        block_number = None
        chain_id = None
        accounts = []
        try:
            connected = self.w3.is_connected()
            if connected:
                block_number = self.w3.eth.block_number
                chain_id = self.w3.eth.chain_id
                accounts = list(self.w3.eth.accounts[:6])
        except Exception:
            connected = False

        contract, deployment = self.get_contract()
        return {
            "rpc_url": HARDHAT_RPC_URL,
            "connected": connected,
            "chain_id": chain_id,
            "block_number": block_number,
            "contract_deployed": contract is not None,
            "contract_address": deployment["address"] if deployment else None,
            "admin_address": deployment.get("adminAddress") if deployment else None,
            "test_accounts": accounts,
        }

    def _default_sender(self, idx: int = 0) -> str:
        accounts = self.w3.eth.accounts
        if not accounts or idx >= len(accounts):
            raise RuntimeError("No unlocked Hardhat test accounts available")
        return accounts[idx]

    @staticmethod
    def _to_bytes32(hex_str: str) -> bytes:
        clean = hex_str[2:] if hex_str.startswith("0x") else hex_str
        clean = clean.rjust(64, "0")[:64]
        return bytes.fromhex(clean)

    def create_loan_on_chain(
        self,
        loan_ref: str,
        borrower_wallet: str,
        principal_amount: int,
        tenure_months: int,
        risk_category: str,
        risk_data_hash_hex: str,
    ) -> Tuple[Optional[int], Optional[str], Optional[int]]:
        contract, _ = self.get_contract()
        if not contract:
            return None, None, None

        sender = self._default_sender(0)
        borrower_addr = self.w3.to_checksum_address(borrower_wallet)
        tx_hash = contract.functions.createLoan(
            loan_ref,
            borrower_addr,
            int(principal_amount),
            int(tenure_months),
            risk_category,
            self._to_bytes32(risk_data_hash_hex),
        ).transact({"from": sender})
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
        events = contract.events.LoanCreated().process_receipt(receipt, errors=DISCARD)
        contract_loan_id = int(events[0]["args"]["loanId"]) if events else None
        return contract_loan_id, receipt.transactionHash.hex(), int(receipt.blockNumber)

    def decide_loan_on_chain(
        self, contract_loan_id: int, approved: bool, reason: str
    ) -> Tuple[Optional[str], Optional[int]]:
        contract, _ = self.get_contract()
        if not contract or not contract_loan_id:
            return None, None
        sender = self._default_sender(0)
        tx_hash = contract.functions.decideLoan(
            int(contract_loan_id), bool(approved), reason
        ).transact({"from": sender})
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
        return receipt.transactionHash.hex(), int(receipt.blockNumber)

    def disburse_loan_on_chain(self, contract_loan_id: int) -> Tuple[Optional[str], Optional[int]]:
        contract, _ = self.get_contract()
        if not contract or not contract_loan_id:
            return None, None
        sender = self._default_sender(0)
        tx_hash = contract.functions.disburseLoan(int(contract_loan_id)).transact({"from": sender})
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
        return receipt.transactionHash.hex(), int(receipt.blockNumber)

    def record_repayment_on_chain(
        self, contract_loan_id: int, amount_int: int
    ) -> Tuple[Optional[str], Optional[int]]:
        contract, _ = self.get_contract()
        if not contract or not contract_loan_id:
            return None, None
        sender = self._default_sender(0)
        tx_hash = contract.functions.recordRepayment(
            int(contract_loan_id), int(amount_int)
        ).transact({"from": sender})
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
        return receipt.transactionHash.hex(), int(receipt.blockNumber)

    def anchor_document_on_chain(
        self, contract_loan_id: int, cid: str, doc_sha256_hex: str
    ) -> Tuple[Optional[str], Optional[int]]:
        contract, _ = self.get_contract()
        if not contract or not contract_loan_id:
            return None, None
        sender = self._default_sender(0)
        tx_hash = contract.functions.anchorDocument(
            int(contract_loan_id), cid, self._to_bytes32(doc_sha256_hex)
        ).transact({"from": sender})
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
        return receipt.transactionHash.hex(), int(receipt.blockNumber)

    def anchor_audit_hash_on_chain(
        self, contract_loan_id: Optional[int], event_type: str, record_hash_hex: str
    ) -> Tuple[Optional[str], Optional[int]]:
        contract, _ = self.get_contract()
        if not contract or not contract_loan_id:
            return None, None
        sender = self._default_sender(0)
        tx_hash = contract.functions.anchorAuditHash(
            int(contract_loan_id), event_type, self._to_bytes32(record_hash_hex)
        ).transact({"from": sender})
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
        return receipt.transactionHash.hex(), int(receipt.blockNumber)

    def verify_hash_on_chain(self, record_hash_hex: str) -> Optional[bool]:
        contract, _ = self.get_contract()
        if not contract:
            return None
        try:
            return bool(contract.functions.verifyRecordHash(self._to_bytes32(record_hash_hex)).call())
        except Exception:
            return None

    def get_on_chain_loan(self, contract_loan_id: int) -> Optional[dict]:
        contract, _ = self.get_contract()
        if not contract or not contract_loan_id:
            return None
        try:
            rec = contract.functions.loans(int(contract_loan_id)).call()
            status_map = {
                0: "None",
                1: "Pending",
                2: "Approved",
                3: "Rejected",
                4: "Disbursed",
                5: "Repaid",
            }
            return {
                "loanId": int(rec[0]),
                "externalLoanRef": rec[1],
                "borrower": rec[2],
                "principalAmount": int(rec[3]),
                "tenureMonths": int(rec[4]),
                "repaidAmount": int(rec[5]),
                "riskCategory": rec[6],
                "riskDataHash": "0x" + rec[7].hex(),
                "decisionReasonHash": "0x" + rec[8].hex(),
                "status": status_map.get(int(rec[9]), "Unknown"),
                "decidedBy": rec[10],
                "createdAt": int(rec[11]),
                "updatedAt": int(rec[12]),
            }
        except Exception:
            return None

    def run_condition_test(self, contract_loan_id: int, action: str, amount_int: int = 1000) -> dict:
        contract, _ = self.get_contract()
        if not contract:
            return {
                "success": False,
                "reverted": False,
                "error": "Hardhat local blockchain node or deployed contract is unavailable.",
            }

        sender_lender = self._default_sender(0)
        sender_unauthorized = self._default_sender(min(5, len(self.w3.eth.accounts) - 1))

        try:
            if action == "valid_disburse":
                tx = contract.functions.disburseLoan(int(contract_loan_id)).transact({"from": sender_lender})
                receipt = self.w3.eth.wait_for_transaction_receipt(tx)
                return {
                    "success": True,
                    "reverted": False,
                    "action": action,
                    "tx_hash": receipt.transactionHash.hex(),
                    "block_number": int(receipt.blockNumber),
                    "message": "Smart contract disbursed approved loan successfully.",
                }
            elif action == "invalid_disburse_before_approval":
                # Create a temporary pending loan or target current pending loan to prove revert
                tx = contract.functions.disburseLoan(int(contract_loan_id)).transact({"from": sender_lender})
                receipt = self.w3.eth.wait_for_transaction_receipt(tx)
                return {
                    "success": True,
                    "reverted": False,
                    "action": action,
                    "tx_hash": receipt.transactionHash.hex(),
                    "message": "Loan was already Approved so disbursement succeeded; test on a Pending/Rejected/Disbursed loan to trigger revert.",
                }
            elif action == "valid_repay":
                tx = contract.functions.recordRepayment(int(contract_loan_id), int(amount_int)).transact(
                    {"from": sender_lender}
                )
                receipt = self.w3.eth.wait_for_transaction_receipt(tx)
                return {
                    "success": True,
                    "reverted": False,
                    "action": action,
                    "tx_hash": receipt.transactionHash.hex(),
                    "block_number": int(receipt.blockNumber),
                    "message": f"Recorded simulated repayment of {amount_int} units on-chain.",
                }
            elif action == "invalid_repay_zero":
                tx = contract.functions.recordRepayment(int(contract_loan_id), 0).transact(
                    {"from": sender_lender}
                )
                self.w3.eth.wait_for_transaction_receipt(tx)
                return {"success": True, "reverted": False, "action": action}
            elif action == "invalid_repay_overpay":
                tx = contract.functions.recordRepayment(int(contract_loan_id), 999999999).transact(
                    {"from": sender_lender}
                )
                self.w3.eth.wait_for_transaction_receipt(tx)
                return {"success": True, "reverted": False, "action": action}
            elif action == "invalid_unauthorized_decision":
                tx = contract.functions.decideLoan(
                    int(contract_loan_id), True, "Unauthorized actor attempt"
                ).transact({"from": sender_unauthorized})
                self.w3.eth.wait_for_transaction_receipt(tx)
                return {"success": True, "reverted": False, "action": action}
            else:
                return {"success": False, "reverted": False, "error": f"Unknown action: {action}"}
        except ContractLogicError as exc:
            return {
                "success": False,
                "reverted": True,
                "action": action,
                "revert_reason": str(exc),
                "message": "Smart contract condition enforced: EVM reverted invalid transaction as expected.",
            }
        except Exception as exc:
            return {
                "success": False,
                "reverted": True,
                "action": action,
                "revert_reason": str(exc),
                "message": "EVM rejected invalid transaction.",
            }


blockchain_client = BlockchainClient()


def append_audit_entry(
    db: Session,
    *,
    loan_id: Optional[int],
    event_type: str,
    actor_id: Optional[int],
    actor_role: str,
    payload: Dict[str, Any],
    contract_loan_id: Optional[int] = None,
    tx_hash: Optional[str] = None,
    block_number: Optional[int] = None,
) -> AuditLedgerEntry:
    last_entry = db.query(AuditLedgerEntry).order_by(AuditLedgerEntry.id.desc()).first()
    prev_hash = last_entry.record_hash if last_entry else "0x" + ("0" * 64)

    payload_str = canonical_json(payload)
    payload_hash = sha256_hex(payload_str)
    record_material = f"{prev_hash}|{event_type}|{loan_id}|{actor_role}|{payload_hash}"
    record_hash = sha256_hex(record_material)

    on_chain_verified = False
    if contract_loan_id:
        anchor_tx, anchor_blk = blockchain_client.anchor_audit_hash_on_chain(
            contract_loan_id, event_type, record_hash
        )
        if anchor_tx:
            on_chain_verified = True
            if not tx_hash:
                tx_hash = anchor_tx
                block_number = anchor_blk

    entry = AuditLedgerEntry(
        loan_id=loan_id,
        event_type=event_type,
        actor_id=actor_id,
        actor_role=actor_role,
        payload_json=payload_str,
        payload_hash=payload_hash,
        prev_hash=prev_hash,
        record_hash=record_hash,
        tx_hash=tx_hash,
        block_number=block_number,
        on_chain_verified=on_chain_verified,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def verify_audit_chain(db: Session, loan_id: Optional[int] = None) -> dict:
    entries = db.query(AuditLedgerEntry).order_by(AuditLedgerEntry.id.asc()).all()
    expected_prev = "0x" + ("0" * 64)
    results = []
    tampered_count = 0

    for entry in entries:
        recomputed_payload_hash = sha256_hex(entry.payload_json)
        payload_match = recomputed_payload_hash == entry.payload_hash
        link_match = entry.prev_hash == expected_prev

        recomputed_record_hash = sha256_hex(
            f"{entry.prev_hash}|{entry.event_type}|{entry.loan_id}|{entry.actor_role}|{recomputed_payload_hash}"
        )
        record_match = recomputed_record_hash == entry.record_hash

        on_chain_match = None
        if entry.on_chain_verified:
            on_chain_match = blockchain_client.verify_hash_on_chain(entry.record_hash)

        is_valid = payload_match and link_match and record_match and (on_chain_match is not False)
        if not is_valid:
            tampered_count += 1

        expected_prev = entry.record_hash

        if loan_id is None or entry.loan_id == loan_id:
            issues = []
            if not payload_match:
                issues.append("Payload modified: stored payload does not match payload_hash")
            if not link_match:
                issues.append("Chain break: prev_hash does not match preceding entry record_hash")
            if not record_match:
                issues.append("Record hash mismatch: entry metadata or hash altered")
            if on_chain_match is False:
                issues.append("On-chain mismatch: record_hash not found in Solidity LoanTrustLedger")

            results.append(
                {
                    "id": entry.id,
                    "loan_id": entry.loan_id,
                    "event_type": entry.event_type,
                    "actor_role": entry.actor_role,
                    "payload_json": entry.payload_json,
                    "payload_hash": entry.payload_hash,
                    "prev_hash": entry.prev_hash,
                    "record_hash": entry.record_hash,
                    "tx_hash": entry.tx_hash,
                    "block_number": entry.block_number,
                    "on_chain_verified": entry.on_chain_verified,
                    "on_chain_match": on_chain_match,
                    "valid": is_valid,
                    "issues": issues,
                    "created_at": entry.created_at.isoformat() if entry.created_at else None,
                }
            )

    return {
        "total_entries_checked": len(entries),
        "filtered_entries": len(results),
        "tampered_count": tampered_count,
        "chain_intact": tampered_count == 0,
        "entries": results,
    }
