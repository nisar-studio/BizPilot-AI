import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  Edit3,
  Package,
  User,
  X,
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

function toDateInputValue(value) {
  if (!value) {
    return "";
  }
  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  return parsed.toISOString().slice(0, 10);
}

function formatLabel(value) {
  if (!value) {
    return "Approval Request";
  }
  return String(value).replace(/_/g, " ");
}

function getProductLabel(product) {
  const name = product.name || product.product_name || "Unnamed Product";
  const meta = [product.sku, product.colour, product.size]
    .filter(Boolean)
    .join(" · ");
  return meta ? `${name} (${meta})` : name;
}

function ApprovalCard({ approval, products, onApprove, onReject }) {
  const details = approval.details || {};
  const isPending = String(approval.status || "").toUpperCase() === "PENDING";

  const [notes, setNotes] = useState(details.owner_notes || "");
  const [isEditing, setIsEditing] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(null);
  const [actionError, setActionError] = useState("");

  const [editForm, setEditForm] = useState({
    edited_product_id: details.product_id ?? "",
    edited_quantity: details.quantity ?? 1,
    edited_delivery_date: toDateInputValue(details.estimated_delivery_date),
    edited_discount: details.discount ?? 0,
    notes: details.owner_notes || "",
  });

  const isSubmitting = submittingAction !== null;

  const stockStatus = String(details.stock_status || "").toUpperCase();
  const hasStockIssue = Boolean(stockStatus) && stockStatus !== "SUFFICIENT";
  const isOutOfStock =
    stockStatus === "OUT_OF_STOCK" || stockStatus === "UNAVAILABLE";
  const isDuplicate = details.is_duplicate === true;
  const deliveryNotFeasible = details.delivery_feasible === false;

  const hasCurrentProductInList = products.some(
    (p) => String(p.id) === String(details.product_id)
  );

  const openEditPanel = () => {
    setActionError("");
    setEditForm({
      edited_product_id: details.product_id ?? (products[0]?.id ?? ""),
      edited_quantity: details.quantity ?? 1,
      edited_delivery_date: toDateInputValue(details.estimated_delivery_date),
      edited_discount: details.discount ?? 0,
      notes,
    });
    setIsEditing(true);
  };

  const handleApprove = async () => {
    if (isSubmitting) return;
    setActionError("");
    setSubmittingAction("approve");
    try {
      await onApprove(approval.id, { notes: notes.trim() });
    } catch (err) {
      setActionError(err?.message || "Failed to approve request.");
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleReject = async () => {
    if (isSubmitting) return;
    setActionError("");
    setSubmittingAction("reject");
    try {
      await onReject(approval.id, { notes: notes.trim() });
    } catch (err) {
      setActionError(err?.message || "Failed to reject request.");
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleEditAndApprove = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setActionError("");
    setSubmittingAction("edit");

    const matchedProduct = products.find(
      (p) => String(p.id) === String(editForm.edited_product_id)
    );
    const resolvedProductId = matchedProduct
      ? matchedProduct.id
      : String(editForm.edited_product_id) === String(details.product_id)
        ? details.product_id
        : editForm.edited_product_id;

    const editPayload = {
      edited_quantity: Number(editForm.edited_quantity),
      edited_product_id: resolvedProductId,
      edited_delivery_date: editForm.edited_delivery_date,
      edited_discount: Number(editForm.edited_discount || 0),
      notes: editForm.notes.trim(),
    };

    try {
      await onApprove(approval.id, editPayload);
      setIsEditing(false);
    } catch (err) {
      setActionError(err?.message || "Failed to update and approve request.");
    } finally {
      setSubmittingAction(null);
    }
  };

  const variantSpecs = [details.colour, details.size].filter(Boolean).join(" / ");

  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {formatLabel(approval.action_type || approval.entity_type)}
          </span>
          {details.order_number ? (
            <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Order #{details.order_number}
            </span>
          ) : null}
          {details.quotation_number ? (
            <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Quote #{details.quotation_number}
            </span>
          ) : null}
          {approval.entity_type && approval.entity_id ? (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {formatLabel(approval.entity_type)} ID: {approval.entity_id}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            <span>Created {formatDate(approval.created_at)}</span>
            {approval.decided_at ? (
              <span>· Decided {formatDate(approval.decided_at)}</span>
            ) : null}
          </div>
          <StatusBadge status={approval.status} />
        </div>
      </div>

      <div className="space-y-5 p-5">
        {/* Risk & Feasibility Banners */}
        {isDuplicate || hasStockIssue || deliveryNotFeasible ? (
          <div className="space-y-2.5">
            {isDuplicate ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-rose-400" />
                <div>
                  <span className="font-semibold">Duplicate Order Alert: </span>
                  <span>
                    {details.duplicate_message ||
                      "A matching recent order was detected for this customer and product."}
                  </span>
                </div>
              </div>
            ) : null}

            {hasStockIssue ? (
              <div
                className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${
                  isOutOfStock
                    ? "border-red-200 bg-red-50 text-red-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200"
                    : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
                }`}
              >
                <AlertTriangle
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    isOutOfStock
                      ? "text-red-600 dark:text-rose-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    Stock Status ({stockStatus.replace(/_/g, " ")}):
                  </span>
                  <span className="tabular-nums">
                    Requested {details.quantity ?? 0} units, available{" "}
                    {details.available_quantity ?? 0} units.
                  </span>
                </div>
              </div>
            ) : null}

            {deliveryNotFeasible ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <span className="font-semibold">Delivery Timeline Risk: </span>
                  <span>
                    Estimated delivery date (
                    {formatDate(details.estimated_delivery_date)}) is marked as
                    not feasible under current inventory/lead-time constraints.
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Core Details + Deterministic INR Pricing */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <User className="h-3.5 w-3.5" />
                  Customer
                </div>
                <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {details.customer_name || "—"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <Package className="h-3.5 w-3.5" />
                  Product & Variant
                </div>
                <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {details.product_name || "—"}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {details.sku ? `SKU: ${details.sku}` : "SKU: —"}
                  {variantSpecs ? ` · ${variantSpecs}` : ""}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Requested Qty
                </span>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {details.quantity ?? "—"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Available Stock
                  </span>
                  {details.stock_status ? (
                    <StatusBadge status={details.stock_status} />
                  ) : null}
                </div>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {details.available_quantity ?? "—"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Est. Delivery Date
                </span>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {formatDate(details.estimated_delivery_date)}
                </p>
                {details.delivery_feasible !== undefined &&
                details.delivery_feasible !== null ? (
                  <p
                    className={`mt-0.5 text-xs font-medium ${
                      details.delivery_feasible
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {details.delivery_feasible
                      ? "Schedule feasible"
                      : "Schedule at risk"}
                  </p>
                ) : null}
              </div>
            </div>

            {details.replenishment_draft ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-500/30 dark:bg-amber-500/10">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                  Replenishment Draft
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-amber-900 dark:text-amber-200">
                  {typeof details.replenishment_draft === "string"
                    ? details.replenishment_draft
                    : JSON.stringify(details.replenishment_draft, null, 2)}
                </p>
              </div>
            ) : null}

            {!isPending && details.owner_notes ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Owner Notes
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                  {details.owner_notes}
                </p>
              </div>
            ) : null}
          </div>

          {/* Deterministic INR Pricing Breakdown */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Pricing Breakdown (INR)
            </h3>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600 dark:text-slate-400">Subtotal</dt>
                <dd className="font-medium text-slate-900 tabular-nums dark:text-slate-100">
                  {formatINR(details.subtotal)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600 dark:text-slate-400">Discount</dt>
                <dd className="font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                  {Number(details.discount) > 0
                    ? `- ${formatINR(details.discount)}`
                    : formatINR(details.discount ?? 0)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600 dark:text-slate-400">GST / Tax</dt>
                <dd className="font-medium text-slate-900 tabular-nums dark:text-slate-100">
                  {formatINR(details.tax)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                <dt className="font-semibold text-slate-900 dark:text-slate-100">Grand Total</dt>
                <dd className="text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {formatINR(details.total)}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {actionError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
            {actionError}
          </div>
        ) : null}

        {/* Owner Action Controls for PENDING Approvals */}
        {isPending ? (
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            {isEditing ? (
              <form
                onSubmit={handleEditAndApprove}
                className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Edit & Approve Order Parameters
                  </h4>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setIsEditing(false)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Product
                    </label>
                    <select
                      value={String(editForm.edited_product_id)}
                      disabled={isSubmitting}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          edited_product_id: e.target.value,
                        }))
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-blue-500/30 dark:disabled:bg-slate-800"
                    >
                      {!hasCurrentProductInList && details.product_id ? (
                        <option value={String(details.product_id)}>
                          {details.product_name || `Product #${details.product_id}`}
                        </option>
                      ) : null}
                      {products.map((product) => (
                        <option key={product.id} value={String(product.id)}>
                          {getProductLabel(product)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      disabled={isSubmitting}
                      value={editForm.edited_quantity}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          edited_quantity: e.target.value,
                        }))
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-blue-500/30 dark:disabled:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Discount (INR)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={isSubmitting}
                      value={editForm.edited_discount}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          edited_discount: e.target.value,
                        }))
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-blue-500/30 dark:disabled:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Delivery Date
                    </label>
                    <input
                      type="date"
                      disabled={isSubmitting}
                      value={editForm.edited_delivery_date}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          edited_delivery_date: e.target.value,
                        }))
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-blue-500/30 dark:disabled:bg-slate-800"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Owner Notes
                    </label>
                    <input
                      type="text"
                      placeholder="Add approval notes or instructions..."
                      disabled={isSubmitting}
                      value={editForm.notes}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          notes: e.target.value,
                        }))
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30 dark:disabled:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setIsEditing(false)}
                    className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    {submittingAction === "edit"
                      ? "Saving & Approving..."
                      : "Save & Approve"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Owner Notes (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Add a decision note for this approval..."
                    disabled={isSubmitting}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/30 dark:disabled:bg-slate-800"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleReject}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                  >
                    <X className="h-4 w-4" />
                    {submittingAction === "reject" ? "Rejecting..." : "Reject"}
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={openEditPanel}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Edit3 className="h-4 w-4" />
                    Edit & Approve
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleApprove}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    {submittingAction === "approve"
                      ? "Approving..."
                      : "Approve"}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export default function Approvals({
  approvals = [],
  products = [],
  loading = false,
  onApprove = async () => {},
  onReject = async () => {},
}) {
  const [activeTab, setActiveTab] = useState("pending");

  const { pendingApprovals, historyApprovals } = useMemo(() => {
    const pending = [];
    const history = [];
    for (const item of approvals) {
      if (String(item?.status || "").toUpperCase() === "PENDING") {
        pending.push(item);
      } else {
        history.push(item);
      }
    }
    return { pendingApprovals: pending, historyApprovals: history };
  }, [approvals]);

  const visibleApprovals =
    activeTab === "pending" ? pendingApprovals : historyApprovals;

  return (
    <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6 py-2">
        {/* Page Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Owner Approvals
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Your intelligent business operations partner. Review inventory
              checks, delivery feasibility, and INR pricing before confirming.
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setActiveTab("pending")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                activeTab === "pending"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              }`}
            >
              <span>Pending</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                  activeTab === "pending"
                    ? "bg-blue-500 text-white"
                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {pendingApprovals.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                activeTab === "history"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              }`}
            >
              <span>History (Approved / Rejected)</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                  activeTab === "history"
                    ? "bg-blue-500 text-white"
                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {historyApprovals.length}
              </span>
            </button>
          </div>
        </header>

        {/* Content */}
        {loading ? (
          <LoadingCard message="Loading approval queue..." />
        ) : visibleApprovals.length === 0 ? (
          activeTab === "pending" ? (
            <EmptyState
              title="No pending approvals"
              description="All order and quotation requests have been reviewed. New items requiring owner sign-off will appear here."
              actionLabel={
                historyApprovals.length > 0 ? "View Approval History" : undefined
              }
              onAction={
                historyApprovals.length > 0
                  ? () => setActiveTab("history")
                  : undefined
              }
            />
          ) : (
            <EmptyState
              title="No approval history yet"
              description="Approved and rejected decisions will be logged here for audit visibility."
              actionLabel={
                pendingApprovals.length > 0 ? "Review Pending Items" : undefined
              }
              onAction={
                pendingApprovals.length > 0
                  ? () => setActiveTab("pending")
                  : undefined
              }
            />
          )
        ) : (
          <div className="space-y-4">
            {visibleApprovals.map((approval) => (
              <ApprovalCard
                key={approval.id}
                approval={approval}
                products={products}
                onApprove={onApprove}
                onReject={onReject}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
