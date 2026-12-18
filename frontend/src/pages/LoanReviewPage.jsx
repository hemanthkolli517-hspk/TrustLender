import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle, Send, AlertCircle } from "lucide-react";
import api from "../api/client";
import { Layout } from "../components/Layout";
import { StatusBadge } from "../components/StatusBadge";

export function LoanReviewPage() {
  const [searchParams] = useSearchParams();
  const [loans, setLoans] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get("loanId") || "");
  const [reason, setReason] = useState("Income, repayment history, and EMI ratio meet platform underwriting criteria.");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadLoans = () => {
    api.get("/loans").then((res) => {
      const list = res.data.loans || [];
      setLoans(list);
      if (!selectedId && list.length > 0) {
        const pending = list.find((l) => l.status === "Pending") || list[0];
        setSelectedId(String(pending.id));
      }
    });
  };

  useEffect(() => {
    loadLoans();
  }, []);

  const loan = loans.find((l) => String(l.id) === String(selectedId)) || loans[0];

  const handleDecision = async (approved) => {
    if (!loan) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.post(`/loans/${loan.id}/decide`, { approved, reason });
      setFeedback({
        ok: true,
        text: `Loan ${loan.loan_ref} ${approved ? "Approved" : "Rejected"} and recorded on blockchain (Tx: ${
          res.data.tx_hash || "off-chain fallback"
        }).`,
      });
      loadLoans();
    } catch (err) {
      setFeedback({ ok: false, text: err.response?.data?.detail || "Decision failed" });
    } finally {
      setBusy(false);
    }
  };

  const handleDisburse = async () => {
    if (!loan) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.post(`/loans/${loan.id}/disburse`);
      setFeedback({
        ok: true,
        text: `Simulated disbursement executed on smart contract! Tx: ${res.data.tx_hash || "Recorded"}`,
      });
      loadLoans();
    } catch (err) {
      setFeedback({ ok: false, text: err.response?.data?.detail || "Disbursement failed" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Loan Approval & Rejection Console</h1>
            <p className="text-xs text-slate-400 mt-1">
              Lender decision is signed, logged in the hash-chained ledger, and stored on the Solidity contract
            </p>
          </div>
          {loans.length > 0 && (
            <select
              value={loan?.id || ""}
              onChange={(e) => setSelectedId(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
            >
              {loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.loan_ref} — {l.borrower_name} ({l.status})
                </option>
              ))}
            </select>
          )}
        </div>

        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
              feedback.ok
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-200"
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {!loan ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
            No loan applications found yet.
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <div className="text-xs text-slate-400">Application Reference</div>
                <div className="text-lg font-bold text-white font-mono">{loan.loan_ref}</div>
                <div className="text-xs text-slate-300 mt-0.5">
                  Borrower: {loan.borrower_name} ({loan.borrower_did})
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={loan.risk_category} />
                <StatusBadge status={loan.status} />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Requested Amount</span>
                <strong className="text-white text-sm">₹{loan.requested_amount.toLocaleString()}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Monthly Income</span>
                <strong className="text-white text-sm">₹{loan.monthly_income.toLocaleString()}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">Repayment Score</span>
                <strong className="text-white text-sm">{loan.repayment_history_score}/100</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block">AI Trust Score</span>
                <strong className="text-sky-300 text-sm">{loan.trust_score}/100</strong>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-300">
              <strong className="text-white block mb-1">AI Risk Summary:</strong>
              {loan.ml_explanation?.summary}
            </div>

            {loan.status === "Pending" ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Lender Decision Reason (Recorded On-Chain)
                  </label>
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    disabled={busy || reason.trim().length < 4}
                    onClick={() => handleDecision(true)}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve Loan
                  </button>
                  <button
                    disabled={busy || reason.trim().length < 4}
                    onClick={() => handleDecision(false)}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-2 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" /> Reject Loan
                  </button>
                </div>
              </div>
            ) : loan.status === "Approved" ? (
              <div className="flex items-center justify-between p-4 rounded-xl bg-sky-500/10 border border-sky-500/30">
                <div className="text-xs text-sky-200">
                  Loan is <strong>Approved</strong>. Reason: {loan.decision_reason}
                </div>
                <button
                  disabled={busy}
                  onClick={handleDisburse}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Execute Smart Contract Disbursement
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
                Decision Recorded: <strong>{loan.status}</strong> — {loan.decision_reason}
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
