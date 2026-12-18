from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(160), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, index=True)  # borrower | lender | auditor
    demo_did = Column(String(128), unique=True, nullable=False)
    wallet_address = Column(String(64), nullable=False)
    vc_payload_json = Column(Text, nullable=False)
    vc_signature = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    loans = relationship("LoanApplication", back_populates="borrower", foreign_keys="LoanApplication.borrower_id")


class LoanApplication(Base):
    __tablename__ = "loans"

    id = Column(Integer, primary_key=True, index=True)
    loan_ref = Column(String(32), unique=True, index=True, nullable=False)
    borrower_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    purpose = Column(String(200), nullable=False)
    monthly_income = Column(Float, nullable=False)
    repayment_history_score = Column(Float, nullable=False)
    existing_debt = Column(Float, nullable=False)
    requested_amount = Column(Float, nullable=False)
    tenure_months = Column(Integer, nullable=False)
    employment_months = Column(Integer, nullable=False)
    debt_to_income_ratio = Column(Float, nullable=False)
    emi_to_income_ratio = Column(Float, nullable=False)

    risk_category = Column(String(20), nullable=False)  # Low | Medium | High
    trust_score = Column(Float, nullable=False)
    risk_probabilities_json = Column(Text, nullable=False)
    ml_explanation_json = Column(Text, nullable=False)
    risk_data_hash = Column(String(100), nullable=False)

    status = Column(String(24), default="Pending", nullable=False)  # Pending | Approved | Rejected | Disbursed | Repaid
    decision_reason = Column(Text, nullable=True)
    decided_by = Column(Integer, ForeignKey("users.id"), nullable=True)

    disbursed_amount = Column(Float, default=0.0, nullable=False)
    repaid_amount = Column(Float, default=0.0, nullable=False)
    contract_loan_id = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    borrower = relationship("User", back_populates="loans", foreign_keys=[borrower_id])
    repayments = relationship("Repayment", back_populates="loan", cascade="all, delete-orphan")
    documents = relationship("LoanDocument", back_populates="loan", cascade="all, delete-orphan")
    audit_entries = relationship("AuditLedgerEntry", back_populates="loan", cascade="all, delete-orphan")


class Repayment(Base):
    __tablename__ = "repayments"

    id = Column(Integer, primary_key=True, index=True)
    loan_id = Column(Integer, ForeignKey("loans.id"), nullable=False)
    payer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    amount = Column(Float, nullable=False)
    tx_hash = Column(String(100), nullable=True)
    block_number = Column(Integer, nullable=True)
    status = Column(String(32), default="Confirmed", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    loan = relationship("LoanApplication", back_populates="repayments")


class LoanDocument(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    loan_id = Column(Integer, ForeignKey("loans.id"), nullable=False)
    uploaded_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    filename = Column(String(255), nullable=False)
    content_type = Column(String(120), nullable=False)
    file_size = Column(Integer, nullable=False)
    cid = Column(String(160), nullable=False, index=True)
    sha256_hash = Column(String(100), nullable=False)
    storage_engine = Column(String(64), nullable=False)
    tx_hash = Column(String(100), nullable=True)
    block_number = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    loan = relationship("LoanApplication", back_populates="documents")


class AuditLedgerEntry(Base):
    __tablename__ = "audit_ledger"

    id = Column(Integer, primary_key=True, index=True)
    loan_id = Column(Integer, ForeignKey("loans.id"), nullable=True, index=True)
    event_type = Column(String(64), nullable=False)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    actor_role = Column(String(32), nullable=False)
    payload_json = Column(Text, nullable=False)
    payload_hash = Column(String(100), nullable=False)
    prev_hash = Column(String(100), nullable=False)
    record_hash = Column(String(100), nullable=False)
    tx_hash = Column(String(100), nullable=True)
    block_number = Column(Integer, nullable=True)
    on_chain_verified = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    loan = relationship("LoanApplication", back_populates="audit_entries")
