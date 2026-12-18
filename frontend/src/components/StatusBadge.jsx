import React from "react";

export function StatusBadge({ status }) {
  const styles = {
    Pending: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    Approved: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    Rejected: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    Disbursed: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    Repaid: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    Low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    Medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    High: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  };
  const cls = styles[status] || "bg-slate-700/40 text-slate-300 border-slate-600";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {status}
    </span>
  );
}
