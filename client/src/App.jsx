import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileText,
  GitFork,
  ListChecks,
  RefreshCw,
} from "lucide-react";
import { apiRequest } from "./api/client.js";

const MODULES = [
  {
    icon: Database,
    title: "One-Click Demo Cloud Topology Seeder",
    desc: "Idempotently seed a 5-service DAG, runbooks, and 4 sample incidents for instant exploration.",
    status: "Planned — Phase 2",
  },
  {
    icon: GitFork,
    title: "Service DAG & Blast-Radius Map",
    desc: "DFS cycle detection on dependsOn links plus reverse-BFS downstream impact SVG.",
    status: "Planned — Phase 1",
  },
  {
    icon: ListChecks,
    title: "Incident Triage & Auto-Cloned Runbooks",
    desc: "P1–P4 lifecycle, timeline audit trail, and cloned service checklist progress bar.",
    status: "Planned — Phase 2",
  },
  {
    icon: FileText,
    title: "One-Click Markdown Postmortem & MTTR",
    desc: "Downloadable postmortem reports and MongoDB aggregation for MTTR analytics.",
    status: "Planned — Phase 2",
  },
];

export default function App() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest("/api/health");
      setHealth(res.data);
    } catch (err) {
      setHealth(null);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400 ring-1 ring-cyan-500/30">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">OpsPulse</h1>
              <p className="text-xs text-slate-400">
                Service Incident, Blast-Radius &amp; Runbook Triage Hub
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={checkHealth}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Check API
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <section className="mb-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
            System Connectivity
          </h2>

          {loading ? (
            <div className="flex items-center gap-3 text-sm text-slate-300">
              <RefreshCw className="h-4 w-4 animate-spin text-cyan-400" />
              Checking OpsPulse API &amp; MongoDB status...
            </div>
          ) : error ? (
            <div className="flex flex-col gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div>
                  <p className="text-sm font-medium text-amber-200">
                    Backend API unreachable ({error.code})
                  </p>
                  <p className="mt-0.5 text-xs text-amber-200/80">
                    {error.message}. Make sure <code>opspulse/.env</code> is
                    configured with <code>MONGO_URI</code> and run{" "}
                    <code>npm run dev</code> from the root folder.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={checkHealth}
                className="shrink-0 rounded-md bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-100 ring-1 ring-amber-400/40 hover:bg-amber-500/30"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  API Status
                </div>
                <p className="mt-1 text-lg font-semibold text-white">
                  {health?.status?.toUpperCase()}
                </p>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
                <p className="text-xs font-medium uppercase text-slate-400">
                  Database
                </p>
                <p className="mt-1 text-lg font-semibold capitalize text-white">
                  {health?.dbStatus || "unknown"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
                <p className="text-xs font-medium uppercase text-slate-400">
                  Service
                </p>
                <p className="mt-1 text-lg font-semibold text-cyan-300">
                  {health?.service}
                </p>
              </div>
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Architecture &amp; Build Roadmap
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {MODULES.map(({ icon: Icon, title, desc, status }) => (
              <div
                key={title}
                className="rounded-xl border border-slate-800 bg-slate-900 p-5"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-cyan-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                    {status}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-white">{title}</h3>
                <p className="mt-1 text-sm text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
