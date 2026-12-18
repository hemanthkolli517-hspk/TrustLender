import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  BrainCircuit,
  Link2,
  FileCode2,
  FolderUp,
  ArrowRight,
  Lock,
  CheckCircle2,
} from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

export function LandingPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api
      .get("/health")
      .then((res) => setHealth(res.data))
      .catch(() => setHealth(null));
  }, []);

  const pillars = [
    {
      icon: Lock,
      title: "1. Digital Identity & Signed VC",
      desc: "Role-based access (Borrower, Lender, Auditor) with ECDSA-signed Verifiable Credentials using synthetic profiles only.",
      color: "text-emerald-400 bg-emerald-500/15",
    },
    {
      icon: BrainCircuit,
      title: "2. Explainable AI Risk Engine",
      desc: "Trained scikit-learn RandomForest model on synthetic credit data showing Low/Medium/High risk and influential factor drivers.",
      color: "text-sky-400 bg-sky-500/15",
    },
    {
      icon: Link2,
      title: "3. Tamper-Evident Audit Ledger",
      desc: "Every submission, risk score, decision, and repayment is SHA-256 hash-chained and anchored to the local Ethereum ledger.",
      color: "text-indigo-400 bg-indigo-500/15",
    },
    {
      icon: FileCode2,
      title: "4. Solidity Smart Contracts",
      desc: "Hardhat EVM enforces loan state transitions, simulated disbursements, repayment bounds, and reverts invalid transactions.",
      color: "text-amber-400 bg-amber-500/15",
    },
    {
      icon: FolderUp,
      title: "5. Decentralized IPFS Storage",
      desc: "Loan agreements are stored in UnixFS IPFS blocks, returning verifiable CIDs anchored on-chain for byte-exact retrieval.",
      color: "text-violet-400 bg-violet-500/15",
    },
  ];

  const roleHome =
    user?.role === "lender" ? "/lender" : user?.role === "auditor" ? "/auditor" : "/borrower";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <div className="font-bold text-base tracking-tight text-white">FinChain Forge 2K26</div>
              <div className="text-xs text-slate-400">AI-Powered Blockchain Smart Lending Platform</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to={roleHome}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition flex items-center gap-2"
              >
                Open {user.role} Workspace <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <Link
                to="/auth"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition flex items-center gap-2"
              >
                Launch Demo / Login <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </header>

      <section className="max-w-7xl mx-auto px-6 pt-14 pb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs font-medium mb-6">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>National Hackathon Prototype • 5 Mandatory Technologies Integrated</span>
        </div>

        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white max-w-4xl leading-tight">
          Transparent, Identity-Verified &{" "}
          <span className="bg-gradient-to-r from-sky-400 to-emerald-400 bg-clip-text text-transparent">
            Tamper-Evident
          </span>{" "}
          Smart Lending
        </h1>

        <p className="mt-5 text-slate-300 text-base md:text-lg max-w-3xl leading-relaxed">
          Connecting borrowers, lenders, and independent auditors through explainable machine learning
          credit scoring, Solidity smart contracts, hash-linked blockchain ledgers, and IPFS document
          storage—using strictly synthetic demonstration data.
        </p>

        <div className="mt-8 flex flex-wrap gap-4">
          <Link
            to={user ? roleHome : "/auth"}
            className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 font-semibold text-sm text-white shadow-lg shadow-blue-600/25 transition flex items-center gap-2"
          >
            {user ? "Go to Dashboard" : "Get Started with Demo Accounts"}
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/auth?tab=register"
            className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 font-semibold text-sm text-slate-200 transition"
          >
            Register New Demo Identity
          </Link>
        </div>

        {/* Live Node Status Strip */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div className="text-xs text-slate-400">FastAPI + ML Backend</div>
            <div className="mt-1 flex items-center gap-2 font-semibold text-sm">
              <span className={`w-2.5 h-2.5 rounded-full ${health ? "bg-emerald-400" : "bg-rose-400"}`} />
              {health ? "Online (Trained scikit-learn Model Ready)" : "Checking / Offline"}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div className="text-xs text-slate-400">Local Hardhat Blockchain</div>
            <div className="mt-1 flex items-center gap-2 font-semibold text-sm">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  health?.blockchain?.contract_deployed ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {health?.blockchain?.contract_deployed
                ? `Connected (Chain ${health.blockchain.chain_id} • Block #${health.blockchain.block_number})`
                : "Start Hardhat Node on :8545"}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
            <div className="text-xs text-slate-400">IPFS Decentralized Storage</div>
            <div className="mt-1 flex items-center gap-2 font-semibold text-sm">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  health?.ipfs?.connected ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {health?.ipfs?.connected ? `Online (${health.ipfs.engine})` : "Start IPFS Service on :5005"}
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 pb-16">
        <h2 className="text-xl font-bold text-white mb-6">Five Mandatory Technology Components</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${p.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-white text-base mb-2">{p.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{p.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
