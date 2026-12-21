export const SEVERITY_STYLES = {
  P1: "bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/30 dark:text-rose-300",
  P2: "bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300",
  P3: "bg-sky-500/15 text-sky-700 ring-1 ring-sky-500/30 dark:text-sky-300",
  P4: "bg-slate-500/15 text-slate-700 ring-1 ring-slate-500/30 dark:text-slate-300",
};

export const INCIDENT_STATUS_STYLES = {
  open: {
    label: "Open",
    classes:
      "bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/30 dark:text-rose-300",
  },
  investigating: {
    label: "Investigating",
    classes:
      "bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300",
  },
  mitigated: {
    label: "Mitigated",
    classes:
      "bg-sky-500/15 text-sky-700 ring-1 ring-sky-500/30 dark:text-sky-300",
  },
  resolved: {
    label: "Resolved",
    classes:
      "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300",
  },
};

export const SERVICE_STATUS_STYLES = {
  operational: {
    label: "Operational",
    dot: "bg-emerald-500 dark:bg-emerald-400",
    classes:
      "bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300",
  },
  degraded: {
    label: "Degraded",
    dot: "bg-amber-500 dark:bg-amber-400",
    classes:
      "bg-amber-500/10 text-amber-700 ring-1 ring-amber-500/25 dark:text-amber-300",
  },
  outage: {
    label: "Outage",
    dot: "bg-rose-500 dark:bg-rose-400",
    classes:
      "bg-rose-500/10 text-rose-700 ring-1 ring-rose-500/25 dark:text-rose-300",
  },
};

export const ENV_STYLES = {
  prod: "bg-slate-200/80 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  staging:
    "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300",
  dev: "bg-slate-100 text-slate-600 dark:bg-slate-800/70 dark:text-slate-400",
};
