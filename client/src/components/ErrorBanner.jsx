import { AlertTriangle, RefreshCw } from "lucide-react";

export default function ErrorBanner({
  title = "Something went wrong",
  message,
  code,
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500 dark:text-rose-400" />
        <div>
          <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
            {title}
            {code ? (
              <span className="ml-2 rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[11px] font-medium">
                {code}
              </span>
            ) : null}
          </p>
          {message ? (
            <p className="mt-0.5 text-xs text-rose-700/90 dark:text-rose-200/80">
              {message}
            </p>
          ) : null}
        </div>
      </div>

      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-rose-500/35 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 dark:bg-slate-900/60 dark:text-rose-200 dark:hover:bg-rose-500/20"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      ) : null}
    </div>
  );
}
