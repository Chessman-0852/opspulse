import {
  INCIDENT_STATUS_STYLES,
  SERVICE_STATUS_STYLES,
} from "../utils/badges.js";

export default function StatusBadge({ status, kind = "incident" }) {
  if (kind === "service") {
    const config = SERVICE_STATUS_STYLES[status] || {
      label: status,
      dot: "bg-slate-400",
      classes: "bg-slate-500/10 text-slate-600 ring-1 ring-slate-500/20 dark:text-slate-300",
    };
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${config.classes}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
        {config.label}
      </span>
    );
  }

  const config = INCIDENT_STATUS_STYLES[status] || {
    label: status,
    classes: "bg-slate-500/15 text-slate-600 ring-1 ring-slate-500/25 dark:text-slate-300",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${config.classes}`}
    >
      {config.label}
    </span>
  );
}
