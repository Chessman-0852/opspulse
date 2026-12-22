import { useState } from "react";
import { Check, Copy, ListChecks, Loader2, Terminal } from "lucide-react";
import { useToast } from "../context/ToastContext.jsx";
import { formatDateTime } from "../utils/formatters.js";

export default function RunbookChecklist({ checklist = [], onToggle }) {
  const toast = useToast();
  const [pendingId, setPendingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const total = checklist.length;
  const doneCount = checklist.filter((step) => step.done).length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const handleToggle = async (step) => {
    setPendingId(step._id);
    try {
      await onToggle(step._id, !step.done);
    } finally {
      setPendingId(null);
    }
  };

  const handleCopy = async (step) => {
    try {
      await navigator.clipboard.writeText(step.commandHint);
      setCopiedId(step._id);
      toast.success("Command copied to clipboard");
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error("Unable to copy command to clipboard");
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Runbook Checklist
          </h2>
        </div>

        {total > 0 ? (
          <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300">
            {doneCount} / {total} ({pct}%)
          </span>
        ) : null}
      </div>

      {total > 0 ? (
        <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}

      {total === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No runbook steps were snapshotted when this incident was created.
        </p>
      ) : (
        <ul className="space-y-3">
          {checklist.map((step) => {
            const busy = pendingId === step._id;
            return (
              <li
                key={step._id}
                className={`rounded-lg border p-3.5 transition ${
                  step.done
                    ? "border-emerald-500/25 bg-emerald-500/5"
                    : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
                    ) : (
                      <input
                        type="checkbox"
                        checked={Boolean(step.done)}
                        onChange={() => handleToggle(step)}
                        aria-label={`Mark runbook step "${step.title}" as ${
                          step.done ? "incomplete" : "complete"
                        }`}
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 text-emerald-500 focus:ring-cyan-500"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        step.done
                          ? "text-slate-500 line-through dark:text-slate-400"
                          : "text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {step.title}
                    </p>

                    {step.commandHint ? (
                      <div className="mt-2 flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950">
                        <Terminal className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs text-cyan-700 dark:text-cyan-300">
                          {step.commandHint}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(step)}
                          aria-label={`Copy command for ${step.title}`}
                          className="shrink-0 rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          {copiedId === step._id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    ) : null}

                    {step.done && step.completedAt ? (
                      <p className="mt-1.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                        Completed {formatDateTime(step.completedAt)}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
