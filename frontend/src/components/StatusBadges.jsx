import { AlertTriangle, Inbox, Loader2, Sparkles } from "lucide-react";

const GREEN_STATUSES = new Set([
  "IN_STOCK",
  "SUFFICIENT",
  "APPROVED",
  "CONFIRMED",
  "DISPATCHED",
  "ACCEPTED",
]);

const AMBER_STATUSES = new Set([
  "LOW_STOCK",
  "INSUFFICIENT",
  "PENDING",
  "PENDING_APPROVAL",
  "QUOTATION_SENT",
  "SENT",
]);

const RED_STATUSES = new Set([
  "OUT_OF_STOCK",
  "UNAVAILABLE",
  "REJECTED",
  "CANCELLED",
]);

const VARIANT_CLASSES = {
  green: {
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    dot: "bg-emerald-500 dark:bg-emerald-400",
  },
  amber: {
    badge:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    dot: "bg-amber-500 dark:bg-amber-400",
  },
  red: {
    badge:
      "bg-red-50 text-red-700 border-red-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    dot: "bg-red-500 dark:bg-rose-400",
  },
  neutral: {
    badge:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    dot: "bg-slate-400 dark:bg-slate-400",
  },
};

export function StatusBadge({ status }) {
  const normalized = String(status || "UNKNOWN").trim().toUpperCase();
  const label = normalized.replace(/_/g, " ");

  let variant = "neutral";
  if (GREEN_STATUSES.has(normalized)) {
    variant = "green";
  } else if (AMBER_STATUSES.has(normalized)) {
    variant = "amber";
  } else if (RED_STATUSES.has(normalized)) {
    variant = "red";
  }

  const styles = VARIANT_CLASSES[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
      {label}
    </span>
  );
}

export function AiModeBadge({ mode, warning }) {
  const normalized = String(mode || "").trim().toUpperCase();
  const isLive = normalized === "GROQ_LIVE";
  const isMock = normalized === "MOCK_DEMO";

  let badgeClasses =
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  let label = normalized ? normalized.replace(/_/g, " ") : "AI Mode";

  if (isLive) {
    badgeClasses =
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30";
    label = "Groq Live (GPT-OSS 120B)";
  } else if (isMock) {
    badgeClasses =
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
    label = "Demo Mode (Mock AI)";
  }

  return (
    <div className="inline-flex flex-col items-start">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap ${badgeClasses}`}
      >
        {isMock ? (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
        )}
        {label}
      </span>
      {warning ? (
        <span className="mt-1 text-xs text-amber-700 dark:text-amber-300">{warning}</span>
      ) : null}
    </div>
  );
}

export function LoadingCard({ message = "Loading..." }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
      <Loader2 className="h-7 w-7 animate-spin text-blue-600 dark:text-blue-400" />
      <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">{message}</p>
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <Inbox className="h-6 w-6" />
      </div>
      {title ? (
        <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      ) : null}
      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">{description}</p>
      ) : null}
      {actionLabel && typeof onAction === "function" ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
