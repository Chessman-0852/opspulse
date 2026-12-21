import { SEVERITY_STYLES } from "../utils/badges.js";

export default function SeverityBadge({ severity }) {
  const classes =
    SEVERITY_STYLES[severity] ||
    "bg-slate-500/15 text-slate-600 ring-1 ring-slate-500/25 dark:text-slate-300";

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${classes}`}
    >
      {severity}
    </span>
  );
}
