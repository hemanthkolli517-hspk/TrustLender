import React, { useEffect, useState } from "react";
import { FileCode2, Play, ShieldAlert, CheckCircle2, XOctagon } from "lucide-react";
import api from "../api/client";
import { Layout } from "../components/Layout";
import { StatusBadge } from "../components/StatusBadge";

export function SmartContractPage() {
  const [status, setStatus] = useState(null);
  const [loans, setLoans] = useState([]);
  const [selectedLoanId, setSelectedLoanId] = useState("");
  const [onChainState, setOnChainState] = useState(null);
  const [repayAmt, setRepayAmt] = useState(5000);
  const [testResults, setTestResults] = useState([]);
  const [busy, setBusy] = useState(false);

  const refresh = async (loanIdToLoad) => {
    const [st, ls] = await Promise.all([api.get("/contract/status"), api.get("/loans")]);
    setStatus(st.data);
    const list = ls.data.loans || [];
    setLoans(list);
    const targetId = loanIdToLoad || selectedLoanId || (list[0]?.id ? String(list[0].id) : "");
    if (targetId) {
      setSelectedLoanId(targetId);
      const oc = await api.get(`/contract/loans/${targetId}`);
      setOnChainState(oc.data.on_chain_loan);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleSelectLoan = async (id) => {
    setSelectedLoanId(id);
    const oc = await api.get(`/contract/loans/${id}`);
    setOnChainState(oc.data.on_chain_loan);
  };

  const runAction = async (action) => {
    if (!selectedLoanId) return;
    setBusy(true);
    try {
      const res = await api.post("/contract/test-condition", {
        loan_id: Number(selectedLoanId),
        action,
        amount: Number(repayAmt),
      });
      setTestResults((prev) => [
        { timestamp: new Date().toLocaleTimeString(), ...res.data.test_result },
        ...prev,
      ]);
      setOnChainState(res.data.on_chain_state);
      await refresh(selectedLoanId);
    } catch (err) {
      setTestResults((prev) => [
        {
          timestamp: new Date().toLocaleTimeString(),
          action,
          success: false,
          reverted: true,
          revert_reason: err.response?.data?.detail || "Contract call failed",
        },
        ...prev,
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <FileCode2 className="w-6 h-6 text-amber-400" /> Solidity Smart Contract Transaction Console
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Execute live valid and invalid EVM transactions against <code>LoanTrustLedger.sol</code> on local Hardhat
          </p>
        </div>

        {/* Contract Info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <span className="text-slate-400 block">Network & Chain ID</span>
            <strong className="text-white text-sm">
              {status?.connected ? `Hardhat Localhost (Chain ${status.chain_id})` : "Disconnected"}
            </strong>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <span className="text-slate-400 block">Deployed Contract Address</span>
            <code className="text-amber-300 break-all">{status?.contract_address || "Not deployed"}</code>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <span className="text-slate-400 block">Latest Block Number</span>
            <strong className="text-emerald-400 text-sm">#{status?.block_number ?? "-"}</strong>
          </div>
        </div>

        {/* Selector + On-Chain State */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Test Smart Contract Conditions</h2>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Select Loan Record</label>
              <select
                value={selectedLoanId}
                onChange={(e) => handleSelectLoan(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.loan_ref} (Contract ID: {l.contract_loan_id || "N/A"}) — {l.status}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Simulated Repayment Test Amount</label>
              <input
                type="number"
                value={repayAmt}
                onChange={(e) => setRepayAmt(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                Valid Transactions (Should Succeed)
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={busy || !selectedLoanId}
                  onClick={() => runAction("valid_disburse")}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" /> Disburse Approved Loan
                </button>
                <button
                  disabled={busy || !selectedLoanId}
                  onClick={() => runAction("valid_repay")}
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" /> Valid Repayment
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-400">
                Invalid Transactions (Should Revert on EVM)
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={busy || !selectedLoanId}
                  onClick={() => runAction("invalid_disburse_before_approval")}
                  className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-200 flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Attempt Invalid Disburse
                </button>
                <button
                  disabled={busy || !selectedLoanId}
                  onClick={() => runAction("invalid_repay_zero")}
                  className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-200 flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Zero Repayment (₹0)
                </button>
                <button
                  disabled={busy || !selectedLoanId}
                  onClick={() => runAction("invalid_repay_overpay")}
                  className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-200 flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Overpayment Revert
                </button>
                <button
                  disabled={busy || !selectedLoanId}
                  onClick={() => runAction("invalid_unauthorized_decision")}
                  className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-200 flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> Unauthorized Lender Call
                </button>
              </div>
            </div>
          </div>

          {/* Live On-Chain Struct */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white mb-4">Live On-Chain Contract State</h2>
            {!onChainState ? (
              <div className="text-xs text-slate-400">Select a loan deployed on Hardhat to inspect live EVM state.</div>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">On-Chain Loan ID</span>
                  <span className="font-mono text-white">#{onChainState.loanId}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Contract Status</span>
                  <StatusBadge status={onChainState.status} />
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Principal Units</span>
                  <span className="font-semibold text-white">₹{onChainState.principalAmount?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Repaid Units</span>
                  <span className="font-semibold text-emerald-400">₹{onChainState.repaidAmount?.toLocaleString()}</span>
                </div>
                <div className="py-1.5 border-b border-slate-800">
                  <span className="text-slate-400 block">Borrower Wallet</span>
                  <code className="text-sky-300 text-[11px] break-all">{onChainState.borrower}</code>
                </div>
                <div className="py-1.5">
                  <span className="text-slate-400 block">Risk Data Hash (bytes32)</span>
                  <code className="text-slate-300 text-[11px] break-all">{onChainState.riskDataHash}</code>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Execution Log */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Transaction Execution Evidence</h2>
          {testResults.length === 0 ? (
            <div className="text-xs text-slate-400">Run a valid or invalid condition above to capture live EVM evidence.</div>
          ) : (
            <div className="space-y-2.5">
              {testResults.map((r, i) => (
                <div
                  key={i}
                  className={`p-3.5 rounded-xl border text-xs ${
                    r.success
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                      : "bg-rose-500/10 border-rose-500/30 text-rose-200"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span className="flex items-center gap-1.5">
                      {r.success ? <CheckCircle2 className="w-4 h-4" /> : <XOctagon className="w-4 h-4" />}
                      {r.action} — {r.success ? "CONFIRMED ON-CHAIN" : "EVM REVERTED (GUARD TRIGGERED)"}
                    </span>
                    <span className="text-[11px] opacity-75">{r.timestamp}</span>
                  </div>
                  <div className="mt-1 text-[11px] opacity-90">{r.message}</div>
                  {r.tx_hash && (
                    <div className="mt-1 font-mono text-[11px]">Tx: {r.tx_hash} (Block #{r.block_number})</div>
                  )}
                  {r.revert_reason && (
                    <div className="mt-1 font-mono text-[11px] text-rose-300">Revert Reason: {r.revert_reason}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
