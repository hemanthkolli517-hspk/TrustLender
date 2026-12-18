import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FilePlus2, Coins, BrainCircuit, FolderUp, ArrowRight } from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Layout } from "../components/Layout";
import { StatusBadge } from "../components/StatusBadge";
import { VerifiableCredentialCard } from "../components/VerifiableCredentialCard";

export function BorrowerDashboard() {
  const { user } = useAuth();
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/loans")
      .then((res) => setLoans(res.data.loans || []))
      .finally(() => setLoading(false));
  }, []);

  const totalRequested = loans.reduce((acc, l) => acc + l.requested_amount, 0);
  const totalRepaid = loans.reduce((acc, l) => acc + l.repaid_amount, 0);
  const activeLoans = loans.filter((l) => ["Pending", "Approved", "Disbursed"].includes(l.status)).length;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Borrower Dashboard</h1>
            <p className="text-xs text-slate-400 mt-1">
              Manage your synthetic loan requests, AI risk evaluations, and simulated repayments
            </p>
          </div>
          <Link
            to="/apply"
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-2 transition"
          >
            <FilePlus2 className="w-4 h-4" /> Submit New Loan Request
          </Link>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="text-xs text-slate-400">Total Applications</div>
            <div className="text-2xl font-bold text-white mt-1">{loans.length}</div>
            <div className="text-[11px] text-sky-400 mt-1">{activeLoans} active in lifecycle</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="text-xs text-slate-400">Requested Principal (Test INR)</div>
            <div className="text-2xl font-bold text-white mt-1">₹{totalRequested.toLocaleString()}</div>
            <div className="text-[11px] text-slate-400 mt-1">Simulated test units only</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="text-xs text-slate-400">Total Repaid (Test INR)</div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">₹{totalRepaid.toLocaleString()}</div>
            <div className="text-[11px] text-slate-400 mt-1">Verified on smart contract</div>
          </div>
        </div>

        <VerifiableCredentialCard user={user} />

        {/* Loans Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-800 flex items-center justify-between">
            <h2 className="font-semibold text-sm text-white">Your Loan Applications & Timeline Status</h2>
            <Link to="/risk-results" className="text-xs text-blue-400 hover:underline flex items-center gap-1">
              View AI Explanations <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading your loans...</div>
          ) : loans.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No loan applications yet. Click <strong>Submit New Loan Request</strong> to start the end-to-end demo!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Ref</th>
                    <th className="px-4 py-3">Purpose</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">AI Risk</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Repaid / Bal</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {loans.map((loan) => (
                    <tr key={loan.id} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono font-semibold text-sky-300">{loan.loan_ref}</td>
                      <td className="px-4 py-3 text-slate-200">{loan.purpose}</td>
                      <td className="px-4 py-3 font-semibold">₹{loan.requested_amount.toLocaleString()}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={loan.risk_category} />
                          <span className="text-slate-400">{loan.trust_score}/100</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={loan.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        ₹{loan.repaid_amount.toLocaleString()} / ₹{loan.remaining_balance.toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/risk-results?loanId=${loan.id}`}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300"
                            title="AI Risk Breakdown"
                          >
                            <BrainCircuit className="w-3.5 h-3.5" />
                          </Link>
                          <Link
                            to={`/ipfs-documents?loanId=${loan.id}`}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-violet-300"
                            title="IPFS Agreement"
                          >
                            <FolderUp className="w-3.5 h-3.5" />
                          </Link>
                          {loan.status === "Disbursed" && (
                            <Link
                              to={`/repayment?loanId=${loan.id}`}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                              title="Make Repayment"
                            >
                              <Coins className="w-3.5 h-3.5" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
