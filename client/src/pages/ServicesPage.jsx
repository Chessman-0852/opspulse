import { useCallback, useEffect, useState } from "react";
import {
  Database,
  Edit2,
  ExternalLink,
  GitFork,
  ListChecks,
  Loader2,
  Plus,
  Server,
  Trash2,
} from "lucide-react";
import { getHealth } from "../api/health.api.js";
import {
  createService,
  deleteService,
  listServices,
  updateService,
} from "../api/services.api.js";
import { seedDemoTopology } from "../api/demo.api.js";
import { useToast } from "../context/ToastContext.jsx";
import { ENV_STYLES } from "../utils/badges.js";
import BlastRadiusMap from "../components/BlastRadiusMap.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import { CardGridSkeleton } from "../components/LoadingSkeleton.jsx";
import ServiceModal from "../components/ServiceModal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function ServicesPage() {
  const toast = useToast();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [demoEnabled, setDemoEnabled] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [svcRes, healthRes] = await Promise.all([
        listServices(),
        getHealth().catch(() => null),
      ]);
      setServices(svcRes.data || []);
      if (healthRes?.data) {
        setDemoEnabled(Boolean(healthRes.data.demoSeedEnabled));
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = "OpsPulse — Services";
    loadData();
  }, [loadData]);

  const handleSaveService = async (payload) => {
    if (editingService) {
      const res = await updateService(editingService._id, payload);
      setServices((prev) =>
        prev
          .map((item) => (item._id === editingService._id ? res.data : item))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      toast.success(`Updated ${res.data.name}`);
    } else {
      const res = await createService(payload);
      setServices((prev) =>
        [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name))
      );
      toast.success(`Created ${res.data.name}`);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteService(deleteTarget._id);
      setServices((prev) =>
        prev.filter((item) => item._id !== deleteTarget._id)
      );
      toast.success(`Deleted ${deleteTarget.name}`);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err.message || "Failed to delete service.");
    } finally {
      setDeleting(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    setSeedMessage(null);
    try {
      const res = await seedDemoTopology();
      toast.success(res.data.message);
      await loadData();
    } catch (err) {
      if (err.code === "DEMO_DISABLED") {
        setDemoEnabled(false);
        setSeedMessage("Demo data seeding is disabled in this environment.");
      } else {
        toast.error(err.message || "Failed to load demo topology.");
      }
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Services &amp; Dependencies
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Model upstream dependencies (cycle-checked DAG) and reusable incident runbooks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {demoEnabled && services.length === 0 ? (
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
            onClick={() => {
              setEditingService(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            Add Service
          </button>
        </div>
      </div>

      {seedMessage ? (
        <div
          role="status"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200"
        >
          {seedMessage}
        </div>
      ) : null}

      {loading ? (
        <CardGridSkeleton cards={6} />
      ) : error ? (
        <ErrorBanner
          title="Could not load services"
          code={error.code}
          message={error.message}
          onRetry={loadData}
        />
      ) : services.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No services registered yet"
          description="Add your first service to model dependencies, runbooks, and incident blast radius."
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
                onClick={() => {
                  setEditingService(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                <Plus className="h-4 w-4" />
                Add First Service
              </button>
            </>
          }
        />
      ) : (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitFork className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Dependency Topology Overview
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-400">
                {services.length} service{services.length === 1 ? "" : "s"}
              </span>
            </div>
            <BlastRadiusMap
              mode="topology"
              services={services}
              onSelectNode={(node) => {
                const target = services.find(
                  (s) => String(s._id) === String(node.id)
                );
                if (target) {
                  setEditingService(target);
                  setModalOpen(true);
                }
              }}
            />
          </section>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => (
            <article
              key={svc._id}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-slate-900 dark:text-white">
                      {svc.name}
                    </h2>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        ENV_STYLES[svc.environment] || ENV_STYLES.prod
                      }`}
                    >
                      {svc.environment}
                    </span>
                  </div>
                </div>
                <StatusBadge status={svc.status} kind="service" />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <ListChecks className="h-3.5 w-3.5" />
                  {svc.runbookSteps?.length || 0} runbook step
                  {svc.runbookSteps?.length === 1 ? "" : "s"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    svc.openIncidentCount > 0
                      ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {svc.openIncidentCount || 0} open incident
                  {svc.openIncidentCount === 1 ? "" : "s"}
                </span>
              </div>

              <div className="mt-3">
                <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  <GitFork className="h-3 w-3" />
                  Depends On
                </p>
                {svc.dependsOn && svc.dependsOn.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {svc.dependsOn.map((dep) => (
                      <span
                        key={dep._id || dep}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {dep.name || dep}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs italic text-slate-400">
                    Root service (no upstream deps)
                  </span>
                )}
              </div>

              <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 mt-5 dark:border-slate-800">
                <div>
                  {svc.repoUrl ? (
                    <a
                      href={svc.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open repository for ${svc.name}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Repo
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">No repo link</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Edit ${svc.name}`}
                    onClick={() => {
                      setEditingService(svc);
                      setModalOpen(true);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-cyan-500/10 hover:text-cyan-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-cyan-300"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${svc.name}`}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(svc);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-rose-600 transition hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
          </div>
        </div>
      )}

      <ServiceModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveService}
        initialData={editingService}
        allServices={services}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Service"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}" (${deleteTarget.environment.toUpperCase()})? Deletion is blocked if incidents or other services depend on it.`
            : ""
        }
        confirmLabel="Delete Service"
        loading={deleting}
        error={deleteError}
      />
    </div>
  );
}
