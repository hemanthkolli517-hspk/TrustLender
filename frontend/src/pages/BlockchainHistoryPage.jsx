import React, { useEffect, useState } from "react";
import { Link2, CheckCircle2, AlertTriangle } from "lucide-react";
import api from "../api/client";
import { Layout } from "../components/Layout";

export function BlockchainHistoryPage() {
  const [ledger, setLedger] = useState(null);
  const [loans, setLoans] = useState([]);
  const [loanFilter, setLoanFilter] = useState("");

  const loadData = (loanId = "") => {
    const q = loanId ? `?loan_id=${loanId}` : "";
    api.get(`/audit/ledger${q}`).then((res) => setLedger(res.data));
  };

  useEffect(() => {
    loadData();
    api.get("/loans").then((res) => setLoans(res.data.loans || [])).catch(() => {});
  }, []);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Link2 className="w-6 h-6 text-indigo-400" /> Blockchain & Hash-Linked Event Timeline
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Every loan event is SHA-256 hash-chained (`prev_hash` → `record_hash`) and anchored on Hardhat
            </p>
          </div>

          <select
            value={loanFilter}
            onChange={(e) => {
              setLoanFilter(e.target.value);
              loadData(e.target.value);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
          >
            <option value="">All Platform Events</option>
            {loans.map((l) => (
              <option key={l.id} value={l.id}>
                {l.loan_ref} — {l.purpose}
              </option>
            ))}
          </select>
        </div>

        {ledger && (
          <div
            className={`p-4 rounded-2xl border flex items-center justify-between text-xs ${
              ledger.chain_intact
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-200"
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {ledger.chain_intact ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              )}
              <span>
                {ledger.chain_intact
                  ? `Integrity Verified: All ${ledger.total_entries_checked} ledger blocks intact`
                  : `TAMPER ALERT: ${ledger.tampered_count} broken or altered entries detected!`}
              </span>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {(ledger?.entries || []).map((entry) => (
            <div
              key={entry.id}
              className={`bg-slate-900 border rounded-2xl p-4 text-xs space-y-2 ${
                entry.valid ? "border-slate-800" : "border-rose-500/60 bg-rose-950/20"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-mono font-semibold">
                    #{entry.id} • {entry.event_type}
                  </span>
                  <span className="text-slate-400">Role: {entry.actor_role}</span>
                </div>
                <span className="text-slate-400">{new Date(entry.created_at).toLocaleString()}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 truncate">
                  <span className="text-slate-500">Prev Hash: </span>
                  <span className="text-slate-300">{entry.prev_hash}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 truncate">
                  <span className="text-slate-500">Record Hash: </span>
                  <span className="text-sky-300">{entry.record_hash}</span>
                </div>
              </div>

              {entry.tx_hash && (
                <div className="text-[11px] font-mono text-emerald-300">
                  On-Chain Tx: {entry.tx_hash} (Block #{entry.block_number})
                </div>
              )}

              <pre className="p-2.5 rounded-lg bg-slate-950 text-[11px] text-slate-300 overflow-x-auto">
                {entry.payload_json}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
