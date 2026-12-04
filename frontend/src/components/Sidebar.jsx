import React, { useState } from "react";
import {
  LayoutDashboard,
  Bot,
  ShoppingCart,
  Package,
  FileText,
  ShieldCheck,
  Menu,
  X,
  Building2,
} from "lucide-react";

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "copilot", label: "AI Copilot", icon: Bot },
  { key: "orders", label: "Orders", icon: ShoppingCart },
  { key: "inventory", label: "Inventory", icon: Package },
  { key: "quotations", label: "Quotations", icon: FileText },
  { key: "approvals", label: "Approval Centre", icon: ShieldCheck },
];

export default function Sidebar({
  activeTab = "dashboard",
  onSelectTab = () => {},
  pendingApprovalsCount = 0,
  aiMode = "MOCK_DEMO",
  businessName = "Kaveri Vastra Retail",
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isGeminiLive = aiMode === "GEMINI_LIVE";
  const approvalsCount = Number(pendingApprovalsCount) || 0;

  const handleSelect = (key) => {
    onSelectTab(key);
    setMobileOpen(false);
  };

  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white">
      {/* Brand Header */}
      <div className="flex items-start justify-between border-b border-slate-200 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900">
              BizPilot AI
            </h1>
            <p className="mt-0.5 text-xs leading-snug text-slate-500">
              Your intelligent business operations partner.
            </p>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.key;
          const showApprovalBadge = item.key === "approvals" && approvalsCount > 0;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelect(item.key)}
              aria-current={isActive ? "page" : undefined}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-blue-600" : "text-slate-500"
                  }`}
                />
                <span>{item.label}</span>
              </span>

              {showApprovalBadge && (
                <span className="inline-flex min-w-[1.35rem] items-center justify-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-300/70">
                  {approvalsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Compact Footer */}
      <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3.5">
        <div className="flex items-center gap-2 text-slate-900">
          <Building2 className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="truncate text-xs font-semibold" title={businessName}>
            {businessName}
          </span>
        </div>

        <div className="mt-2.5">
          {isGeminiLive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Gemini 4 Neon Live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Demo Mode (Mock AI)
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white">
              <Bot className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-slate-900">BizPilot AI</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {approvalsCount > 0 && (
            <button
              type="button"
              onClick={() => handleSelect("approvals")}
              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-300/70"
            >
              {approvalsCount} pending
            </button>
          )}
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {renderNavContent(true)}
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        {renderNavContent(false)}
      </aside>
    </>
  );
}
