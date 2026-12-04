import {
  AlertTriangle,
  ArrowRight,
  Bot,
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
  PENDING_APPROVAL: 'bg-amber-50 text-amber-700 border-amber-200',
  APPROVED: 'bg-blue-50 text-blue-700 border-blue-200',
  CONFIRMED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  DISPATCHED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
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

export default function Dashboard({ summary, loading, onNavigate, onRefresh }) {
  const data = summary || {
    business_name: 'Kaveri Vastra Retail',
    total_orders: 0,
    todays_sales: 0,
    pending_approvals: 0,
    low_stock_count: 0,
    recent_orders: [],
    inventory_alerts: [],
    ai_activity_summary: [],
  };

  const kpis = [
    {
      label: 'Total Orders',
      value: data.total_orders ?? 0,
      hint: 'All active & historical orders',
      icon: ShoppingBag,
      accent: 'bg-blue-50 text-blue-700 border-blue-100',
      onClick: () => onNavigate?.('orders'),
    },
    {
      label: "Today's Sales (INR)",
      value: formatINR(data.todays_sales),
      hint: 'Approved, confirmed & dispatched today',
      icon: IndianRupee,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-100',
      onClick: () => onNavigate?.('quotations'),
    },
    {
      label: 'Pending Approvals',
      value: data.pending_approvals ?? 0,
      hint: 'Owner sign-off required',
      icon: Clock,
      accent: 'bg-amber-50 text-amber-700 border-amber-100',
      onClick: () => onNavigate?.('approvals'),
    },
    {
      label: 'Low Stock Products',
      value: data.low_stock_count ?? 0,
      hint: `Available ≤ ${data.low_stock_threshold ?? 10} units`,
      icon: AlertTriangle,
      accent: 'bg-rose-50 text-rose-700 border-rose-100',
      onClick: () => onNavigate?.('inventory'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Operations Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live telemetry for <span className="font-medium text-slate-700">{data.business_name}</span> — orders, inventory health, and AI copilot activity.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-blue-600' : 'text-slate-500'}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('copilot')}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
          >
            <Sparkles className="h-4 w-4" />
            New AI Order Intake
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="group rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-blue-300 hover:shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                    {kpi.value}
                  </p>
                </div>
                <div className={`rounded-lg border p-2.5 ${kpi.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>{kpi.hint}</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Orders Table */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Orders</h2>
              <p className="text-xs text-slate-500">Latest customer requests and fulfilment stages</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('orders')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              View all orders →
            </button>
          </div>

          <div className="overflow-x-auto">
            {data.recent_orders?.length > 0 ? (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_orders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="font-medium text-slate-900">{order.order_number}</div>
                        <div className="text-xs text-slate-400">{formatDateTime(order.created_at)}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">{order.customer_name}</td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-slate-600" title={order.items_summary}>
                        {order.items_summary || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            STATUS_STYLE[order.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {order.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right font-medium text-slate-900 tabular-nums">
                        {formatINR(order.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="px-5 py-12 text-center text-sm text-slate-500">
                No orders yet. Try processing a customer message in AI Copilot.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Inventory Alerts + AI Activity */}
        <div className="space-y-6">
          {/* Inventory Alerts */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-rose-600" />
                <h2 className="text-base font-semibold text-slate-900">Inventory Alerts</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.('inventory')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                Manage →
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {data.inventory_alerts?.length > 0 ? (
                data.inventory_alerts.slice(0, 6).map((item) => (
                  <div key={item.id} className="flex items-center justify-between px-5 py-3">
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.sku} · {item.colour} · Size {item.size}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                          item.available_quantity === 0
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.available_quantity} left
                      </span>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Lead {item.supplier_lead_days}d
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-5 py-8 text-center text-sm text-slate-500">
                  All active SKUs have healthy available stock.
                </div>
              )}
            </div>
          </div>

          {/* AI Activity Summary */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
              <Bot className="h-4 w-4 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">AI Activity Summary</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {data.ai_activity_summary?.length > 0 ? (
                data.ai_activity_summary.slice(0, 6).map((entry) => (
                  <div key={entry.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
                        {entry.action.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(entry.created_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {entry.description}
                    </p>
                  </div>
                ))
              ) : (
                <div className="px-5 py-8 text-center text-sm text-slate-500">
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
