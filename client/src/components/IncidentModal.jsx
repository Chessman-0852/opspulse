import { useEffect, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import Modal from "./Modal.jsx";

const SEVERITIES = ["P1", "P2", "P3", "P4"];

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";

const SEVERITY_BTN = {
  P1: "border-rose-500 bg-rose-500/20 text-rose-700 dark:text-rose-200",
  P2: "border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-200",
  P3: "border-sky-500 bg-sky-500/20 text-sky-700 dark:text-sky-200",
  P4: "border-slate-500 bg-slate-500/20 text-slate-700 dark:text-slate-200",
};

export default function IncidentModal({
  isOpen,
  onClose,
  onCreate,
  services = [],
}) {
  const [form, setForm] = useState({
    service: "",
    title: "",
    description: "",
    severity: "P2",
    assignee: "",
    tagsText: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setForm({
      service: services[0]?._id || "",
      title: "",
      description: "",
      severity: "P2",
      assignee: "",
      tagsText: "",
    });
    setFieldErrors({});
    setFormError(null);
  }, [isOpen, services]);

  const validateClient = () => {
    const errs = {};
    if (!form.service) errs.service = "Select an impacted service.";
    if (form.title.trim().length < 5) {
      errs.title = "Title must be at least 5 characters.";
    }
    if (!form.description.trim()) {
      errs.description = "Description is required.";
    }
    const tags = form.tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (tags.length > 5) {
      errs.tags = "Maximum of 5 tags allowed.";
    }
    return errs;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError(null);

    const clientErrs = validateClient();
    if (Object.keys(clientErrs).length > 0) {
      setFieldErrors(clientErrs);
      return;
    }

    setFieldErrors({});
    setSaving(true);

    const tags = form.tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      await onCreate({
        service: form.service,
        title: form.title.trim(),
        description: form.description.trim(),
        severity: form.severity,
        assignee: form.assignee.trim(),
        tags,
      });
      onClose();
    } catch (err) {
      const mapped = {};
      for (const detail of err.details || []) {
        if (detail.field) mapped[detail.field] = detail.message;
      }
      setFieldErrors(mapped);
      setFormError(err.message || "Failed to report incident.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? () => {} : onClose}
      title="Report New Incident"
      size="lg"
    >
      {services.length === 0 ? (
        <div className="space-y-4 py-4 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            You need at least one service before logging an incident.
          </p>
          <Link
            to="/services"
            onClick={onClose}
            className="inline-flex rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            Go to Services
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-sm text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="incident-service"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Impacted Service *
            </label>
            <select
              id="incident-service"
              value={form.service}
              onChange={(e) => setForm({ ...form, service: e.target.value })}
              className={inputClass}
              disabled={saving}
            >
              {services.map((svc) => (
                <option key={svc._id} value={svc._id}>
                  {svc.name} ({svc.environment.toUpperCase()})
                </option>
              ))}
            </select>
            {fieldErrors.service ? (
              <p className="mt-1 text-xs text-rose-500">{fieldErrors.service}</p>
            ) : null}
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Severity *
            </span>
            <div className="grid grid-cols-4 gap-2">
              {SEVERITIES.map((sev) => {
                const active = form.severity === sev;
                return (
                  <button
                    key={sev}
                    type="button"
                    disabled={saving}
                    onClick={() => setForm({ ...form, severity: sev })}
                    className={`rounded-lg border px-3 py-2 font-mono text-sm font-semibold transition ${
                      active
                        ? SEVERITY_BTN[sev]
                        : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {sev}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="incident-title"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Incident Title *
            </label>
            <input
              id="incident-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Auth token verification latency spike"
              className={inputClass}
              disabled={saving}
            />
            {fieldErrors.title ? (
              <p className="mt-1 text-xs text-rose-500">{fieldErrors.title}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="incident-desc"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Description *
            </label>
            <textarea
              id="incident-desc"
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Describe symptoms, scope, and affected user flows..."
              className={inputClass}
              disabled={saving}
            />
            {fieldErrors.description ? (
              <p className="mt-1 text-xs text-rose-500">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="incident-assignee"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                Assignee (optional)
              </label>
              <input
                id="incident-assignee"
                type="text"
                value={form.assignee}
                onChange={(e) => setForm({ ...form, assignee: e.target.value })}
                placeholder="e.g., Samiksha"
                className={inputClass}
                disabled={saving}
              />
            </div>

            <div>
              <label
                htmlFor="incident-tags"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                Tags (comma-separated, max 5)
              </label>
              <input
                id="incident-tags"
                type="text"
                value={form.tagsText}
                onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
                placeholder="latency, prod, auth"
                className={inputClass}
                disabled={saving}
              />
              {fieldErrors.tags ? (
                <p className="mt-1 text-xs text-rose-500">{fieldErrors.tags}</p>
              ) : null}
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            The selected service&apos;s runbook steps will be snapshotted into this incident&apos;s checklist automatically.
          </p>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Report Incident
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
