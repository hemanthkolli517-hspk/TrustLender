import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, CheckSquare, Send, ShieldCheck } from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Layout } from "../components/Layout";
import { StatusBadge } from "../components/StatusBadge";
import { VerifiableCredentialCard } from "../components/VerifiableCredentialCard";

export function LenderDashboard() {
  const { user } = useAuth();
  const [loans, setLoans] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState("");

  const loadLoans = () => {
    api.get("/loans").then((res) => setLoans(res.data.loans || []));
  };

  useEffect(() => {
    loadLoans();
  }, []);

  const handleDisburse = async (loanId) => {
    setBusyId(loanId);
    setMsg("");
    try {
      const res = await api.post(`/loans/${loanId}/disburse`);
      setMsg(`Disbursed loan #${loanId} on smart contract. Tx: ${res.data.tx_hash || "Recorded"}`);
      loadLoans();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Disbursement failed");
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = loans.filter((l) => l.status === "Pending").length;
  const approvedCount = loans.filter((l) => l.status === "Approved").length;
  const disbursedSum = loans
    .filter((l) => ["Disbursed", "Repaid"].includes(l.status))
    .reduce((acc, l) => acc + l.disbursed_amount, 0);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Building2 className="w-6 h-6 text-blue-400" /> Lender & Admin Dashboard
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Review borrower applications, inspect AI credit risk, approve/reject, and execute simulated disbursements
            </p>
          </div>
          <Link
            to="/lender/review"
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-2"
          >
            <CheckSquare className="w-4 h-4" /> Open Decision Console
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="text-xs text-slate-400">Pending Decisions</div>
            <div className="text-2xl font-bold text-amber-400 mt-1">{pendingCount}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="text-xs text-slate-400">Approved (Ready to Disburse)</div>
            <div className="text-2xl font-bold text-sky-400 mt-1">{approvedCount}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="text-xs text-slate-400">Simulated Disbursed Volume</div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">₹{disbursedSum.toLocaleString()}</div>
          </div>
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-blue-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{msg}</span>
          </div>
        )}

        <VerifiableCredentialCard user={user} />

        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-800">
            <h2 className="text-sm font-semibold text-white">All Platform Loan Applications</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Borrower</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">AI Risk</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {loans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono text-sky-300">{loan.loan_ref}</td>
                    <td className="px-4 py-3">
                      <div className="text-white font-medium">{loan.borrower_name}</div>
                      <div className="text-[11px] text-slate-400">{loan.purpose}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">₹{loan.requested_amount.toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={loan.risk_category} />{" "}
                      <span className="text-slate-400 ml-1">{loan.trust_score}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={loan.status} />
                    </td>
                    <td className="px-4 py-3">
                      {loan.status === "Pending" ? (
                        <Link
                          to={`/lender/review?loanId=${loan.id}`}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                        >
                          Review
                        </Link>
                      ) : loan.status === "Approved" ? (
                        <button
                          onClick={() => handleDisburse(loan.id)}
                          disabled={busyId === loan.id}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <Send className="w-3 h-3" /> {busyId === loan.id ? "Disbursing..." : "Disburse"}
                        </button>
                      ) : (
                        <Link
                          to={`/risk-results?loanId=${loan.id}`}
                          className="text-sky-400 hover:underline"
                        >
                          Inspect
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
}
