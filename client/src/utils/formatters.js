export const formatRelativeTime = (dateInput) => {
  if (!dateInput) return "—";
  const date = new Date(dateInput);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export const formatDurationMinutes = (minutes) => {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) {
    return "—";
  }
  const rounded = Math.max(0, Math.round(minutes));
  if (rounded < 60) return `${rounded}m`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
};

export const formatElapsed = (startDate, endDate) => {
  if (!startDate) return "—";
  const endMs = endDate ? new Date(endDate).getTime() : Date.now();
  const minutes = Math.max(0, (endMs - new Date(startDate).getTime()) / 60000);
  return formatDurationMinutes(minutes);
};

export const formatDateTime = (dateInput) => {
  if (!dateInput) return "—";
  return new Date(dateInput).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const isValidHttpUrl = (value) => {
  if (!value || !value.trim()) return true;
  return /^https?:\/\/.+/.test(value.trim());
};
