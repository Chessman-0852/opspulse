import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Database,
  Flame,
  Loader2,
  Plus,
  Search,
  Timer,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { getHealth } from "../api/health.api.js";
import {
  createIncident,
  getIncidentStats,
  listIncidents,
} from "../api/incidents.api.js";
import { listServices } from "../api/services.api.js";
import { seedDemoTopology } from "../api/demo.api.js";
import { useToast } from "../context/ToastContext.jsx";
import { useDebounce } from "../hooks/useDebounce.js";
import { ENV_STYLES } from "../utils/badges.js";
import {
  formatDurationMinutes,
  formatRelativeTime,
} from "../utils/formatters.js";
import EmptyState from "../components/EmptyState.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import IncidentModal from "../components/IncidentModal.jsx";
import {
  KpiSkeleton,
  TableSkeleton,
} from "../components/LoadingSkeleton.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const INITIAL_FILTERS = {
  q: "",
  status: "",
  severity: "",
  serviceId: "",
  sort: "newest",
};

const selectClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";

export default function DashboardPage() {
  const toast = useToast();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const debouncedQ = useDebounce(filters.q, 300);

  const [incidents, setIncidents] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [services, setServices] = useState([]);
  const [demoEnabled, setDemoEnabled] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const hasActiveFilters = Boolean(
    filters.q ||
      filters.status ||
      filters.severity ||
      filters.serviceId ||
      filters.sort !== "newest"
  );

  const loadMeta = useCallback(async () => {
    setStatsLoading(true);
    try {
      const [statsRes, svcRes, healthRes] = await Promise.all([
        getIncidentStats(),
        listServices(),
        getHealth().catch(() => null),
      ]);
      setStats(statsRes.data);
      setServices(svcRes.data || []);
      if (healthRes?.data) {
        setDemoEnabled(Boolean(healthRes.data.demoSeedEnabled));
      }
    } catch {
      // Keep listError as the primary visible alert if the API is down.
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = "OpsPulse — Dashboard";
    loadMeta();
  }, [loadMeta, refreshTick]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchIncidents = async () => {
      setListLoading(true);
      setListError(null);
      try {
        const res = await listIncidents(
          {
            q: debouncedQ,
            status: filters.status,
            severity: filters.severity,
            serviceId: filters.serviceId,
            sort: filters.sort,
            page,
            limit: 10,
          },
          controller.signal
        );
        setIncidents(res.data || []);
        setMeta(
          res.meta || {
            page,
            limit: 10,
            total: res.data?.length || 0,
            totalPages: 1,
          }
        );
      } catch (err) {
        if (err?.name === "AbortError") return;
        setListError(err);
      } finally {
        if (!controller.signal.aborted) {
          setListLoading(false);
        }
      }
    };

    fetchIncidents();
    return () => controller.abort();
  }, [
    debouncedQ,
    filters.status,
    filters.severity,
    filters.serviceId,
    filters.sort,
    page,
    refreshTick,
  ]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    setSeedNotice(null);
    try {
      const res = await seedDemoTopology();
      toast.success(res.data.message);
      setPage(1);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      if (err.code === "DEMO_DISABLED") {
        setDemoEnabled(false);
        setSeedNotice("Demo data seeding is disabled in this environment.");
      } else {
        toast.error(err.message || "Failed to load demo topology.");
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateIncident = async (payload) => {
    const res = await createIncident(payload);
    toast.success(`Reported "${res.data.title}"`);
    setPage(1);
    setRefreshTick((t) => t + 1);
  };

  const kpiCards = [
    {
      label: "Open Incidents",
      value: stats?.openCount ?? "—",
      sub: "open, investigating & mitigated",
      icon: Activity,
      accent: "text-cyan-500 dark:text-cyan-400",
    },
    {
      label: "Active P1s",
      value: stats?.activeP1Count ?? "—",
      sub: "critical unresolved alerts",
      icon: Flame,
      accent:
        stats?.activeP1Count > 0
          ? "text-rose-500 dark:text-rose-400"
          : "text-slate-400",
    },
    {
      label: "Resolved",
      value: stats?.resolvedCount ?? "—",
      sub: "closed with postmortem history",
      icon: Database,
      accent: "text-emerald-500 dark:text-emerald-400",
    },
    {
      label: "Avg MTTR",
      value: formatDurationMinutes(stats?.mttrMinutes),
      sub: "mean time to resolve",
      icon: Timer,
      accent: "text-amber-500 dark:text-amber-400",
    },
  ];

  const getChecklistProgress = (incident) => {
    const total = incident.checklist?.length || 0;
    const done = (incident.checklist || []).filter((s) => s.done).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Incidents Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track P1–P4 incidents, visualize blast radius, and execute runbook checklists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {demoEnabled ? (
            <button
              type="button"
              onClick={handleSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {seeding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Database className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />
              )}
              Load Demo Topology
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            Report Incident
          </button>
        </div>
      </div>

      {seedNotice ? (
        <div
          role="status"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200"
        >
          {seedNotice}
        </div>
      ) : null}

      {statsLoading && !stats ? (
        <KpiSkeleton />
      ) : (
        <section
          aria-label="Operational metrics"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {kpiCards.map(({ label, value, sub, icon: Icon, accent }) => (
            <div
              key={label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {label}
                </span>
                <Icon className={`h-4 w-4 ${accent}`} />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                {value}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {sub}
              </p>
            </div>
          ))}
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={filters.q}
              onChange={(e) => updateFilter("q", e.target.value)}
              placeholder="Search title or description..."
              aria-label="Search incidents"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by status"
              value={filters.status}
              onChange={(e) => updateFilter("status", e.target.value)}
              className={selectClass}
            >
              <option value="">All Statuses</option>
              <option value="open">Open</option>
              <option value="investigating">Investigating</option>
              <option value="mitigated">Mitigated</option>
              <option value="resolved">Resolved</option>
            </select>

            <select
              aria-label="Filter by severity"
              value={filters.severity}
              onChange={(e) => updateFilter("severity", e.target.value)}
              className={selectClass}
            >
              <option value="">All Severities</option>
              <option value="P1">P1 — Critical</option>
              <option value="P2">P2 — High</option>
              <option value="P3">P3 — Medium</option>
              <option value="P4">P4 — Low</option>
            </select>

            <select
              aria-label="Filter by service"
              value={filters.serviceId}
              onChange={(e) => updateFilter("serviceId", e.target.value)}
              className={selectClass}
            >
              <option value="">All Services</option>
              {services.map((svc) => (
                <option key={svc._id} value={svc._id}>
                  {svc.name} ({svc.environment.toUpperCase()})
                </option>
              ))}
            </select>

            <select
              aria-label="Sort incidents"
              value={filters.sort}
              onChange={(e) => updateFilter("sort", e.target.value)}
              className={selectClass}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="severity">Severity (P1→P4)</option>
            </select>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {listLoading ? (
        <TableSkeleton rows={5} />
      ) : listError ? (
        <ErrorBanner
          title="Could not load incidents"
          code={listError.code}
          message={listError.message}
          onRetry={() => setRefreshTick((t) => t + 1)}
        />
      ) : incidents.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={Search}
            title="No incidents match your filters"
            description="Try adjusting your search query or clearing active filters."
            action={
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                Clear Filters
              </button>
            }
          />
        ) : (
          <EmptyState
            icon={Activity}
            title="No incidents recorded yet"
            description="Load a realistic 5-service cloud topology with sample incidents, or register your own service and report an incident."
            action={
              <>
                {demoEnabled ? (
                  <button
                    type="button"
                    onClick={handleSeedDemo}
                    disabled={seeding}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {seeding ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Database className="h-4 w-4 text-cyan-500" />
                    )}
                    Load Demo Topology
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
                >
                  <Plus className="h-4 w-4" />
                  Report Incident
                </button>
              </>
            }
          />
        )
      ) : (
        <div className="space-y-4">
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Sev</th>
                  <th className="px-4 py-3">Incident</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Runbook</th>
                  <th className="px-4 py-3 text-right">Age</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {incidents.map((inc) => {
                  const prog = getChecklistProgress(inc);
                  return (
                    <tr
                      key={inc._id}
                      className="transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/incidents/${inc._id}`}
                          className="font-semibold text-slate-900 hover:text-cyan-600 dark:text-white dark:hover:text-cyan-400"
                        >
                          {inc.title}
                        </Link>
                        {inc.assignee ? (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Assigned: {inc.assignee}
                          </p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {inc.service?.name || "Unknown"}
                          </span>
                          {inc.service?.environment ? (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                ENV_STYLES[inc.service.environment] ||
                                ENV_STYLES.prod
                              }`}
                            >
                              {inc.service.environment}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusBadge status={inc.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {prog.total > 0 ? (
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-cyan-500"
                                style={{ width: `${prog.pct}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              {prog.done}/{prog.total}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                        {formatRelativeTime(inc.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards */}
          <div className="grid gap-3 md:hidden">
            {incidents.map((inc) => {
              const prog = getChecklistProgress(inc);
              return (
                <Link
                  key={inc._id}
                  to={`/incidents/${inc._id}`}
                  className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-cyan-500/40 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={inc.severity} />
                      <StatusBadge status={inc.status} />
                    </div>
                    <span className="font-mono text-xs text-slate-400">
                      {formatRelativeTime(inc.createdAt)}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {inc.title}
                  </h3>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {inc.service?.name || "Unknown"}{" "}
                      {inc.service?.environment
                        ? `[${inc.service.environment.toUpperCase()}]`
                        : ""}
                    </span>
                    {prog.total > 0 ? (
                      <span className="font-mono">
                        {prog.done}/{prog.total} steps
                      </span>
                    ) : null}
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 text-xs text-slate-500 sm:flex-row dark:text-slate-400">
            <span>
              Showing{" "}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {(meta.page - 1) * meta.limit + 1}–
                {Math.min(meta.page * meta.limit, meta.total)}
              </strong>{" "}
              of{" "}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {meta.total}
              </strong>{" "}
              incident{meta.total === 1 ? "" : "s"}
            </span>

            {meta.totalPages > 1 ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="font-mono">
                  {meta.page} / {meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= meta.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(meta.totalPages, p + 1))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      <IncidentModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreate={handleCreateIncident}
        services={services}
      />
    </div>
  );
}
