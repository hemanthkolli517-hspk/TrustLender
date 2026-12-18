const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("LoanTrustLedger Smart Contract", function () {
  async function deployFixture() {
    const [admin, lender2, borrower, stranger] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("LoanTrustLedger");
    const contract = await Factory.deploy();
    await contract.waitForDeployment();
    return { contract, admin, lender2, borrower, stranger };
  }

  it("executes full valid lending lifecycle: create -> approve -> disburse -> repay -> fully repaid", async function () {
    const { contract, admin, borrower } = await deployFixture();
    const riskHash = ethers.keccak256(ethers.toUtf8Bytes("risk-low-85"));
    const docHash = ethers.keccak256(ethers.toUtf8Bytes("sample-loan-agreement"));

    // 1. Create loan
    await expect(
      contract.createLoan("LN-1001", borrower.address, 50000, 12, "Low", riskHash)
    ).to.emit(contract, "LoanCreated");

    let loan = await contract.loans(1);
    expect(loan.status).to.equal(1); // Pending
    expect(loan.principalAmount).to.equal(50000);

    // 2. Anchor IPFS document
    await expect(
      contract.connect(borrower).anchorDocument(1, "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi", docHash)
    ).to.emit(contract, "DocumentAnchored");

    // 3. Approve loan
    await expect(
      contract.connect(admin).decideLoan(1, true, "Strong income and repayment history")
    ).to.emit(contract, "LoanDecided");

    loan = await contract.loans(1);
    expect(loan.status).to.equal(2); // Approved

    // 4. Disburse loan
    await expect(contract.connect(admin).disburseLoan(1)).to.emit(contract, "LoanDisbursed");
    loan = await contract.loans(1);
    expect(loan.status).to.equal(4); // Disbursed

    // 5. Partial repayment
    await expect(contract.connect(borrower).recordRepayment(1, 20000)).to.emit(
      contract,
      "RepaymentRecorded"
    );
    loan = await contract.loans(1);
    expect(loan.repaidAmount).to.equal(20000);
    expect(loan.status).to.equal(4); // Still Disbursed

    // 6. Final repayment
    await expect(contract.connect(borrower).recordRepayment(1, 30000)).to.emit(
      contract,
      "RepaymentRecorded"
    );
    loan = await contract.loans(1);
    expect(loan.repaidAmount).to.equal(50000);
    expect(loan.status).to.equal(5); // Repaid

    // 7. Verify anchored hash
    expect(await contract.verifyRecordHash(riskHash)).to.equal(true);
    const docs = await contract.getLoanDocuments(1);
    expect(docs.length).to.equal(1);
  });

  it("reverts invalid lifecycle conditions cleanly", async function () {
    const { contract, admin, borrower, stranger } = await deployFixture();
    const riskHash = ethers.keccak256(ethers.toUtf8Bytes("risk-med-60"));

    // Invalid loan creation: 0 principal
    await expect(
      contract.createLoan("LN-BAD", borrower.address, 0, 12, "High", riskHash)
    ).to.be.revertedWith("Principal amount must be positive");

    await contract.createLoan("LN-1002", borrower.address, 10000, 6, "Medium", riskHash);

    // Invalid condition 1: Disburse before approval
    await expect(contract.connect(admin).disburseLoan(1)).to.be.revertedWith(
      "Loan must be Approved before disbursement"
    );

    // Invalid condition 2: Unauthorized lender tries to decide loan
    await expect(
      contract.connect(stranger).decideLoan(1, true, "Unauthorized")
    ).to.be.revertedWith("Caller is not an authorized lender");

    // Invalid condition 3: Repayment before disbursement
    await expect(contract.connect(borrower).recordRepayment(1, 1000)).to.be.revertedWith(
      "Loan is not in Disbursed state"
    );

    // Approve & disburse
    await contract.connect(admin).decideLoan(1, true, "Approved for test");
    await contract.connect(admin).disburseLoan(1);

    // Invalid condition 4: Zero repayment
    await expect(contract.connect(borrower).recordRepayment(1, 0)).to.be.revertedWith(
      "Repayment amount must be positive"
    );

    // Invalid condition 5: Over-repayment exceeding principal
    await expect(contract.connect(borrower).recordRepayment(1, 15000)).to.be.revertedWith(
      "Repayment exceeds remaining principal balance"
    );

    // Invalid condition 6: Double disbursement
    await expect(contract.connect(admin).disburseLoan(1)).to.be.revertedWith(
      "Loan must be Approved before disbursement"
    );
  });

  it("blocks disbursement after rejection", async function () {
    const { contract, admin, borrower } = await deployFixture();
    const riskHash = ethers.keccak256(ethers.toUtf8Bytes("risk-high-25"));

    await contract.createLoan("LN-1003", borrower.address, 25000, 12, "High", riskHash);
    await contract.connect(admin).decideLoan(1, false, "High debt-to-income ratio");

    await expect(contract.connect(admin).disburseLoan(1)).to.be.revertedWith(
      "Loan must be Approved before disbursement"
    );
  });
});
