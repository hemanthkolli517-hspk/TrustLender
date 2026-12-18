import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BrainCircuit, Info, TrendingDown, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import api from "../api/client";
import { Layout } from "../components/Layout";
import { StatusBadge } from "../components/StatusBadge";

export function RiskResultsPage() {
  const [searchParams] = useSearchParams();
  const [loans, setLoans] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get("loanId") || "");
  const [metadata, setMetadata] = useState(null);

  useEffect(() => {
    api.get("/loans").then((res) => {
      const list = res.data.loans || [];
      setLoans(list);
      if (!selectedId && list.length > 0) {
        setSelectedId(String(list[0].id));
      }
    });
    api.get("/loans/ml-metadata").then((res) => setMetadata(res.data)).catch(() => {});
  }, []);

  const selectedLoan = loans.find((l) => String(l.id) === String(selectedId)) || loans[0];
  const explanation = selectedLoan?.ml_explanation;

  const probData = explanation
    ? [
        { name: "Low Risk", value: Math.round((explanation.probabilities.Low || 0) * 100), color: "#10b981" },
        { name: "Medium Risk", value: Math.round((explanation.probabilities.Medium || 0) * 100), color: "#f59e0b" },
        { name: "High Risk", value: Math.round((explanation.probabilities.High || 0) * 100), color: "#f43f5e" },
      ]
    : [];

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <BrainCircuit className="w-6 h-6 text-sky-400" /> AI Credit-Risk & Explainability Report
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Calibrated scikit-learn RandomForest predictions with transparent per-feature impact
            </p>
          </div>

          {loans.length > 0 && (
            <select
              value={selectedLoan?.id || ""}
              onChange={(e) => setSelectedId(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
            >
              {loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.loan_ref} — {l.purpose} ({l.risk_category})
                </option>
              ))}
            </select>
          )}
        </div>

        {!selectedLoan || !explanation ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
            No loan applications available yet. Submit a loan application first to view its AI risk breakdown.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <div className="text-xs text-slate-400">Predicted Risk Category</div>
                <div className="flex items-center justify-between">
                  <StatusBadge status={selectedLoan.risk_category} />
                  <span className="text-3xl font-extrabold text-white">{selectedLoan.trust_score}/100</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{explanation.summary}</p>
                <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
                  <div>Estimated Monthly EMI: ₹{explanation.estimated_monthly_emi?.toLocaleString()}</div>
                  <div>Annual Debt-to-Income Ratio: {explanation.debt_to_income_ratio}</div>
                  <div>EMI-to-Income Ratio: {explanation.emi_to_income_ratio}</div>
                </div>
              </div>

              <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <h2 className="text-sm font-semibold text-white mb-3">Class Probability Distribution (%)</h2>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={probData}>
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "12px" }}
                      />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {probData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Influential Factors */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-white mb-4">
                Influential Financial Factors (Compared to Low-Risk Synthetic Baseline)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {explanation.influential_factors.map((f) => (
                  <div
                    key={f.feature}
                    className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">{f.label}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Applicant: <strong className="text-slate-200">{f.value}</strong> • Low-Risk Median:{" "}
                        <span>{f.low_risk_benchmark}</span> • Weight: {(f.model_importance * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div
                      className={`flex items-center gap-1 text-xs font-semibold shrink-0 ${
                        f.direction === "increases_risk"
                          ? "text-rose-400"
                          : f.direction === "reduces_risk"
                          ? "text-emerald-400"
                          : "text-slate-400"
                      }`}
                    >
                      {f.direction === "increases_risk" ? (
                        <>
                          <TrendingUp className="w-4 h-4" /> +Risk
                        </>
                      ) : f.direction === "reduces_risk" ? (
                        <>
                          <TrendingDown className="w-4 h-4" /> -Risk
                        </>
                      ) : (
                        "Neutral"
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Model Info, Sample Data & Limitations */}
        {metadata && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Info className="w-4 h-4 text-amber-400" />
                <span>Model Card, Evaluation Metrics & Limitations</span>
              </div>
              <div className="text-xs text-slate-300">
                Dataset: {metadata.dataset_size} synthetic rows • Test Accuracy:{" "}
                <strong className="text-emerald-400">{(metadata.accuracy * 100).toFixed(1)}%</strong> • Macro F1:{" "}
                <strong className="text-sky-400">{(metadata.macro_f1 * 100).toFixed(1)}%</strong>
              </div>
            </div>

            <ul className="list-disc pl-5 text-xs text-slate-400 space-y-1">
              {(metadata.limitations || []).map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Layout>
  );
}
