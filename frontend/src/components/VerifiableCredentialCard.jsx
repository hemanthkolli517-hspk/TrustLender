import React, { useState } from "react";
import { ShieldCheck, CheckCircle2, XCircle, KeyRound } from "lucide-react";
import api from "../api/client";

export function VerifiableCredentialCard({ user }) {
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);

  if (!user) return null;

  const handleVerify = async () => {
    setVerifying(true);
    try {
      const res = await api.post("/auth/verify-vc", {
        vc_payload_json: user.vc_payload_json,
        vc_signature: user.vc_signature,
      });
      setVerifyResult(res.data);
    } catch (err) {
      setVerifyResult({ valid: false, error: err.response?.data?.detail || "Verification failed" });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Signed Digital Identity & Verifiable Credential</h3>
            <p className="text-xs text-slate-400">Synthetic demo identity proof (ECDSA secp256k1 signed)</p>
          </div>
        </div>
        <button
          onClick={handleVerify}
          disabled={verifying}
          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition disabled:opacity-50"
        >
          {verifying ? "Verifying..." : "Verify Signature"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
          <span className="text-slate-400 block mb-1">Demo DID</span>
          <code className="text-sky-300 break-all">{user.demo_did}</code>
        </div>
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
          <span className="text-slate-400 block mb-1">Bound Test Wallet</span>
          <code className="text-indigo-300 break-all">{user.wallet_address}</code>
        </div>
        <div className="md:col-span-2 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
          <div className="flex items-center gap-1.5 text-slate-400 mb-1">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Cryptographic ECDSA Signature</span>
          </div>
          <code className="text-slate-300 break-all text-[11px]">{user.vc_signature}</code>
        </div>
      </div>

      {verifyResult && (
        <div
          className={`mt-3 p-3 rounded-xl border text-xs flex items-start gap-2 ${
            verifyResult.valid
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-200"
          }`}
        >
          {verifyResult.valid ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-semibold">
              {verifyResult.valid ? "Credential Signature Verified Successfully" : "Signature Verification Failed"}
            </div>
            {verifyResult.recovered_signer && (
              <div className="text-[11px] opacity-90 mt-0.5">
                Recovered Signer: <code>{verifyResult.recovered_signer}</code>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
