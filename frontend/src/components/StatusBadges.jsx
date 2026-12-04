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
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/12 dark:text-emerald-400 dark:border-emerald-500/25",
    dot: "bg-emerald-500 dark:bg-emerald-400",
  },
  amber: {
    badge:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/25",
    dot: "bg-amber-500 dark:bg-amber-400",
  },
  red: {
    badge:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/12 dark:text-rose-400 dark:border-rose-500/25",
    dot: "bg-rose-500 dark:bg-rose-400",
  },
  neutral: {
    badge:
      "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-white/[0.06] dark:text-neutral-300 dark:border-white/[0.1]",
    dot: "bg-neutral-400 dark:bg-neutral-400",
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
    "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-white/[0.06] dark:text-neutral-300 dark:border-white/[0.1]";
  let label = normalized ? normalized.replace(/_/g, " ") : "AI Mode";

  if (isLive) {
    badgeClasses =
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/12 dark:text-emerald-400 dark:border-emerald-500/25";
    label = "Groq Live (GPT-OSS 120B)";
  } else if (isMock) {
    badgeClasses =
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/25";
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
    <div className="flex flex-col items-center justify-center rounded-xl border border-neutral-200/80 bg-white p-10 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
      <Loader2 className="h-7 w-7 animate-spin text-blue-600 dark:text-blue-400" />
      <p className="mt-3 text-sm font-medium text-neutral-600 dark:text-neutral-300">{message}</p>
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-neutral-200/80 bg-white p-10 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 dark:bg-[#151518] dark:text-neutral-400">
        <Inbox className="h-6 w-6" />
      </div>
      {title ? (
        <h3 className="mt-4 text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
          {title}
        </h3>
      ) : null}
      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-neutral-500 dark:text-neutral-400">{description}</p>
      ) : null}
      {actionLabel && typeof onAction === "function" ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center rounded-lg bg-gradient-to-b from-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgba(37,99,235,0.3),inset_0_1px_0_rgba(255,255,255,0.18)] transition hover:from-blue-500 hover:to-indigo-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-[#0E0E10]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
