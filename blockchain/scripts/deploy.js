const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer, lender1, borrower1, auditor1] = await hre.ethers.getSigners();
  console.log("Deploying LoanTrustLedger with admin/deployer:", deployer.address);

  const LoanTrustLedger = await hre.ethers.getContractFactory("LoanTrustLedger");
  const contract = await LoanTrustLedger.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("LoanTrustLedger deployed to:", address);

  // Authorize second Hardhat account as an additional lender for demo flexibility
  const tx = await contract.setLenderAuthorization(lender1.address, true);
  await tx.wait();

  const artifact = await hre.artifacts.readArtifact("LoanTrustLedger");
  const sharedDir = path.resolve(__dirname, "..", "..", "shared");
  fs.mkdirSync(sharedDir, { recursive: true });

  const deploymentInfo = {
    contractName: "LoanTrustLedger",
    address,
    chainId: 31337,
    rpcUrl: "http://127.0.0.1:8545",
    adminAddress: deployer.address,
    demoAccounts: {
      adminAndLender: deployer.address,
      secondaryLender: lender1.address,
      demoBorrower: borrower1.address,
      demoAuditor: auditor1.address,
    },
    abi: artifact.abi,
    deployedAt: new Date().toISOString(),
  };

  const outPath = path.join(sharedDir, "LoanTrustLedger.json");
  fs.writeFileSync(outPath, JSON.stringify(deploymentInfo, null, 2));
  console.log("Saved contract ABI and address to:", outPath);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
