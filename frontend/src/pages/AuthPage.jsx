import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ShieldCheck, UserPlus, LogIn, Sparkles, AlertCircle } from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(searchParams.get("tab") === "register" ? "register" : "login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("borrower");
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get("/auth/demo-accounts")
      .then((res) => setDemoAccounts(res.data.accounts || []))
      .catch(() => {});
  }, []);

  const redirectByRole = (userRole) => {
    if (userRole === "lender") navigate("/lender");
    else if (userRole === "auditor") navigate("/auditor");
    else navigate("/borrower");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      let loggedUser;
      if (tab === "login") {
        loggedUser = await login(email, password);
      } else {
        loggedUser = await register({ full_name: fullName, email, password, role });
      }
      redirectByRole(loggedUser.role);
    } catch (err) {
      setError(err.response?.data?.detail || "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  const quickLogin = async (acct) => {
    setError("");
    setBusy(true);
    try {
      const loggedUser = await login(acct.email, acct.password);
      redirectByRole(loggedUser.role);
    } catch (err) {
      setError(err.response?.data?.detail || "Demo login failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Auth Form */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center gap-2.5 mb-6">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-white">FinChain Identity Portal</h1>
              <p className="text-xs text-slate-400">Demo RBAC & Signed Verifiable Credentials</p>
            </div>
          </div>

          <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800 mb-5">
            <button
              type="button"
              onClick={() => setTab("login")}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                tab === "login" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In
            </button>
            <button
              type="button"
              onClick={() => setTab("register")}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                tab === "register" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Register Demo ID
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Synthetic Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rohan Synthetic Borrower"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Demo Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@finchain.demo"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Demo Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {tab === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Platform Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="borrower">Borrower (Apply & Repay Loans)</option>
                  <option value="lender">Lender / Admin (Review, Approve, Disburse)</option>
                  <option value="auditor">Auditor / Verifier (Inspect & Detect Tampering)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-semibold text-sm text-white transition disabled:opacity-50"
            >
              {busy ? "Processing..." : tab === "login" ? "Sign In" : "Create Demo Identity & Issue VC"}
            </button>
          </form>

          <p className="mt-4 text-[11px] text-slate-400">
            Privacy rule: Do not enter real Aadhaar, PAN, bank account numbers, or personal passwords.
          </p>
        </div>

        {/* Seeded Demo Accounts */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold mb-2">
              <Sparkles className="w-4 h-4" />
              <span>HACKATHON QUICK-DEMO CREDENTIALS</span>
            </div>
            <h2 className="text-base font-bold text-white mb-2">One-Click Role Switching</h2>
            <p className="text-xs text-slate-400 mb-5">
              Each seeded account carries an ECDSA-signed Verifiable Credential and a bound Hardhat test wallet.
            </p>

            <div className="space-y-3">
              {demoAccounts.map((acct) => (
                <div
                  key={acct.email}
                  className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-white uppercase tracking-wide">{acct.role}</div>
                    <div className="text-xs text-slate-300">{acct.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {acct.email} • <code>{acct.password}</code>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => quickLogin(acct)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-blue-600 text-xs font-semibold text-white transition shrink-0"
                  >
                    Login
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[11px] text-blue-200">
            Registering a new user automatically generates a <code>did:finchain</code> identifier and signs a W3C-style JSON Verifiable Credential.
          </div>
        </div>
      </div>
    </div>
  );
}
