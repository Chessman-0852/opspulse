import { useState } from "react";
import { Clock, Loader2, MessageSquarePlus } from "lucide-react";
import StatusBadge from "./StatusBadge.jsx";
import { formatDateTime } from "../utils/formatters.js";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";

export default function TimelineFeed({
  timeline = [],
  currentStatus,
  onAddUpdate,
}) {
  const [message, setMessage] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!message.trim()) {
      setError("Enter a triage update message.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        message: message.trim(),
        authorName: authorName.trim() || "Responder",
      };
      if (status && status !== currentStatus) {
        payload.status = status;
      }
      await onAddUpdate(payload);
      setMessage("");
      setStatus("");
    } catch (err) {
      setError(err.message || "Failed to post timeline update.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center gap-2">
        <Clock className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Triage Timeline ({timeline.length})
        </h2>
      </div>

      {timeline.length === 0 ? (
        <p className="mb-5 rounded-lg border border-dashed border-slate-300 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No triage updates yet — log the first investigation note below.
        </p>
      ) : (
        <ol className="relative mb-6 space-y-4 border-l border-slate-200 pl-5 dark:border-slate-800">
          {timeline.map((entry, idx) => (
            <li key={entry._id || idx} className="relative">
              <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-cyan-500 ring-4 ring-white dark:ring-slate-900" />
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono">
                  {formatDateTime(entry.createdAt)}
                </span>
                <span>·</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {entry.authorName || "Responder"}
                </span>
                {entry.statusChangedTo ? (
                  <StatusBadge status={entry.statusChangedTo} />
                ) : null}
              </div>
              <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                {entry.message}
              </p>
            </li>
          ))}
        </ol>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40"
        noValidate
      >
        <label
          htmlFor="timeline-message"
          className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
        >
          Add Triage Update
        </label>
        <textarea
          id="timeline-message"
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Document investigation findings, commands run, or mitigation notes..."
          className={inputClass}
          disabled={submitting}
        />

        {error ? (
          <p role="alert" className="text-xs text-rose-500">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Your name (optional)"
              aria-label="Responder name"
              className="w-40 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              disabled={submitting}
            />
            <select
              aria-label="Optional status transition"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              disabled={submitting}
            >
              <option value="">Keep status ({currentStatus})</option>
              <option value="open">→ Open</option>
              <option value="investigating">→ Investigating</option>
              <option value="mitigated">→ Mitigated</option>
              <option value="resolved">→ Resolved</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <MessageSquarePlus className="h-3.5 w-3.5" />
            )}
            Post Update
          </button>
        </div>
      </form>
    </section>
  );
}
