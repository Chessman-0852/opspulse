import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    classes:
      "border-emerald-500/30 bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100",
    iconColor: "text-emerald-500 dark:text-emerald-400",
  },
  error: {
    icon: XCircle,
    classes:
      "border-rose-500/40 bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100",
    iconColor: "text-rose-500 dark:text-rose-400",
  },
  warning: {
    icon: AlertTriangle,
    classes:
      "border-amber-500/40 bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100",
    iconColor: "text-amber-500 dark:text-amber-400",
  },
  info: {
    icon: Info,
    classes:
      "border-cyan-500/30 bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100",
    iconColor: "text-cyan-500 dark:text-cyan-400",
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (type, message, title = "", duration = 4000) => {
      idRef.current += 1;
      const id = idRef.current;
      setToasts((prev) => [...prev, { id, type, title, message }]);
      if (duration > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
      return id;
    },
    [dismissToast]
  );

  const toast = useMemo(
    () => ({
      success: (message, title = "") => pushToast("success", message, title),
      error: (message, title = "") => pushToast("error", message, title, 5500),
      warning: (message, title = "") =>
        pushToast("warning", message, title, 5000),
      info: (message, title = "") => pushToast("info", message, title),
      dismiss: dismissToast,
    }),
    [pushToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((item) => {
          const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${style.classes}`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconColor}`} />
              <div className="min-w-0 flex-1">
                {item.title ? (
                  <p className="text-sm font-semibold">{item.title}</p>
                ) : null}
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {item.message}
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(item.id)}
                className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
};
