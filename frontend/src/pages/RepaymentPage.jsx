import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Coins, CheckCircle2, AlertCircle } from "lucide-react";
import api from "../api/client";
import { Layout } from "../components/Layout";
import { StatusBadge } from "../components/StatusBadge";

export function RepaymentPage() {
  const [searchParams] = useSearchParams();
  const [loans, setLoans] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get("loanId") || "");
  const [amount, setAmount] = useState(10000);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadLoans = () => {
    api.get("/loans").then((res) => {
      const list = res.data.loans || [];
      setLoans(list);
      if (!selectedId && list.length > 0) {
        const active = list.find((l) => l.status === "Disbursed") || list[0];
        setSelectedId(String(active.id));
      }
    });
  };

  useEffect(() => {
    loadLoans();
  }, []);

  const loan = loans.find((l) => String(l.id) === String(selectedId)) || loans[0];

  const handleRepay = async (e) => {
    e.preventDefault();
    if (!loan) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.post(`/loans/${loan.id}/repay`, { amount: Number(amount) });
      setFeedback({
        ok: true,
        text: `Simulated repayment of ₹${Number(amount).toLocaleString()} confirmed! Tx: ${
          res.data.tx_hash || "Recorded"
        }`,
      });
      loadLoans();
    } catch (err) {
      setFeedback({ ok: false, text: err.response?.data?.detail || "Repayment failed" });
    } finally {
      setBusy(false);
    }
  };

  const progressPct = loan
    ? Math.min(100, Math.round((loan.repaid_amount / Math.max(loan.requested_amount, 1)) * 100))
    : 0;

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Coins className="w-6 h-6 text-emerald-400" /> Simulated Loan Repayment
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Test repayments update both SQLite and the Solidity contract's repaid balance in real time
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
                  {l.loan_ref} — {l.status} (Bal: ₹{l.remaining_balance.toLocaleString()})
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
            {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {!loan ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
            No loans found yet.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400">Selected Loan</span>
                  <div className="text-lg font-bold text-white font-mono">{loan.loan_ref}</div>
                </div>
                <StatusBadge status={loan.status} />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-400">Repayment Progress ({progressPct}%)</span>
                  <span className="text-white font-semibold">
                    ₹{loan.repaid_amount.toLocaleString()} / ₹{loan.requested_amount.toLocaleString()}
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <form onSubmit={handleRepay} className="flex flex-wrap items-end gap-3 pt-2">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs text-slate-300 mb-1">
                    Repayment Amount (Remaining: ₹{loan.remaining_balance.toLocaleString()})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={loan.remaining_balance > 0 ? loan.remaining_balance : undefined}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setAmount(loan.remaining_balance)}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                >
                  Fill Remaining
                </button>
                <button
                  type="submit"
                  disabled={busy || loan.status !== "Disbursed"}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Recording..." : "Submit Simulated Repayment"}
                </button>
              </form>
              {loan.status !== "Disbursed" && (
                <p className="text-[11px] text-amber-300">
                  Smart contract allows repayments only when loan status is <strong>Disbursed</strong>.
                </p>
              )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-white mb-3">Repayment History</h2>
              {loan.repayments?.length ? (
                <div className="space-y-2 text-xs">
                  {loan.repayments.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap justify-between gap-2"
                    >
                      <span className="font-semibold text-emerald-400">₹{r.amount.toLocaleString()}</span>
                      <code className="text-slate-400 text-[11px]">{r.tx_hash || "Off-chain test"}</code>
                      <span className="text-slate-400">{new Date(r.created_at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-400">No repayments recorded yet for this loan.</div>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
