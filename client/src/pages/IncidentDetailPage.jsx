import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  FileText,
  GitFork,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  addTimelineUpdate,
  deleteIncident,
  getIncident,
  toggleChecklistStep,
  updateIncident,
} from "../api/incidents.api.js";
import { useToast } from "../context/ToastContext.jsx";
import { ENV_STYLES } from "../utils/badges.js";
import {
  formatDateTime,
  formatElapsed,
} from "../utils/formatters.js";
import BlastRadiusMap from "../components/BlastRadiusMap.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import { DetailSkeleton } from "../components/LoadingSkeleton.jsx";
import PostmortemModal from "../components/PostmortemModal.jsx";
import RunbookChecklist from "../components/RunbookChecklist.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import TimelineFeed from "../components/TimelineFeed.jsx";

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [statusSaving, setStatusSaving] = useState(false);
  const [postmortemOpen, setPostmortemOpen] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const [rootCause, setRootCause] = useState("");
  const [followUps, setFollowUps] = useState([]);
  const [newFollowUp, setNewFollowUp] = useState("");
  const [notesSaving, setNotesSaving] = useState(false);

  const syncNotes = (doc) => {
    setRootCause(doc.rootCause || "");
    setFollowUps(doc.followUpActions || []);
  };

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getIncident(id);
      setIncident(res.data);
      syncNotes(res.data);
      document.title = `OpsPulse — ${res.data.title}`;
    } catch (err) {
      setError(err);
      document.title = "OpsPulse — Incident Detail";
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  const handleStatusChange = async (nextStatus) => {
    if (!incident || nextStatus === incident.status) return;
    setStatusSaving(true);
    try {
      const res = await updateIncident(incident._id, { status: nextStatus });
      setIncident(res.data);
      syncNotes(res.data);
      toast.success(`Status updated to ${nextStatus}`);
    } catch (err) {
      toast.error(err.message || "Failed to update incident status.");
    } finally {
      setStatusSaving(false);
    }
  };

  const handleToggleStep = async (stepId, done) => {
    try {
      const res = await toggleChecklistStep(incident._id, stepId, { done });
      setIncident(res.data);
      toast.success(done ? "Runbook step completed" : "Runbook step reopened");
    } catch (err) {
      toast.error(err.message || "Failed to toggle runbook step.");
      throw err;
    }
  };

  const handleAddUpdate = async (payload) => {
    const res = await addTimelineUpdate(incident._id, payload);
    setIncident(res.data);
    syncNotes(res.data);
    toast.success("Timeline update posted");
  };

  const handleAddFollowUp = () => {
    const trimmed = newFollowUp.trim();
    if (!trimmed || followUps.length >= 10) return;
    setFollowUps((prev) => [...prev, trimmed]);
    setNewFollowUp("");
  };

  const handleSaveNotes = async () => {
    setNotesSaving(true);
    try {
      const res = await updateIncident(incident._id, {
        rootCause: rootCause.trim(),
        followUpActions: followUps.filter((item) => item.trim()),
      });
      setIncident(res.data);
      syncNotes(res.data);
      toast.success("Postmortem notes saved");
    } catch (err) {
      toast.error(err.message || "Failed to save postmortem notes.");
    } finally {
      setNotesSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteIncident(incident._id);
      toast.success("Incident deleted");
      navigate("/");
    } catch (err) {
      setDeleteError(err.message || "Failed to delete incident.");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <DetailSkeleton />;
  }

  if (error || !incident) {
    return (
      <div className="space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-cyan-600 dark:text-slate-400 dark:hover:text-cyan-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <ErrorBanner
          title={
            error?.status === 404
              ? "Incident not found"
              : "Could not load incident"
          }
          code={error?.code}
          message={error?.message || "This incident may have been deleted."}
          onRetry={loadIncident}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-cyan-600 dark:text-slate-400 dark:hover:text-cyan-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge severity={incident.severity} />
              <StatusBadge status={incident.status} />
              {incident.service?.environment ? (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                    ENV_STYLES[incident.service.environment] || ENV_STYLES.prod
                  }`}
                >
                  {incident.service.environment}
                </span>
              ) : null}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {incident.title}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Service:{" "}
              <Link
                to="/services"
                className="font-medium text-slate-700 hover:text-cyan-600 dark:text-slate-200 dark:hover:text-cyan-400"
              >
                {incident.service?.name || "Unknown"}
              </Link>{" "}
              · Assigned: {incident.assignee || "Unassigned"} · Opened{" "}
              {formatDateTime(incident.createdAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5">
              <select
                aria-label="Change incident status"
                value={incident.status}
                disabled={statusSaving}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="open">Open</option>
                <option value="investigating">Investigating</option>
                <option value="mitigated">Mitigated</option>
                <option value="resolved">Resolved</option>
              </select>
              {statusSaving ? (
                <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => setPostmortemOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              <FileText className="h-4 w-4" />
              Export .md
            </button>

            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
              aria-label="Delete incident"
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Description
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {incident.description}
            </p>
            {incident.tags && incident.tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {incident.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            ) : null}
          </section>

          <RunbookChecklist
            checklist={incident.checklist || []}
            onToggle={handleToggleStep}
          />

          <TimelineFeed
            timeline={incident.timeline || []}
            currentStatus={incident.status}
            onAddUpdate={handleAddUpdate}
          />
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center gap-2">
              <GitFork className="h-4 w-4 text-amber-500 dark:text-amber-400" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Blast-Radius Map
              </h2>
            </div>
            <BlastRadiusMap
              mode="blast-radius"
              blastRadius={incident.blastRadius}
              onSelectNode={() => navigate("/services")}
            />
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Timing &amp; Resolution
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Opened</dt>
                <dd className="font-mono text-xs text-slate-900 dark:text-slate-100">
                  {formatDateTime(incident.createdAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Resolved</dt>
                <dd className="font-mono text-xs text-slate-900 dark:text-slate-100">
                  {incident.resolvedAt
                    ? formatDateTime(incident.resolvedAt)
                    : "Ongoing"}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                <dt className="font-medium text-slate-600 dark:text-slate-300">
                  {incident.resolvedAt ? "Total TTR" : "Elapsed"}
                </dt>
                <dd className="font-mono text-sm font-bold text-cyan-600 dark:text-cyan-400">
                  {formatElapsed(incident.createdAt, incident.resolvedAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Postmortem Notes
            </h2>

            <div>
              <label
                htmlFor="root-cause"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Root Cause
              </label>
              <textarea
                id="root-cause"
                rows={3}
                value={rootCause}
                onChange={(e) => setRootCause(e.target.value)}
                placeholder="Summarize the underlying root cause..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Follow-Up Actions ({followUps.length}/10)
              </span>
              <ul className="mb-2 space-y-1.5">
                {followUps.map((item, idx) => (
                  <li
                    key={`${item}-${idx}`}
                    className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <span className="min-w-0 flex-1">{item}</span>
                    <button
                      type="button"
                      aria-label={`Remove follow-up ${idx + 1}`}
                      onClick={() =>
                        setFollowUps((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newFollowUp}
                  onChange={(e) => setNewFollowUp(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddFollowUp();
                    }
                  }}
                  placeholder="Add action item..."
                  aria-label="New follow-up action"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddFollowUp}
                  aria-label="Add follow-up action"
                  disabled={!newFollowUp.trim() || followUps.length >= 10}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveNotes}
              disabled={notesSaving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              {notesSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Notes
            </button>
          </section>
        </aside>
      </div>

      <PostmortemModal
        isOpen={postmortemOpen}
        onClose={() => setPostmortemOpen(false)}
        incidentId={incident._id}
      />

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete Incident"
        message={`Delete "${incident.title}"? This removes its runbook checklist and timeline permanently.`}
        confirmLabel="Delete Incident"
        loading={deleting}
        error={deleteError}
      />
    </div>
  );
}
