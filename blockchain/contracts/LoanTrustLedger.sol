// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title LoanTrustLedger
 * @notice Simulates a transparent, tamper-evident smart lending lifecycle for FinChain Forge.
 *         All amounts represent simulated test currency units (never real money or banking rails).
 */
contract LoanTrustLedger {
    enum LoanStatus {
        None,
        Pending,
        Approved,
        Rejected,
        Disbursed,
        Repaid
    }

    struct LoanRecord {
        uint256 loanId;
        string externalLoanRef;
        address borrower;
        uint256 principalAmount;
        uint256 tenureMonths;
        uint256 repaidAmount;
        string riskCategory;
        bytes32 riskDataHash;
        bytes32 decisionReasonHash;
        LoanStatus status;
        address decidedBy;
        uint256 createdAt;
        uint256 updatedAt;
    }

    struct DocumentAnchor {
        string cid;
        bytes32 docSha256;
        address uploader;
        uint256 timestamp;
    }

    address public admin;
    uint256 public nextLoanId = 1;

    mapping(address => bool) public authorizedLenders;
    mapping(uint256 => LoanRecord) public loans;
    mapping(uint256 => DocumentAnchor[]) private loanDocuments;
    mapping(uint256 => bytes32[]) private loanAuditHashes;
    mapping(bytes32 => bool) public anchoredRecordHashes;

    event LenderAuthorized(address indexed lender, bool authorized);
    event LoanCreated(
        uint256 indexed loanId,
        string externalLoanRef,
        address indexed borrower,
        uint256 principalAmount,
        string riskCategory,
        bytes32 riskDataHash,
        uint256 timestamp
    );
    event LoanDecided(
        uint256 indexed loanId,
        bool approved,
        address indexed lender,
        string reason,
        bytes32 decisionReasonHash,
        uint256 timestamp
    );
    event LoanDisbursed(
        uint256 indexed loanId,
        address indexed borrower,
        uint256 amount,
        uint256 timestamp
    );
    event RepaymentRecorded(
        uint256 indexed loanId,
        address indexed payer,
        uint256 amount,
        uint256 totalRepaid,
        uint256 remaining,
        bool fullyRepaid,
        uint256 timestamp
    );
    event DocumentAnchored(
        uint256 indexed loanId,
        string cid,
        bytes32 docSha256,
        address indexed uploader,
        uint256 timestamp
    );
    event AuditHashAnchored(
        uint256 indexed loanId,
        string eventType,
        bytes32 recordHash,
        uint256 timestamp
    );

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only platform admin allowed");
        _;
    }

    modifier onlyLender() {
        require(authorizedLenders[msg.sender], "Caller is not an authorized lender");
        _;
    }

    modifier loanExists(uint256 loanId) {
        require(loans[loanId].status != LoanStatus.None, "Loan does not exist");
        _;
    }

    constructor() {
        admin = msg.sender;
        authorizedLenders[msg.sender] = true;
        emit LenderAuthorized(msg.sender, true);
    }

    function setLenderAuthorization(address lender, bool authorized) external onlyAdmin {
        require(lender != address(0), "Invalid lender address");
        authorizedLenders[lender] = authorized;
        emit LenderAuthorized(lender, authorized);
    }

    /**
     * @notice Registers a new loan application and its AI risk assessment hash on-chain.
     */
    function createLoan(
        string calldata externalLoanRef,
        address borrower,
        uint256 principalAmount,
        uint256 tenureMonths,
        string calldata riskCategory,
        bytes32 riskDataHash
    ) external returns (uint256 loanId) {
        require(borrower != address(0), "Invalid borrower address");
        require(principalAmount > 0, "Principal amount must be positive");
        require(tenureMonths > 0 && tenureMonths <= 120, "Tenure must be 1 to 120 months");
        require(bytes(externalLoanRef).length > 0, "Loan reference required");

        loanId = nextLoanId++;
        loans[loanId] = LoanRecord({
            loanId: loanId,
            externalLoanRef: externalLoanRef,
            borrower: borrower,
            principalAmount: principalAmount,
            tenureMonths: tenureMonths,
            repaidAmount: 0,
            riskCategory: riskCategory,
            riskDataHash: riskDataHash,
            decisionReasonHash: bytes32(0),
            status: LoanStatus.Pending,
            decidedBy: address(0),
            createdAt: block.timestamp,
            updatedAt: block.timestamp
        });

        anchoredRecordHashes[riskDataHash] = true;
        loanAuditHashes[loanId].push(riskDataHash);

        emit LoanCreated(
            loanId,
            externalLoanRef,
            borrower,
            principalAmount,
            riskCategory,
            riskDataHash,
            block.timestamp
        );
        emit AuditHashAnchored(loanId, "LOAN_CREATED_AND_SCORED", riskDataHash, block.timestamp);
    }

    /**
     * @notice Authorized lender approves or rejects a Pending loan application.
     */
    function decideLoan(
        uint256 loanId,
        bool approved,
        string calldata reason
    ) external onlyLender loanExists(loanId) {
        LoanRecord storage loan = loans[loanId];
        require(loan.status == LoanStatus.Pending, "Loan already decided");
        require(bytes(reason).length > 0, "Decision reason is required");

        bytes32 reasonHash = keccak256(abi.encodePacked(loanId, approved, reason, msg.sender));
        loan.status = approved ? LoanStatus.Approved : LoanStatus.Rejected;
        loan.decisionReasonHash = reasonHash;
        loan.decidedBy = msg.sender;
        loan.updatedAt = block.timestamp;

        anchoredRecordHashes[reasonHash] = true;
        loanAuditHashes[loanId].push(reasonHash);

        emit LoanDecided(loanId, approved, msg.sender, reason, reasonHash, block.timestamp);
        emit AuditHashAnchored(
            loanId,
            approved ? "LOAN_APPROVED" : "LOAN_REJECTED",
            reasonHash,
            block.timestamp
        );
    }

    /**
     * @notice Simulates loan disbursement. Only succeeds when loan status is Approved.
     */
    function disburseLoan(uint256 loanId) external onlyLender loanExists(loanId) {
        LoanRecord storage loan = loans[loanId];
        require(loan.status == LoanStatus.Approved, "Loan must be Approved before disbursement");

        loan.status = LoanStatus.Disbursed;
        loan.updatedAt = block.timestamp;

        bytes32 disbHash = keccak256(abi.encodePacked(loanId, "DISBURSED", loan.principalAmount, block.timestamp));
        anchoredRecordHashes[disbHash] = true;
        loanAuditHashes[loanId].push(disbHash);

        emit LoanDisbursed(loanId, loan.borrower, loan.principalAmount, block.timestamp);
        emit AuditHashAnchored(loanId, "LOAN_DISBURSED", disbHash, block.timestamp);
    }

    /**
     * @notice Records a simulated loan repayment. Enforces valid state and amount bounds.
     */
    function recordRepayment(uint256 loanId, uint256 amount) external loanExists(loanId) {
        LoanRecord storage loan = loans[loanId];
        require(
            msg.sender == loan.borrower || authorizedLenders[msg.sender],
            "Only borrower or authorized lender can record repayment"
        );
        require(loan.status == LoanStatus.Disbursed, "Loan is not in Disbursed state");
        require(amount > 0, "Repayment amount must be positive");
        require(
            loan.repaidAmount + amount <= loan.principalAmount,
            "Repayment exceeds remaining principal balance"
        );

        loan.repaidAmount += amount;
        loan.updatedAt = block.timestamp;

        bool fullyRepaid = (loan.repaidAmount == loan.principalAmount);
        if (fullyRepaid) {
            loan.status = LoanStatus.Repaid;
        }

        uint256 remaining = loan.principalAmount - loan.repaidAmount;
        bytes32 repayHash = keccak256(
            abi.encodePacked(loanId, "REPAYMENT", amount, loan.repaidAmount, block.timestamp)
        );
        anchoredRecordHashes[repayHash] = true;
        loanAuditHashes[loanId].push(repayHash);

        emit RepaymentRecorded(
            loanId,
            msg.sender,
            amount,
            loan.repaidAmount,
            remaining,
            fullyRepaid,
            block.timestamp
        );
        emit AuditHashAnchored(loanId, "REPAYMENT_RECORDED", repayHash, block.timestamp);
    }

    /**
     * @notice Anchors an IPFS Content Identifier (CID) and document SHA-256 hash on-chain.
     */
    function anchorDocument(
        uint256 loanId,
        string calldata cid,
        bytes32 docSha256
    ) external loanExists(loanId) {
        require(bytes(cid).length > 0, "IPFS CID is required");
        require(docSha256 != bytes32(0), "Document SHA-256 hash is required");

        loanDocuments[loanId].push(
            DocumentAnchor({
                cid: cid,
                docSha256: docSha256,
                uploader: msg.sender,
                timestamp: block.timestamp
            })
        );

        bytes32 docAnchorHash = keccak256(abi.encodePacked(loanId, cid, docSha256));
        anchoredRecordHashes[docAnchorHash] = true;
        loanAuditHashes[loanId].push(docAnchorHash);

        emit DocumentAnchored(loanId, cid, docSha256, msg.sender, block.timestamp);
        emit AuditHashAnchored(loanId, "DOCUMENT_ANCHORED", docAnchorHash, block.timestamp);
    }

    /**
     * @notice Anchors an off-chain audit ledger record hash directly on-chain for tamper detection.
     */
    function anchorAuditHash(
        uint256 loanId,
        string calldata eventType,
        bytes32 recordHash
    ) external onlyLender loanExists(loanId) {
        require(recordHash != bytes32(0), "Record hash cannot be empty");
        anchoredRecordHashes[recordHash] = true;
        loanAuditHashes[loanId].push(recordHash);
        emit AuditHashAnchored(loanId, eventType, recordHash, block.timestamp);
    }

    function getLoanDocuments(uint256 loanId) external view loanExists(loanId) returns (DocumentAnchor[] memory) {
        return loanDocuments[loanId];
    }

    function getLoanAuditHashes(uint256 loanId) external view loanExists(loanId) returns (bytes32[] memory) {
        return loanAuditHashes[loanId];
    }

    function verifyRecordHash(bytes32 recordHash) external view returns (bool) {
        return anchoredRecordHashes[recordHash];
    }
}
