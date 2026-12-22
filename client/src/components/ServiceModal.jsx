import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import Modal from "./Modal.jsx";
import { isValidHttpUrl } from "../utils/formatters.js";

const EMPTY_FORM = {
  name: "",
  environment: "prod",
  status: "operational",
  repoUrl: "",
  dependsOn: [],
  runbookSteps: [],
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";

export default function ServiceModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
  allServices = [],
}) {
  const isEditing = Boolean(initialData?._id);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [cyclePath, setCyclePath] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setForm({
        name: initialData.name || "",
        environment: initialData.environment || "prod",
        status: initialData.status || "operational",
        repoUrl: initialData.repoUrl || "",
        dependsOn: (initialData.dependsOn || []).map((dep) =>
          String(dep?._id ?? dep)
        ),
        runbookSteps: (initialData.runbookSteps || []).map((step) => ({
          title: step.title || "",
          commandHint: step.commandHint || "",
        })),
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setFieldErrors({});
    setFormError(null);
    setCyclePath([]);
  }, [isOpen, initialData]);

  const availableDeps = allServices.filter(
    (svc) => !isEditing || String(svc._id) !== String(initialData._id)
  );

  const toggleDependency = (depId) => {
    const key = String(depId);
    setForm((prev) => {
      const exists = prev.dependsOn.includes(key);
      return {
        ...prev,
        dependsOn: exists
          ? prev.dependsOn.filter((id) => id !== key)
          : [...prev.dependsOn, key],
      };
    });
    setCyclePath([]);
    setFormError(null);
  };

  const addRunbookStep = () => {
    if (form.runbookSteps.length >= 20) return;
    setForm((prev) => ({
      ...prev,
      runbookSteps: [...prev.runbookSteps, { title: "", commandHint: "" }],
    }));
  };

  const updateRunbookStep = (index, key, value) => {
    setForm((prev) => ({
      ...prev,
      runbookSteps: prev.runbookSteps.map((step, i) =>
        i === index ? { ...step, [key]: value } : step
      ),
    }));
  };

  const removeRunbookStep = (index) => {
    setForm((prev) => ({
      ...prev,
      runbookSteps: prev.runbookSteps.filter((_, i) => i !== index),
    }));
  };

  const moveRunbookStep = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= form.runbookSteps.length) return;
    setForm((prev) => {
      const next = [...prev.runbookSteps];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, runbookSteps: next };
    });
  };

  const validateClient = () => {
    const errs = {};
    const trimmedName = form.name.trim();
    if (trimmedName.length < 2) {
      errs.name = "Service name must be at least 2 characters.";
    } else if (trimmedName.length > 80) {
      errs.name = "Service name must be at most 80 characters.";
    }
    if (!isValidHttpUrl(form.repoUrl)) {
      errs.repoUrl = "Repository URL must start with http:// or https://.";
    }
    const invalidStep = form.runbookSteps.findIndex(
      (step) => !step.title.trim()
    );
    if (invalidStep !== -1) {
      errs.runbookSteps = `Runbook step ${invalidStep + 1} requires a title.`;
    }
    return errs;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError(null);
    setCyclePath([]);

    const clientErrs = validateClient();
    if (Object.keys(clientErrs).length > 0) {
      setFieldErrors(clientErrs);
      return;
    }

    setFieldErrors({});
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      environment: form.environment,
      status: form.status,
      repoUrl: form.repoUrl.trim(),
      dependsOn: form.dependsOn,
      runbookSteps: form.runbookSteps.map((step) => ({
        title: step.title.trim(),
        commandHint: step.commandHint.trim(),
      })),
    };

    try {
      await onSave(payload);
      onClose();
    } catch (err) {
      const mapped = {};
      for (const detail of err.details || []) {
        if (detail.field) {
          mapped[detail.field] = detail.message;
        }
      }
      setFieldErrors(mapped);

      if (err.code === "CIRCULAR_DEPENDENCY") {
        const path = err.details?.[0]?.path || [];
        setCyclePath(Array.isArray(path) ? path : []);
      }

      setFormError(err.message || "Failed to save service.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? () => {} : onClose}
      title={isEditing ? `Edit Service: ${initialData.name}` : "Add New Service"}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-sm text-rose-800 dark:text-rose-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
              <div className="space-y-1">
                <p className="font-medium">{formError}</p>
                {cyclePath.length > 0 ? (
                  <p className="rounded-md bg-rose-500/15 px-2.5 py-1.5 font-mono text-xs text-rose-900 dark:text-rose-100">
                    Cycle: {cyclePath.join(" → ")}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="service-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Service Name *
            </label>
            <input
              id="service-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Auth Service"
              className={inputClass}
              disabled={saving}
            />
            {fieldErrors.name ? (
              <p className="mt-1 text-xs text-rose-500">{fieldErrors.name}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="service-env"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Environment *
            </label>
            <select
              id="service-env"
              value={form.environment}
              onChange={(e) =>
                setForm({ ...form, environment: e.target.value })
              }
              className={inputClass}
              disabled={saving}
            >
              <option value="prod">prod</option>
              <option value="staging">staging</option>
              <option value="dev">dev</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="service-status"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Health Status
            </label>
            <select
              id="service-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={inputClass}
              disabled={saving}
            >
              <option value="operational">Operational</option>
              <option value="degraded">Degraded</option>
              <option value="outage">Outage</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="service-repo"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Repository / Runbook URL (optional)
            </label>
            <input
              id="service-repo"
              type="url"
              value={form.repoUrl}
              onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
              placeholder="https://github.com/org/service-repo"
              className={inputClass}
              disabled={saving}
            />
            {fieldErrors.repoUrl ? (
              <p className="mt-1 text-xs text-rose-500">{fieldErrors.repoUrl}</p>
            ) : null}
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Upstream Dependencies (dependsOn)
          </span>
          {availableDeps.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No other services exist yet to link as dependencies.
            </p>
          ) : (
            <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-800/50">
              {availableDeps.map((svc) => {
                const checked = form.dependsOn.includes(String(svc._id));
                return (
                  <label
                    key={svc._id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-sm transition ${
                      checked
                        ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDependency(svc._id)}
                      className="h-4 w-4 rounded border-slate-300 text-cyan-500 focus:ring-cyan-500"
                      disabled={saving}
                    />
                    <span className="truncate font-medium">{svc.name}</span>
                    <span className="ml-auto rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-400">
                      {svc.environment}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
          {fieldErrors.dependsOn ? (
            <p className="mt-1 text-xs text-rose-500">{fieldErrors.dependsOn}</p>
          ) : null}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Runbook Steps ({form.runbookSteps.length}/20)
            </span>
            <button
              type="button"
              onClick={addRunbookStep}
              disabled={saving || form.runbookSteps.length >= 20}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-cyan-600 transition hover:bg-cyan-500/10 disabled:opacity-50 dark:text-cyan-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Step
            </button>
          </div>

          {form.runbookSteps.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Optional: define reusable triage steps that auto-clone onto new incidents.
            </p>
          ) : (
            <div className="space-y-2.5">
              {form.runbookSteps.map((step, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50"
                >
                  <div className="flex items-start gap-2">
                    <div className="flex-1 space-y-2">
                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) =>
                          updateRunbookStep(index, "title", e.target.value)
                        }
                        placeholder={`Step ${index + 1} title (e.g., Check pod CPU)`}
                        aria-label={`Runbook step ${index + 1} title`}
                        className={inputClass}
                        disabled={saving}
                      />
                      <input
                        type="text"
                        value={step.commandHint}
                        onChange={(e) =>
                          updateRunbookStep(index, "commandHint", e.target.value)
                        }
                        placeholder="Optional command hint (e.g., kubectl top pods)"
                        aria-label={`Runbook step ${index + 1} command hint`}
                        className={`${inputClass} font-mono text-xs`}
                        disabled={saving}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        aria-label={`Move step ${index + 1} up`}
                        onClick={() => moveRunbookStep(index, -1)}
                        disabled={saving || index === 0}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move step ${index + 1} down`}
                        onClick={() => moveRunbookStep(index, 1)}
                        disabled={saving || index === form.runbookSteps.length - 1}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove step ${index + 1}`}
                        onClick={() => removeRunbookStep(index)}
                        disabled={saving}
                        className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {fieldErrors.runbookSteps ? (
            <p className="mt-1 text-xs text-rose-500">
              {fieldErrors.runbookSteps}
            </p>
          ) : null}
        </div>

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
            {isEditing ? "Save Changes" : "Create Service"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
