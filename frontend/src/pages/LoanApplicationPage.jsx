import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BrainCircuit, Send, Sparkles, AlertCircle } from "lucide-react";
import api from "../api/client";
import { Layout } from "../components/Layout";
import { StatusBadge } from "../components/StatusBadge";

export function LoanApplicationPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    purpose: "Micro-enterprise Inventory Expansion (Demo)",
    monthly_income: 45000,
    repayment_history_score: 84,
    existing_debt: 25000,
    requested_amount: 60000,
    tenure_months: 12,
    employment_months: 30,
  });
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const applyPreset = (preset) => {
    if (preset === "low") {
      setForm({
        purpose: "Student Laptop & Skill Certification (Demo)",
        monthly_income: 65000,
        repayment_history_score: 92,
        existing_debt: 10000,
        requested_amount: 40000,
        tenure_months: 12,
        employment_months: 48,
      });
    } else if (preset === "medium") {
      setForm({
        purpose: "Small Tailoring Shop Working Capital (Demo)",
        monthly_income: 32000,
        repayment_history_score: 68,
        existing_debt: 65000,
        requested_amount: 85000,
        tenure_months: 18,
        employment_months: 18,
      });
    } else {
      setForm({
        purpose: "High-Leverage Equipment Purchase (Demo)",
        monthly_income: 18000,
        repayment_history_score: 36,
        existing_debt: 180000,
        requested_amount: 160000,
        tenure_months: 12,
        employment_months: 4,
      });
    }
    setPreview(null);
  };

  const handlePreview = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await api.post("/loans/predict-risk", {
        monthly_income: Number(form.monthly_income),
        repayment_history_score: Number(form.repayment_history_score),
        existing_debt: Number(form.existing_debt),
        requested_amount: Number(form.requested_amount),
        tenure_months: Number(form.tenure_months),
        employment_months: Number(form.employment_months),
      });
      setPreview(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not run AI risk preview");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api.post("/loans", {
        purpose: form.purpose,
        monthly_income: Number(form.monthly_income),
        repayment_history_score: Number(form.repayment_history_score),
        existing_debt: Number(form.existing_debt),
        requested_amount: Number(form.requested_amount),
        tenure_months: Number(form.tenure_months),
        employment_months: Number(form.employment_months),
      });
      navigate(`/risk-results?loanId=${res.data.loan.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Loan submission failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Submit Synthetic Loan Application</h1>
            <p className="text-xs text-slate-400 mt-1">
              Runs live scikit-learn credit scoring and anchors the application hash onto the Hardhat blockchain
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset("low")}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-medium"
            >
              Sample Low Risk
            </button>
            <button
              type="button"
              onClick={() => applyPreset("medium")}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-medium"
            >
              Sample Medium Risk
            </button>
            <button
              type="button"
              onClick={() => applyPreset("high")}
              className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 text-xs font-medium"
            >
              Sample High Risk
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Loan Purpose</label>
            <input
              type="text"
              required
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Monthly Income (Test INR)
              </label>
              <input
                type="number"
                required
                min={1000}
                value={form.monthly_income}
                onChange={(e) => setForm({ ...form, monthly_income: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Synthetic Repayment History Score (0–100)
              </label>
              <input
                type="number"
                required
                min={0}
                max={100}
                value={form.repayment_history_score}
                onChange={(e) => setForm({ ...form, repayment_history_score: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Existing Debt (Test INR)
              </label>
              <input
                type="number"
                required
                min={0}
                value={form.existing_debt}
                onChange={(e) => setForm({ ...form, existing_debt: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Requested Loan Amount (Test INR)
              </label>
              <input
                type="number"
                required
                min={1000}
                value={form.requested_amount}
                onChange={(e) => setForm({ ...form, requested_amount: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Loan Tenure (Months)</label>
              <input
                type="number"
                required
                min={3}
                max={120}
                value={form.tenure_months}
                onChange={(e) => setForm({ ...form, tenure_months: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Employment / Income Stability (Months)
              </label>
              <input
                type="number"
                required
                min={0}
                max={480}
                value={form.employment_months}
                onChange={(e) => setForm({ ...form, employment_months: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={handlePreview}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-sky-300 flex items-center gap-2 transition"
            >
              <BrainCircuit className="w-4 h-4" /> Preview AI Credit Risk
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-2 transition"
            >
              <Send className="w-4 h-4" /> {busy ? "Submitting & Anchoring..." : "Submit Application & Record On-Chain"}
            </button>
          </div>
        </form>

        {preview && (
          <div className="bg-slate-900 border border-sky-500/30 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles className="w-4 h-4 text-sky-400" /> Live ML Risk Preview
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={preview.risk_category} />
                <span className="text-sm font-bold text-white">{preview.trust_score} / 100</span>
              </div>
            </div>
            <p className="text-xs text-slate-300">{preview.summary}</p>
          </div>
        )}
      </div>
    </Layout>
  );
}
