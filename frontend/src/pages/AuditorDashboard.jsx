import React, { useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck, AlertTriangle, RotateCcw, Bug } from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Layout } from "../components/Layout";

export function AuditorDashboard() {
  const { user } = useAuth();
  const [ledger, setLedger] = useState(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  const verifyAll = async () => {
    setBusy(true);
    try {
      const res = await api.get("/audit/ledger");
      setLedger(res.data);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    verifyAll();
  }, []);

  const handleSimulateTamper = async (entryId) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await api.post("/audit/simulate-tamper", {
        entry_id: entryId,
        tampered_note: "UNAUTHORIZED_OFFCHAIN_EDIT_TEST",
      });
      setLedger(res.data.verification);
      setBanner({ type: "warn", text: res.data.message });
    } catch (err) {
      setBanner({ type: "err", text: err.response?.data?.detail || "Only Auditor or Lender can run tamper simulation" });
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (entryId) => {
    setBusy(true);
    try {
      const res = await api.post(`/audit/restore-tamper/${entryId}`);
      setLedger(res.data.verification);
      setBanner({ type: "ok", text: res.data.message });
    } catch (err) {
      setBanner({ type: "err", text: err.response?.data?.detail || "Restore failed" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-6 h-6 text-emerald-400" /> Auditor Verification & Tamper-Detection Dashboard
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Recomputes SHA-256 hash links across all ledger records and cross-checks Solidity on-chain anchors
            </p>
          </div>
          <button
            onClick={verifyAll}
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
          >
            {busy ? "Verifying..." : "Re-Verify Full Ledger"}
          </button>
        </div>

        {banner && (
          <div
            className={`p-3.5 rounded-xl border text-xs ${
              banner.type === "ok"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                : "bg-amber-500/10 border-amber-500/30 text-amber-200"
            }`}
          >
            {banner.text}
          </div>
        )}

        {ledger && (
          <div
            className={`p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${
              ledger.chain_intact
                ? "bg-emerald-500/10 border-emerald-500/30"
                : "bg-rose-500/15 border-rose-500/50"
            }`}
          >
            <div className="flex items-center gap-3">
              {ledger.chain_intact ? (
                <ShieldCheck className="w-8 h-8 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-8 h-8 text-rose-400" />
              )}
              <div>
                <div className="text-base font-bold text-white">
                  {ledger.chain_intact
                    ? "AUDIT PASSED: Zero Tampering Detected"
                    : `TAMPERING DETECTED: ${ledger.tampered_count} Compromised Record(s)`}
                </div>
                <div className="text-xs text-slate-300">
                  Checked {ledger.total_entries_checked} hash-linked audit blocks & on-chain Solidity record hashes.
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Audit Ledger Entries & Tamper Simulation Controls</h2>
            <span className="text-[11px] text-slate-400">
              {["auditor", "lender"].includes(user?.role)
                ? "Click 'Simulate Tamper' on any row to prove hash-mismatch detection"
                : "Sign in as Auditor/Lender to trigger tamper simulation"}
            </span>
          </div>

          <div className="divide-y divide-slate-800">
            {(ledger?.entries || []).map((entry) => (
              <div
                key={entry.id}
                className={`p-4 text-xs space-y-2 ${entry.valid ? "" : "bg-rose-950/30"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold ${
                        entry.valid
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {entry.valid ? "VERIFIED" : "TAMPERED"}
                    </span>
                    <span className="font-mono font-semibold text-white">
                      Entry #{entry.id} — {entry.event_type}
                    </span>
                  </div>

                  {["auditor", "lender"].includes(user?.role) && (
                    <div className="flex items-center gap-2">
                      {entry.valid ? (
                        <button
                          onClick={() => handleSimulateTamper(entry.id)}
                          disabled={busy}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 flex items-center gap-1"
                        >
                          <Bug className="w-3.5 h-3.5" /> Simulate Tamper
                        </button>
                      ) : (
                        <button
                          onClick={() => handleRestore(entry.id)}
                          disabled={busy}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restore Integrity
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {!entry.valid && entry.issues?.length > 0 && (
                  <ul className="list-disc pl-5 text-rose-300 text-[11px]">
                    {entry.issues.map((iss, idx) => (
                      <li key={idx}>{iss}</li>
                    ))}
                  </ul>
                )}

                <div className="text-[11px] font-mono text-slate-400 break-all">
                  Record Hash: <span className="text-sky-300">{entry.record_hash}</span>
                  {entry.on_chain_verified && (
                    <span className="ml-2 text-emerald-400">
                      (On-Chain Match: {String(entry.on_chain_match)})
                    </span>
                  )}
                </div>
                <pre className="p-2 rounded-lg bg-slate-950 text-[11px] text-slate-300 overflow-x-auto">
                  {entry.payload_json}
                </pre>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
