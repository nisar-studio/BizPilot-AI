import { Fragment, useState } from "react";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Send,
} from "lucide-react";
import { EmptyState, LoadingCard, StatusBadge } from "../components/StatusBadges";

function formatINR(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const num = Number(value);
  if (Number.isNaN(num)) {
    return "—";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

function formatDate(value) {
  if (!value) {
    return "—";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return String(value);
  }
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getSendHint(status) {
  const normalized = String(status || "").toUpperCase();
  if (normalized === "PENDING_APPROVAL") {
    return {
      text: "Awaiting owner approval before sending",
      tone: "text-amber-700",
    };
  }
  if (normalized === "SENT") {
    return {
      text: "Already sent to customer",
      tone: "text-slate-500",
    };
  }
  if (normalized === "ACCEPTED") {
    return {
      text: "Accepted by customer",
      tone: "text-emerald-700",
    };
  }
  if (normalized === "REJECTED") {
    return {
      text: "Rejected — cannot be sent",
      tone: "text-red-600",
    };
  }
  if (normalized === "APPROVED") {
    return {
      text: "Approved and ready to send",
      tone: "text-emerald-700",
    };
  }
  return {
    text: "Available only after approval",
    tone: "text-slate-500",
  };
}

export default function Quotations({
  quotations = [],
  loading = false,
  onSendDemo = async () => {},
  onDownloadPdf = async () => {},
}) {
  const [expandedId, setExpandedId] = useState(null);
  const [busyActions, setBusyActions] = useState({});
  const [actionError, setActionError] = useState("");

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleDownloadPdf = async (quotation) => {
    const key = `pdf-${quotation.id}`;
    if (busyActions[key]) return;
    setActionError("");
    setBusyActions((prev) => ({ ...prev, [key]: true }));
    try {
      await onDownloadPdf(quotation.id, quotation.quotation_number);
    } catch (err) {
      setActionError(
        err?.message ||
          `Failed to download PDF for ${quotation.quotation_number || quotation.id}.`
      );
    } finally {
      setBusyActions((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleSendDemo = async (quotation) => {
    const key = `send-${quotation.id}`;
    if (busyActions[key] || String(quotation.status || "").toUpperCase() !== "APPROVED") {
      return;
    }
    setActionError("");
    setBusyActions((prev) => ({ ...prev, [key]: true }));
    try {
      await onSendDemo(quotation.id);
    } catch (err) {
      setActionError(
        err?.message ||
          `Failed to send quotation ${quotation.quotation_number || quotation.id}.`
      );
    } finally {
      setBusyActions((prev) => ({ ...prev, [key]: false }));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Page Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Quotations
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Your intelligent business operations partner. Preview INR
              quotations, export PDFs, and dispatch approved quotes.
            </p>
          </div>
          {!loading && quotations.length > 0 ? (
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-sm">
              <FileText className="h-4 w-4 text-blue-600" />
              <span>
                {quotations.length}{" "}
                {quotations.length === 1 ? "Quotation" : "Quotations"}
              </span>
            </div>
          ) : null}
        </header>

        {actionError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {actionError}
          </div>
        ) : null}

        {loading ? (
          <LoadingCard message="Loading quotations..." />
        ) : quotations.length === 0 ? (
          <EmptyState
            title="No quotations found"
            description="Customer quotations generated from orders will appear here with INR tax breakdowns and PDF export."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Quotation</th>
                    <th className="px-4 py-3.5">Customer</th>
                    <th className="px-4 py-3.5">Grand Total</th>
                    <th className="px-4 py-3.5">Valid Until</th>
                    <th className="px-4 py-3.5">Est. Delivery</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {quotations.map((quotation) => {
                    const isExpanded = expandedId === quotation.id;
                    const normalizedStatus = String(
                      quotation.status || ""
                    ).toUpperCase();
                    const isApproved = normalizedStatus === "APPROVED";
                    const isDownloading = Boolean(
                      busyActions[`pdf-${quotation.id}`]
                    );
                    const isSending = Boolean(
                      busyActions[`send-${quotation.id}`]
                    );
                    const sendHint = getSendHint(quotation.status);

                    return (
                      <Fragment key={quotation.id}>
                        <tr
                          className={`transition-colors hover:bg-slate-50/70 ${
                            isExpanded ? "bg-slate-50/70" : ""
                          }`}
                        >
                          <td className="px-4 py-4 align-top">
                            <div className="font-semibold text-slate-900">
                              {quotation.quotation_number || `#${quotation.id}`}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {quotation.order_number
                                ? `Order #${quotation.order_number}`
                                : quotation.order_id
                                  ? `Order ID: ${quotation.order_id}`
                                  : "—"}
                            </div>
                          </td>

                          <td className="px-4 py-4 align-top">
                            <div className="font-medium text-slate-900">
                              {quotation.customer_name || "—"}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              Created {formatDate(quotation.created_at)}
                            </div>
                          </td>

                          <td className="px-4 py-4 align-top font-semibold text-slate-900 whitespace-nowrap">
                            {formatINR(quotation.total)}
                          </td>

                          <td className="px-4 py-4 align-top text-slate-700 whitespace-nowrap">
                            {formatDate(quotation.valid_until)}
                          </td>

                          <td className="px-4 py-4 align-top whitespace-nowrap">
                            <div className="text-slate-700">
                              {formatDate(quotation.estimated_delivery_date)}
                            </div>
                            <span className="text-xs text-slate-500">
                              Estimate
                            </span>
                          </td>

                          <td className="px-4 py-4 align-top">
                            <div className="flex flex-col items-start gap-1">
                              <StatusBadge status={quotation.status} />
                              {quotation.order_status ? (
                                <span className="text-xs text-slate-500">
                                  Order:{" "}
                                  {String(quotation.order_status).replace(
                                    /_/g,
                                    " "
                                  )}
                                </span>
                              ) : null}
                            </div>
                          </td>

                          <td className="px-4 py-4 align-top text-right">
                            <div className="flex flex-col items-end gap-1.5">
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(quotation.id)}
                                  aria-expanded={isExpanded}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                                >
                                  {isExpanded ? (
                                    <>
                                      <ChevronUp className="h-3.5 w-3.5" />
                                      Hide Preview
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown className="h-3.5 w-3.5" />
                                      Preview
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  disabled={isDownloading}
                                  onClick={() => handleDownloadPdf(quotation)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  {isDownloading
                                    ? "Downloading..."
                                    : "Download PDF"}
                                </button>

                                <button
                                  type="button"
                                  disabled={!isApproved || isSending}
                                  onClick={() => handleSendDemo(quotation)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                                >
                                  <Send className="h-3.5 w-3.5" />
                                  {isSending
                                    ? "Sending..."
                                    : "Send Quotation (Demo)"}
                                </button>
                              </div>
                              <span className={`text-xs ${sendHint.tone}`}>
                                {sendHint.text}
                              </span>
                            </div>
                          </td>
                        </tr>

                        {isExpanded ? (
                          <tr className="bg-slate-50/80">
                            <td colSpan={7} className="px-4 py-5 sm:px-6">
                              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                {/* Document Header */}
                                <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
                                  <div className="flex items-start gap-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                                      <Building2 className="h-5 w-5" />
                                    </div>
                                    <div>
                                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                                        Official Quotation Preview
                                      </p>
                                      <h3 className="text-lg font-bold text-slate-900">
                                        Kaveri Vastra Retail
                                      </h3>
                                      <p className="text-xs text-slate-500">
                                        Quotation Number:{" "}
                                        <span className="font-medium text-slate-700">
                                          {quotation.quotation_number ||
                                            `#${quotation.id}`}
                                        </span>
                                        {quotation.order_number
                                          ? ` · Order #${quotation.order_number}`
                                          : ""}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2.5">
                                    <StatusBadge status={quotation.status} />
                                  </div>
                                </div>

                                {/* Preview Metadata & Pricing */}
                                <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3">
                                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2">
                                    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                                      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                        Customer
                                      </span>
                                      <p className="mt-1 text-sm font-semibold text-slate-900">
                                        {quotation.customer_name || "—"}
                                      </p>
                                    </div>

                                    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                                      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                        Valid Until
                                      </span>
                                      <p className="mt-1 text-sm font-semibold text-slate-900">
                                        {formatDate(quotation.valid_until)}
                                      </p>
                                    </div>

                                    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                                      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                        Estimated Delivery (Estimate)
                                      </span>
                                      <p className="mt-1 text-sm font-semibold text-slate-900">
                                        {formatDate(
                                          quotation.estimated_delivery_date
                                        )}
                                      </p>
                                    </div>

                                    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                                      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                        Issued On
                                      </span>
                                      <p className="mt-1 text-sm font-semibold text-slate-900">
                                        {formatDate(quotation.created_at)}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                      Quotation Summary (INR)
                                    </h4>
                                    <dl className="mt-3 space-y-2 text-sm">
                                      <div className="flex items-center justify-between gap-2">
                                        <dt className="text-slate-600">
                                          Subtotal
                                        </dt>
                                        <dd className="font-medium text-slate-900">
                                          {formatINR(quotation.subtotal)}
                                        </dd>
                                      </div>
                                      <div className="flex items-center justify-between gap-2">
                                        <dt className="text-slate-600">
                                          Discount
                                        </dt>
                                        <dd className="font-medium text-emerald-700">
                                          {Number(quotation.discount) > 0
                                            ? `- ${formatINR(quotation.discount)}`
                                            : formatINR(
                                                quotation.discount ?? 0
                                              )}
                                        </dd>
                                      </div>
                                      <div className="flex items-center justify-between gap-2">
                                        <dt className="text-slate-600">
                                          GST / Tax
                                        </dt>
                                        <dd className="font-medium text-slate-900">
                                          {formatINR(quotation.tax)}
                                        </dd>
                                      </div>
                                      <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2">
                                        <dt className="font-semibold text-slate-900">
                                          Grand Total (INR)
                                        </dt>
                                        <dd className="text-base font-bold text-slate-900">
                                          {formatINR(quotation.total)}
                                        </dd>
                                      </div>
                                    </dl>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
