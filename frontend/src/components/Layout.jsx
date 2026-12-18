import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FilePlus2,
  BrainCircuit,
  Building2,
  CheckSquare,
  FileCode2,
  Coins,
  Link2,
  FolderUp,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  Wallet,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function Layout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mmAccount, setMmAccount] = useState(null);

  const connectMetaMask = async () => {
    if (!window.ethereum) {
      alert("MetaMask extension not detected in browser. The platform works seamlessly using built-in Hardhat test accounts!");
      return;
    }
    try {
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      if (accounts?.length) setMmAccount(accounts[0]);
    } catch (err) {
      alert(err.message || "MetaMask connection cancelled");
    }
  };

  const navItems = [
    ...(user?.role === "borrower"
      ? [
          { to: "/borrower", label: "Borrower Dashboard", icon: LayoutDashboard },
          { to: "/apply", label: "Apply for Loan", icon: FilePlus2 },
          { to: "/risk-results", label: "AI Risk Results", icon: BrainCircuit },
          { to: "/repayment", label: "Loan Repayment", icon: Coins },
        ]
      : []),
    ...(user?.role === "lender"
      ? [
          { to: "/lender", label: "Lender Dashboard", icon: Building2 },
          { to: "/lender/review", label: "Approve / Reject", icon: CheckSquare },
          { to: "/risk-results", label: "AI Risk Results", icon: BrainCircuit },
          { to: "/repayment", label: "Repayment Tracker", icon: Coins },
        ]
      : []),
    ...(user?.role === "auditor"
      ? [
          { to: "/auditor", label: "Auditor Verification", icon: ShieldAlert },
          { to: "/risk-results", label: "AI Risk Inspector", icon: BrainCircuit },
        ]
      : []),
    { to: "/smart-contracts", label: "Smart Contracts", icon: FileCode2 },
    { to: "/blockchain-history", label: "Blockchain Ledger", icon: Link2 },
    { to: "/ipfs-documents", label: "IPFS Documents", icon: FolderUp },
    ...(user?.role !== "auditor" ? [{ to: "/auditor", label: "Audit & Tamper Check", icon: ShieldAlert }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? "fixed inset-0 z-50 block bg-slate-900" : "hidden"
        } md:block md:w-64 md:shrink-0 bg-slate-900/95 border-r border-slate-800 flex flex-col justify-between`}
      >
        <div className="p-4">
          <div className="flex items-center justify-between mb-6">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-emerald-400 flex items-center justify-center shadow-md">
                <ShieldCheck className="w-5 h-5 text-slate-950" />
              </div>
              <div>
                <div className="font-bold text-sm tracking-tight text-white">FinChain Forge</div>
                <div className="text-[11px] text-slate-400">Smart Lending Trust</div>
              </div>
            </Link>
            <button onClick={() => setMobileOpen(false)} className="md:hidden text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          {user && (
            <div className="mb-5 p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-xs font-semibold text-white truncate">{user.full_name}</div>
              <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
              <span className="mt-2 inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-500/15 text-blue-300 border border-blue-500/30">
                Role: {user.role}
              </span>
            </div>
          )}

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition ${
                    active
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <button
            onClick={connectMetaMask}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition"
          >
            <Wallet className="w-3.5 h-3.5 text-amber-400" />
            <span className="truncate">
              {mmAccount ? `${mmAccount.slice(0, 6)}...${mmAccount.slice(-4)}` : "Connect MetaMask (Opt.)"}
            </span>
          </button>
          <button
            onClick={() => {
              logout();
              navigate("/auth");
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-medium text-rose-300 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
          <span className="font-bold text-sm">FinChain Forge 2K26</span>
          <button onClick={() => setMobileOpen(true)} className="text-slate-300">
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 text-[11px] text-amber-200 text-center">
          Hackathon Prototype Notice: Uses synthetic data, local test blockchain tokens, and simulated repayments only. Never enter real Aadhaar, PAN, or bank credentials.
        </div>

        <main className="flex-1 p-4 md:p-7 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
