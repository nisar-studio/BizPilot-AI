import { Fragment, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  ChevronRight,
  Clock,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';

const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

const STATUS_STYLE = {
  PENDING_APPROVAL:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/25',
  APPROVED:
    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/12 dark:text-blue-400 dark:border-blue-500/25',
  QUOTATION_SENT:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/12 dark:text-sky-300 dark:border-sky-500/25',
  CONFIRMED:
    'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/12 dark:text-indigo-300 dark:border-indigo-500/25',
  DISPATCHED:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/12 dark:text-emerald-400 dark:border-emerald-500/25',
  REJECTED:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/12 dark:text-rose-400 dark:border-rose-500/25',
};

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function Dashboard({
  summary,
  loading,
  onNavigate,
  onRefresh,
  orders,
  products,
  aiMode = 'MOCK_DEMO',
}) {
  const data = useMemo(
    () =>
      summary || {
        business_name: 'Kaveri Vastra Retail',
        total_orders: 0,
        todays_sales: 0,
        pending_approvals: 0,
        low_stock_count: 0,
        low_stock_threshold: 10,
        recent_orders: [],
        inventory_alerts: [],
        ai_activity_summary: [],
      },
    [summary]
  );

  const isGroqLive = String(aiMode || '').trim().toUpperCase() === 'GROQ_LIVE';
  const lowStockThreshold = data.low_stock_threshold ?? 10;

  // Compute 4-step order lifecycle counts strictly from live orders (fallback to recent_orders)
  const pipeline = useMemo(() => {
    const sourceOrders =
      Array.isArray(orders) && orders.length > 0
        ? orders
        : Array.isArray(data.recent_orders)
        ? data.recent_orders
        : [];

    let pendingApproval = 0;
    let quotationSent = 0;
    let confirmed = 0;
    let dispatched = 0;

    sourceOrders.forEach((order) => {
      const status = String(order?.status || '').trim().toUpperCase();
      const qStatus = String(order?.quotation_status || '').trim().toUpperCase();

      if (status === 'DISPATCHED') {
        dispatched += 1;
      } else if (status === 'CONFIRMED') {
        confirmed += 1;
      } else if (
        status === 'QUOTATION_SENT' ||
        (status === 'APPROVED' && qStatus === 'SENT')
      ) {
        quotationSent += 1;
      } else if (status === 'PENDING_APPROVAL' || status === 'APPROVED') {
        pendingApproval += 1;
      }
    });

    const totalTracked = pendingApproval + quotationSent + confirmed + dispatched;
    const pct = (count) =>
      totalTracked > 0 ? Math.round((count / totalTracked) * 100) : 0;

    return {
      totalTracked,
      steps: [
        {
          step: '01',
          label: 'Pending Approval',
          sublabel: 'Drafts & owner sign-off',
          count: pendingApproval,
          percent: pct(pendingApproval),
          barClass: 'bg-amber-500',
          badgeClass:
            'bg-amber-50 text-amber-700 ring-amber-200/80 dark:bg-amber-500/12 dark:text-amber-300 dark:ring-amber-500/25',
          targetTab: 'approvals',
        },
        {
          step: '02',
          label: 'Quotation Sent',
          sublabel: 'Awaiting customer reply',
          count: quotationSent,
          percent: pct(quotationSent),
          barClass: 'bg-blue-600 dark:bg-blue-500',
          badgeClass:
            'bg-blue-50 text-blue-700 ring-blue-200/80 dark:bg-blue-500/12 dark:text-blue-400 dark:ring-blue-500/25',
          targetTab: 'quotations',
        },
        {
          step: '03',
          label: 'Confirmed / Reserved',
          sublabel: 'Stock locked for order',
          count: confirmed,
          percent: pct(confirmed),
          barClass: 'bg-indigo-600 dark:bg-indigo-500',
          badgeClass:
            'bg-indigo-50 text-indigo-700 ring-indigo-200/80 dark:bg-indigo-500/12 dark:text-indigo-300 dark:ring-indigo-500/25',
          targetTab: 'orders',
        },
        {
          step: '04',
          label: 'Dispatched',
          sublabel: 'Shipped & stock deducted',
          count: dispatched,
          percent: pct(dispatched),
          barClass: 'bg-emerald-600 dark:bg-emerald-500',
          badgeClass:
            'bg-emerald-50 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-400 dark:ring-emerald-500/25',
          targetTab: 'orders',
        },
      ],
    };
  }, [orders, data.recent_orders]);

  // Inventory health rows from live products (prioritizing out-of-stock, low-stock, then active reserved)
  const inventoryItems = useMemo(() => {
    const rawList =
      Array.isArray(products) && products.length > 0
        ? products.filter((p) => p?.active !== false)
        : Array.isArray(data.inventory_alerts)
        ? data.inventory_alerts
        : [];

    return [...rawList]
      .map((item) => {
        const onHand = Math.max(0, Number(item?.stock_on_hand || 0));
        const reserved = Math.max(0, Number(item?.reserved_quantity || 0));
        const available =
          item?.available_quantity !== undefined && item?.available_quantity !== null
            ? Math.max(0, Number(item.available_quantity))
            : Math.max(0, onHand - reserved);
        return {
          ...item,
          _onHand: onHand,
          _reserved: reserved,
          _available: available,
        };
      })
      .sort((a, b) => {
        const rank = (x) => {
          if (x._available === 0) return 0;
          if (x._available <= lowStockThreshold) return 1;
          if (x._reserved > 0) return 2;
          return 3;
        };
        const rDiff = rank(a) - rank(b);
        if (rDiff !== 0) return rDiff;
        if (a._available !== b._available) return a._available - b._available;
        return String(a.name || '').localeCompare(String(b.name || ''));
      });
  }, [products, data.inventory_alerts, lowStockThreshold]);

  const kpis = [
    {
      label: 'Total Orders',
      value: data.total_orders ?? 0,
      hint: 'All active & historical orders',
      icon: ShoppingBag,
      iconClass:
        'bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-100 dark:bg-blue-500/12 dark:text-blue-400 dark:ring-blue-500/25',
      onClick: () => onNavigate?.('orders'),
    },
    {
      label: "Today's Sales (INR)",
      value: formatINR(data.todays_sales),
      hint: 'Approved, confirmed & dispatched today',
      icon: IndianRupee,
      iconClass:
        'bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 dark:bg-emerald-500/12 dark:text-emerald-400 dark:ring-emerald-500/25',
      onClick: () => onNavigate?.('quotations'),
    },
    {
      label: 'Pending Approvals',
      value: data.pending_approvals ?? 0,
      hint: 'Owner sign-off required',
      icon: Clock,
      iconClass:
        'bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-100 dark:bg-amber-500/12 dark:text-amber-300 dark:ring-amber-500/25',
      onClick: () => onNavigate?.('approvals'),
    },
    {
      label: 'Low Stock Products',
      value: data.low_stock_count ?? 0,
      hint: `Available ≤ ${lowStockThreshold} units`,
      icon: AlertTriangle,
      iconClass:
        'bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-100 dark:bg-rose-500/12 dark:text-rose-400 dark:ring-rose-500/25',
      onClick: () => onNavigate?.('inventory'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Executive Header Card */}
      <div className="bg-dot-grid relative overflow-hidden rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0C0C0E] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="rounded-xl bg-white/90 px-1 py-0.5 backdrop-blur-[1px] dark:bg-[#0C0C0E]/85">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                {data.business_name || 'Kaveri Vastra Retail'} — Operations Overview
              </h1>
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
                  isGroqLive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-400'
                    : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/12 dark:text-amber-300'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                      isGroqLive ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      isGroqLive ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                </span>
                {isGroqLive ? 'Groq Live · GPT-OSS 120B' : 'Demo Mode · Mock AI'}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
              Live business telemetry — approval-gated orders, inventory reservations, and AI copilot activity.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-200/90 bg-white px-3.5 py-2 text-sm font-medium text-neutral-700 shadow-xs transition hover:border-neutral-300/90 hover:bg-neutral-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#151518] dark:text-neutral-200 dark:hover:border-white/[0.16] dark:hover:bg-white/[0.05]"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  loading ? 'animate-spin text-blue-600 dark:text-blue-400' : 'text-neutral-500 dark:text-neutral-400'
                }`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('copilot')}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-b from-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgba(37,99,235,0.3),inset_0_1px_0_rgba(255,255,255,0.18)] transition hover:from-blue-500 hover:to-indigo-500"
            >
              <Sparkles className="h-4 w-4" />
              New AI Order Intake
            </button>
          </div>
        </div>
      </div>

      {/* 2. Upgraded KPI Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              style={{ animationDelay: `${idx * 60}ms` }}
              className="animate-fade-up group rounded-xl border border-neutral-200/80 bg-white p-5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300/90 hover:shadow-[0_6px_20px_rgba(0,0,0,0.06)] dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] dark:hover:border-white/[0.16] dark:hover:bg-[#121215]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 tabular-nums dark:text-white">
                    {kpi.value}
                  </p>
                </div>
                <div className={`shrink-0 rounded-xl p-2.5 ${kpi.iconClass}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3.5 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                <span className="truncate">{kpi.hint}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600 dark:text-neutral-500 dark:group-hover:text-blue-400" />
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Live Order Lifecycle Pipeline Strip */}
      <div className="rounded-xl border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-neutral-950 dark:text-white">
              Live Order Lifecycle Pipeline
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Human-in-the-loop safety workflow from draft approval to physical stock dispatch
            </p>
          </div>
          <span className="text-xs font-medium text-neutral-500 tabular-nums dark:text-neutral-400">
            {pipeline.totalTracked} active pipeline {pipeline.totalTracked === 1 ? 'order' : 'orders'}
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-stretch md:gap-2">
          {pipeline.steps.map((stage, idx) => (
            <Fragment key={stage.step}>
              <button
                type="button"
                onClick={() => onNavigate?.(stage.targetTab)}
                className="group flex flex-1 flex-col justify-between rounded-xl border border-neutral-200/80 bg-neutral-50/70 p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300/90 hover:bg-white hover:shadow-[0_6px_20px_rgba(0,0,0,0.06)] dark:border-white/[0.08] dark:bg-[#151518] dark:hover:border-white/[0.16] dark:hover:bg-white/[0.05]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset tabular-nums ${stage.badgeClass}`}
                  >
                    Step {stage.step}
                  </span>
                  <span className="text-xs font-medium text-neutral-400 tabular-nums dark:text-neutral-400">
                    {stage.percent}%
                  </span>
                </div>

                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-neutral-950 dark:text-white">
                      {stage.label}
                    </p>
                    <p className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                      {stage.sublabel}
                    </p>
                  </div>
                  <span className="text-xl font-semibold tracking-tight text-neutral-950 tabular-nums dark:text-white">
                    {stage.count}
                  </span>
                </div>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200/80 dark:bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${stage.barClass}`}
                    style={{ width: `${stage.percent}%` }}
                  />
                </div>
              </button>

              {idx < pipeline.steps.length - 1 && (
                <div className="hidden items-center justify-center text-neutral-400 dark:text-neutral-600 md:flex">
                  <ChevronRight className="h-4 w-4 animate-flow-arrow" />
                </div>
              )}
            </Fragment>
          ))}
        </div>
      </div>

      {/* Main Content Grid (Aligned for 1280px projector width, zero horizontal overflow) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Orders Table */}
        <div className="rounded-xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 py-4 dark:border-white/[0.08]">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                Recent Orders
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Latest customer requests and fulfilment stages
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('orders')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              View all orders →
            </button>
          </div>

          <div className="overflow-x-auto">
            {data.recent_orders?.length > 0 ? (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-200/80 bg-neutral-50/80 text-xs font-medium uppercase tracking-wider text-neutral-500 dark:border-white/[0.08] dark:bg-[#151518] dark:text-neutral-400">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-3 py-3">Customer</th>
                    <th className="px-3 py-3">Items</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-white/[0.06]">
                  {data.recent_orders.map((order) => (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-neutral-50/70 dark:hover:bg-white/[0.04]"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="font-medium text-neutral-950 tabular-nums dark:text-neutral-100">
                          {order.order_number}
                        </div>
                        <div className="text-xs text-neutral-400 dark:text-neutral-500">
                          {formatDateTime(order.created_at)}
                        </div>
                      </td>
                      <td className="max-w-[130px] truncate px-3 py-3.5 text-neutral-700 dark:text-neutral-300">
                        {order.customer_name}
                      </td>
                      <td
                        className="max-w-[160px] truncate px-3 py-3.5 text-neutral-600 dark:text-neutral-400"
                        title={order.items_summary}
                      >
                        {order.items_summary || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            STATUS_STYLE[order.status] ||
                            'border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-neutral-300'
                          }`}
                        >
                          {String(order.status || '').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right font-medium text-neutral-950 tabular-nums dark:text-white">
                        {formatINR(order.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="px-5 py-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
                No orders yet. Try processing a customer message in AI Copilot.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Inventory Health Visual Bars + AI Activity Summary */}
        <div className="space-y-6 lg:col-span-5">
          {/* 4. Inventory Health Visual Bars */}
          <div className="rounded-xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
            <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 py-4 dark:border-white/[0.08]">
              <div>
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                    Inventory Health
                  </h2>
                </div>
                <div className="mt-1 flex items-center gap-3 text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Available
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    Reserved
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.('inventory')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                Manage →
              </button>
            </div>

            <div className="max-h-[380px] divide-y divide-neutral-100 overflow-y-auto dark:divide-white/[0.06]">
              {inventoryItems.length > 0 ? (
                inventoryItems.map((item) => {
                  const isOutOfStock = item._available === 0;
                  const isLowStock = item._available > 0 && item._available <= lowStockThreshold;
                  const denom = Math.max(item._onHand, item._available + item._reserved, 1);
                  const availPct =
                    item._onHand === 0 && item._available === 0
                      ? 0
                      : Math.min(100, (item._available / denom) * 100);
                  const reservedPct = Math.min(
                    100 - availPct,
                    (item._reserved / denom) * 100
                  );

                  const rowTint = isOutOfStock
                    ? 'bg-rose-50/45 dark:bg-rose-500/[0.06]'
                    : isLowStock
                    ? 'bg-amber-50/35 dark:bg-amber-500/[0.05]'
                    : '';

                  const badgeClass = isOutOfStock
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/12 dark:text-rose-400'
                    : isLowStock
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/12 dark:text-amber-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/12 dark:text-emerald-400';

                  const statusText = isOutOfStock
                    ? 'Out of stock'
                    : isLowStock
                    ? 'Low stock'
                    : 'Healthy';

                  return (
                    <div key={item.id || item.sku} className={`px-5 py-3.5 ${rowTint}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-neutral-950 dark:text-neutral-100">
                            {item.name}
                          </p>
                          <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                            {item.sku} · {item.colour} · Size {item.size}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                        >
                          {statusText}
                        </span>
                      </div>

                      {/* Stacked progress bar: Available (emerald/blue) + Reserved (amber) */}
                      <div
                        className={`mt-2.5 flex h-2 w-full overflow-hidden rounded-full ${
                          isOutOfStock
                            ? 'bg-rose-100 dark:bg-rose-500/15'
                            : 'bg-neutral-100 dark:bg-white/[0.08]'
                        }`}
                      >
                        {availPct > 0 && (
                          <div
                            className={`h-full transition-all duration-700 ease-out ${
                              isLowStock ? 'bg-blue-600 dark:bg-blue-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${availPct}%` }}
                          />
                        )}
                        {reservedPct > 0 && (
                          <div
                            className="h-full bg-amber-400 transition-all duration-700 ease-out"
                            style={{ width: `${reservedPct}%` }}
                          />
                        )}
                      </div>

                      <div className="mt-1.5 flex items-center justify-between text-xs text-neutral-600 tabular-nums dark:text-neutral-300">
                        <span className="font-medium">
                          {item._available} avail · {item._reserved} reserved
                        </span>
                        <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                          {item._onHand} on hand · Lead {item.supplier_lead_days}d
                        </span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="px-5 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                  No active inventory items found.
                </div>
              )}
            </div>
          </div>

          {/* AI Activity Summary */}
          <div className="rounded-xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_rgba(0,0,0,0.025)] transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0E0E10] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
            <div className="flex items-center gap-2 border-b border-neutral-200/80 px-5 py-4 dark:border-white/[0.08]">
              <Bot className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                AI Activity Summary
              </h2>
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-white/[0.06]">
              {data.ai_activity_summary?.length > 0 ? (
                data.ai_activity_summary.slice(0, 6).map((entry) => (
                  <div key={entry.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-700 dark:bg-[#151518] dark:text-neutral-300">
                        {entry.action.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] text-neutral-400 tabular-nums dark:text-neutral-500">
                        {formatDateTime(entry.created_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                      {entry.description}
                    </p>
                  </div>
                ))
              ) : (
                <div className="px-5 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                  No agent or operations events logged yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
