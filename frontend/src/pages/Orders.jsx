import React, { useMemo, useState } from "react";
import {
  ShoppingCart,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Truck,
  MessageSquare,
  Calendar,
  AlertCircle,
  Loader2,
} from "lucide-react";

const STATUS_FILTERS = [
  { key: "ALL", label: "All" },
  { key: "PENDING_APPROVAL", label: "Pending Approval" },
  { key: "APPROVED", label: "Approved" },
  { key: "QUOTATION_SENT", label: "Quotation Sent" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "DISPATCHED", label: "Dispatched" },
  { key: "REJECTED", label: "Rejected" },
];

const STATUS_META = {
  PENDING_APPROVAL: {
    label: "Pending Approval",
    pillClass:
      "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30",
  },
  APPROVED: {
    label: "Approved",
    pillClass:
      "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30",
  },
  QUOTATION_SENT: {
    label: "Quotation Sent",
    pillClass:
      "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30",
  },
  CONFIRMED: {
    label: "Confirmed",
    pillClass:
      "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30",
  },
  DISPATCHED: {
    label: "Dispatched",
    pillClass:
      "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/40",
  },
  REJECTED: {
    label: "Rejected",
    pillClass:
      "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30",
  },
};

function formatINR(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getItemsSummary(items) {
  if (!Array.isArray(items) || items.length === 0) return "No items";
  const first = items[0]?.product_name || items[0]?.sku || "Item";
  if (items.length === 1) return first;
  return `${first} + ${items.length - 1} more`;
}

export default function Orders({
  orders = [],
  loading = false,
  onCustomerConfirm = async () => {},
  onDispatch = async () => {},
}) {
  const safeOrders = useMemo(
    () => (Array.isArray(orders) ? orders : []),
    [orders]
  );

  const [activeStatus, setActiveStatus] = useState("ALL");
  const [expandedOrderIds, setExpandedOrderIds] = useState(() => new Set());
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [actionError, setActionError] = useState("");

  const statusCounts = useMemo(() => {
    const counts = { ALL: safeOrders.length };
    safeOrders.forEach((order) => {
      const s = order?.status;
      if (s) {
        counts[s] = (counts[s] || 0) + 1;
      }
    });
    return counts;
  }, [safeOrders]);

  const filteredOrders = useMemo(() => {
    if (activeStatus === "ALL") return safeOrders;
    return safeOrders.filter((order) => order?.status === activeStatus);
  }, [safeOrders, activeStatus]);

  const toggleExpand = (orderId) => {
    setExpandedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  };

  const handleCustomerConfirm = async (e, orderId) => {
    e.stopPropagation();
    setActionError("");
    try {
      setActionLoadingId(orderId);
      await onCustomerConfirm(orderId);
    } catch (err) {
      setActionError(err?.message || "Failed to confirm customer acceptance.");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDispatch = async (e, orderId) => {
    e.stopPropagation();
    setActionError("");
    try {
      setActionLoadingId(orderId);
      await onDispatch(orderId);
    } catch (err) {
      setActionError(err?.message || "Failed to dispatch order.");
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-7xl space-y-6 py-2">
        {/* Page Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Orders
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Monitor order lifecycle from quotation acceptance through dispatch.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-sm tabular-nums dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            Total Orders:{" "}
            <span className="font-bold text-slate-900 dark:text-slate-100">{safeOrders.length}</span>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter orders by status">
            {STATUS_FILTERS.map((filter) => {
              const isSelected = activeStatus === filter.key;
              const count = statusCounts[filter.key] || 0;
              return (
                <button
                  key={filter.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveStatus(filter.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                  }`}
                >
                  <span>{filter.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[11px] font-semibold tabular-nums ${
                      isSelected
                        ? "bg-blue-500 text-white"
                        : "bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Error Banner */}
        {actionError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError("")}
              className="text-xs font-semibold underline hover:text-red-900 dark:hover:text-rose-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Orders Table Card */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-slate-500 dark:text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600 dark:text-blue-400" />
              <p className="text-sm font-medium">Loading orders...</p>
            </div>
          ) : safeOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <ShoppingCart className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                No orders yet
              </h2>
              <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                Orders generated from customer inquiries and AI Copilot quotations will appear here.
              </p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <ShoppingCart className="h-8 w-8 text-slate-400 dark:text-slate-500" />
              <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                No orders in this status
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Select another status pill or view all orders.
              </p>
              <button
                type="button"
                onClick={() => setActiveStatus("ALL")}
                className="mt-4 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Show All Orders
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="w-10 px-3 py-3.5">
                      <span className="sr-only">Expand</span>
                    </th>
                    <th scope="col" className="px-4 py-3.5">Order Number</th>
                    <th scope="col" className="px-4 py-3.5">Customer</th>
                    <th scope="col" className="px-4 py-3.5">Items</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Quantity</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Total (INR)</th>
                    <th scope="col" className="px-4 py-3.5">Status</th>
                    <th scope="col" className="px-4 py-3.5">Order Date</th>
                    <th scope="col" className="px-4 py-3.5">Estimate</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                  {filteredOrders.map((order) => {
                    const orderKey = order.id ?? order.order_number;
                    const isExpanded = expandedOrderIds.has(orderKey);
                    const isBusy = actionLoadingId === order.id;
                    const canCustomerConfirm =
                      order.status === "QUOTATION_SENT" ||
                      (order.status === "APPROVED" &&
                        order.quotation_status === "SENT");
                    const items = Array.isArray(order?.items) ? order.items : [];
                    const statusInfo = STATUS_META[order?.status] || {
                      label: order?.status || "Unknown",
                      pillClass:
                        "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
                    };

                    return (
                      <React.Fragment key={orderKey}>
                        <tr
                          onClick={() => toggleExpand(orderKey)}
                          className="cursor-pointer transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-3 py-3.5 text-slate-400 dark:text-slate-500">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleExpand(orderKey);
                              }}
                              aria-expanded={isExpanded}
                              aria-label={`Toggle details for order ${order.order_number}`}
                              className="rounded p-1 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </button>
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                            {order.order_number || `#${order.id}`}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                            {order.customer_name || "—"}
                          </td>

                          <td className="max-w-[220px] truncate px-4 py-3.5 text-slate-700 dark:text-slate-300" title={getItemsSummary(items)}>
                            {getItemsSummary(items)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium text-slate-900 tabular-nums dark:text-slate-100">
                            {order.total_quantity ?? 0}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                            {formatINR(order.total_amount)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusInfo.pillClass}`}
                            >
                              {statusInfo.label}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 text-slate-600 dark:text-slate-400">
                            {formatDate(order.created_at)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 text-slate-600 dark:text-slate-400">
                            {formatDate(order.estimated_delivery_date)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            {canCustomerConfirm && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={(e) => handleCustomerConfirm(e, order.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-60"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                )}
                                Simulate Customer Accept
                              </button>
                            )}

                            {order.status === "CONFIRMED" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={(e) => handleDispatch(e, order.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-60"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Truck className="h-3.5 w-3.5" />
                                )}
                                Dispatch Order
                              </button>
                            )}

                            {!canCustomerConfirm &&
                              order.status !== "CONFIRMED" && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleExpand(orderKey);
                                  }}
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                                >
                                  {isExpanded ? "Hide Details" : "View Details"}
                                </button>
                              )}
                          </td>
                        </tr>

                        {/* Expandable Order Details */}
                        {isExpanded && (
                          <tr className="bg-slate-50/70 dark:bg-slate-950/60">
                            <td colSpan={10} className="px-6 py-4">
                              <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                                  {/* Source Message */}
                                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
                                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                      <MessageSquare className="h-3.5 w-3.5" />
                                      Source Message
                                    </div>
                                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                                      {order.source_message || "No source message recorded."}
                                    </p>
                                  </div>

                                  {/* Delivery Schedule */}
                                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                      <Calendar className="h-3.5 w-3.5" />
                                      Delivery Timeline
                                    </div>
                                    <dl className="mt-2.5 space-y-2 text-xs">
                                      <div className="flex items-center justify-between">
                                        <dt className="text-slate-500 dark:text-slate-400">Order Date</dt>
                                        <dd className="font-medium text-slate-900 dark:text-slate-100">
                                          {formatDate(order.created_at)}
                                        </dd>
                                      </div>
                                      <div className="flex items-center justify-between">
                                        <dt className="text-slate-500 dark:text-slate-400">Requested Delivery</dt>
                                        <dd className="font-medium text-slate-900 dark:text-slate-100">
                                          {formatDate(order.requested_delivery_date)}
                                        </dd>
                                      </div>
                                      <div className="flex items-center justify-between">
                                        <dt className="text-slate-500 dark:text-slate-400">Estimate</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-slate-100">
                                          {formatDate(order.estimated_delivery_date)}
                                        </dd>
                                      </div>
                                    </dl>
                                  </div>
                                </div>

                                {/* Line Items Table */}
                                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                                  <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                                    Line Items ({items.length})
                                  </div>
                                  {items.length === 0 ? (
                                    <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
                                      No line items attached to this order.
                                    </p>
                                  ) : (
                                    <div className="overflow-x-auto">
                                      <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
                                        <thead className="bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                                          <tr>
                                            <th className="px-4 py-2.5 font-semibold">Product</th>
                                            <th className="px-4 py-2.5 font-semibold">SKU</th>
                                            <th className="px-4 py-2.5 font-semibold">Colour</th>
                                            <th className="px-4 py-2.5 font-semibold">Size</th>
                                            <th className="px-4 py-2.5 text-right font-semibold">Quantity</th>
                                            <th className="px-4 py-2.5 text-right font-semibold">Unit Price (INR)</th>
                                            <th className="px-4 py-2.5 text-right font-semibold">Line Total (INR)</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                          {items.map((item, idx) => {
                                            const qty = Number(item?.quantity) || 0;
                                            const price = Number(item?.unit_price) || 0;
                                            return (
                                              <tr key={`${orderKey}-item-${item?.sku || idx}`}>
                                                <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                                                  {item.product_name || "—"}
                                                </td>
                                                <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-400">
                                                  {item.sku || "—"}
                                                </td>
                                                <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                                                  {item.colour || "—"}
                                                </td>
                                                <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                                                  {item.size || "—"}
                                                </td>
                                                <td className="px-4 py-2.5 text-right text-slate-900 tabular-nums dark:text-slate-100">
                                                  {qty}
                                                </td>
                                                <td className="px-4 py-2.5 text-right text-slate-700 tabular-nums dark:text-slate-300">
                                                  {formatINR(price)}
                                                </td>
                                                <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                                                  {formatINR(qty * price)}
                                                </td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
