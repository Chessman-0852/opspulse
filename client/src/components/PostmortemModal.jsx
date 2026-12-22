import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, FileText, Loader2 } from "lucide-react";
import { getPostmortem } from "../api/incidents.api.js";
import { useToast } from "../context/ToastContext.jsx";
import ErrorBanner from "./ErrorBanner.jsx";
import Modal from "./Modal.jsx";

// Lightweight safe React Markdown preview renderer.
function MarkdownPreview({ markdown }) {
  const lines = (markdown || "").split("\n");
  return (
    <div className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
      {lines.map((line, i) => {
        if (line.startsWith("# ")) {
          return (
            <h1
              key={i}
              className="border-b border-slate-200 pb-2 text-xl font-bold text-slate-900 dark:border-slate-700 dark:text-white"
            >
              {line.slice(2)}
            </h1>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h2
              key={i}
              className="pt-3 text-sm font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400"
            >
              {line.slice(3)}
            </h2>
          );
        }
        if (line.startsWith("- ")) {
          return (
            <p key={i} className="pl-3 text-sm">
              • {line.slice(2).replace(/\*\*/g, "").replace(/`/g, "")}
            </p>
          );
        }
        if (!line.trim()) {
          return <div key={i} className="h-1" />;
        }
        return (
          <p key={i} className="leading-relaxed">
            {line.replace(/\*\*/g, "")}
          </p>
        );
      })}
    </div>
  );
}

export default function PostmortemModal({ isOpen, onClose, incidentId }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [view, setView] = useState("preview");
  const [copied, setCopied] = useState(false);

  const loadPostmortem = useCallback(async () => {
    if (!incidentId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getPostmortem(incidentId);
      setData(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  useEffect(() => {
    if (isOpen) {
      setView("preview");
      loadPostmortem();
    }
  }, [isOpen, loadPostmortem]);

  const handleCopy = async () => {
    if (!data?.markdown) return;
    try {
      await navigator.clipboard.writeText(data.markdown);
      setCopied(true);
      toast.success("Postmortem Markdown copied");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Unable to copy Markdown to clipboard");
    }
  };

  const handleDownload = () => {
    if (!data?.markdown) return;
    const blob = new Blob([data.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = data.filename || "postmortem.md";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${data.filename || "postmortem.md"}`);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Incident Postmortem Export (.md)"
      size="xl"
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-500" />
          Generating Markdown postmortem...
        </div>
      ) : error ? (
        <ErrorBanner
          title="Could not generate postmortem"
          code={error.code}
          message={error.message}
          onRetry={loadPostmortem}
        />
      ) : data ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setView("preview")}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  view === "preview"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Preview
              </button>
              <button
                type="button"
                onClick={() => setView("raw")}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  view === "raw"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Raw Markdown
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Copy Markdown
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                <Download className="h-3.5 w-3.5" />
                Download .md
              </button>
            </div>
          </div>

          <div className="max-h-[55vh] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            {view === "preview" ? (
              <MarkdownPreview markdown={data.markdown} />
            ) : (
              <pre className="whitespace-pre-wrap break-words font-mono text-xs text-slate-800 dark:text-slate-200">
                {data.markdown}
              </pre>
            )}
          </div>

          <p className="flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
            <FileText className="h-3.5 w-3.5" />
            {data.filename}
          </p>
        </div>
      ) : null}
    </Modal>
  );
}
