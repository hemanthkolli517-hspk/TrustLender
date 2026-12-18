import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FolderUp, FileText, Download, CheckCircle2, AlertCircle } from "lucide-react";
import api from "../api/client";
import { Layout } from "../components/Layout";

export function IpfsDocumentsPage() {
  const [searchParams] = useSearchParams();
  const [ipfsStatus, setIpfsStatus] = useState(null);
  const [loans, setLoans] = useState([]);
  const [selectedLoanId, setSelectedLoanId] = useState(searchParams.get("loanId") || "");
  const [documents, setDocuments] = useState([]);
  const [file, setFile] = useState(null);
  const [lookupCid, setLookupCid] = useState("");
  const [retrievedPreview, setRetrievedPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const loadDocs = async (loanId) => {
    if (!loanId) return;
    const res = await api.get(`/ipfs/documents/${loanId}`);
    setDocuments(res.data.documents || []);
  };

  useEffect(() => {
    api.get("/ipfs/status").then((res) => setIpfsStatus(res.data)).catch(() => {});
    api.get("/loans").then((res) => {
      const list = res.data.loans || [];
      setLoans(list);
      const id = selectedLoanId || (list[0]?.id ? String(list[0].id) : "");
      if (id) {
        setSelectedLoanId(id);
        loadDocs(id);
      }
    });
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file || !selectedLoanId) return;
    setBusy(true);
    setMsg(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post(`/ipfs/upload/${selectedLoanId}`, formData);
      setMsg({ ok: true, text: `Uploaded to IPFS! CID: ${res.data.document.cid}` });
      setLookupCid(res.data.document.cid);
      setFile(null);
      await loadDocs(selectedLoanId);
    } catch (err) {
      setMsg({ ok: false, text: err.response?.data?.detail || "IPFS upload failed" });
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateSample = async () => {
    if (!selectedLoanId) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.post(`/ipfs/generate-agreement/${selectedLoanId}`);
      setMsg({ ok: true, text: `Generated & pinned agreement on IPFS! CID: ${res.data.document.cid}` });
      setLookupCid(res.data.document.cid);
      await loadDocs(selectedLoanId);
    } catch (err) {
      setMsg({ ok: false, text: err.response?.data?.detail || "Failed to generate agreement" });
    } finally {
      setBusy(false);
    }
  };

  const handleRetrieve = async (cidToFetch) => {
    const target = cidToFetch || lookupCid;
    if (!target) return;
    setBusy(true);
    try {
      const res = await api.get(`/ipfs/retrieve/${target}`, { responseType: "text" });
      setRetrievedPreview({
        cid: target,
        sha256: res.headers["x-content-sha256"],
        content: typeof res.data === "string" ? res.data : JSON.stringify(res.data, null, 2),
      });
    } catch (err) {
      setMsg({ ok: false, text: err.response?.data?.detail || "Could not retrieve CID from IPFS" });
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
              <FolderUp className="w-6 h-6 text-violet-400" /> Decentralized IPFS Document Storage
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Store sample loan agreements in UnixFS IPFS blocks, anchor CIDs on-chain, and retrieve by CID
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs">
            IPFS Node:{" "}
            <strong className={ipfsStatus?.connected ? "text-emerald-400" : "text-rose-400"}>
              {ipfsStatus?.connected ? `${ipfsStatus.engine}` : "Offline"}
            </strong>
          </div>
        </div>

        {msg && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
              msg.ok
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-200"
            }`}
          >
            {msg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span className="break-all">{msg.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Upload Panel */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Upload or Generate Sample Loan Agreement</h2>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Target Loan</label>
              <select
                value={selectedLoanId}
                onChange={(e) => {
                  setSelectedLoanId(e.target.value);
                  loadDocs(e.target.value);
                }}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.loan_ref} — {l.purpose}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={busy || !selectedLoanId}
              onClick={handleGenerateSample}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition disabled:opacity-50"
            >
              Generate & Pin Sample Loan Agreement to IPFS
            </button>

            <form onSubmit={handleUpload} className="pt-3 border-t border-slate-800 space-y-3">
              <label className="block text-xs text-slate-300">Or upload custom synthetic agreement (.txt, .pdf, .json)</label>
              <input
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-white"
              />
              <button
                type="submit"
                disabled={busy || !file || !selectedLoanId}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white disabled:opacity-50"
              >
                Upload File to IPFS
              </button>
            </form>
          </div>

          {/* Retrieve by CID */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Retrieve & Verify by IPFS CID</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={lookupCid}
                onChange={(e) => setLookupCid(e.target.value)}
                placeholder="Paste CID (e.g. bafybeig...)"
                className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono"
              />
              <button
                type="button"
                disabled={busy || !lookupCid}
                onClick={() => handleRetrieve()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Fetch
              </button>
            </div>

            {retrievedPreview ? (
              <div className="space-y-2">
                <div className="text-[11px] font-mono text-emerald-300 break-all">
                  Retrieved CID: {retrievedPreview.cid}
                  <br />
                  SHA-256: {retrievedPreview.sha256}
                </div>
                <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-200 max-h-60 overflow-auto whitespace-pre-wrap">
                  {retrievedPreview.content}
                </pre>
              </div>
            ) : (
              <div className="text-xs text-slate-400">
                Click any stored document below or paste its CID to verify content-addressed retrieval.
              </div>
            )}
          </div>
        </div>

        {/* Stored Documents List */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Stored IPFS Documents for Selected Loan</h2>
          {documents.length === 0 ? (
            <div className="text-xs text-slate-400">No IPFS documents uploaded for this loan yet.</div>
          ) : (
            <div className="space-y-2.5">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-white">{doc.filename}</div>
                      <div className="font-mono text-[11px] text-violet-300 break-all">CID: {doc.cid}</div>
                      {doc.tx_hash && (
                        <div className="font-mono text-[11px] text-emerald-400">
                          Anchored On-Chain Tx: {doc.tx_hash}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setLookupCid(doc.cid);
                      handleRetrieve(doc.cid);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
                  >
                    Retrieve from IPFS
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
