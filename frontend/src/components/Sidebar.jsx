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
  Sun,
  Moon,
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
  theme = "light",
  onSetTheme = () => {},
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isGroqLive = aiMode === "GROQ_LIVE";
  const approvalsCount = Number(pendingApprovalsCount) || 0;
  const isDark = theme === "dark";

  const handleSelect = (key) => {
    onSelectTab(key);
    setMobileOpen(false);
  };

  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white transition-colors duration-200 dark:bg-slate-900">
      {/* Brand Header */}
      <div className="flex items-start justify-between border-b border-slate-200 px-5 py-5 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              BizPilot AI
            </h1>
            <p className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
              Your intelligent business operations partner.
            </p>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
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
              className={`relative flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-50/90 text-blue-700 ring-1 ring-inset ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-blue-600 dark:bg-blue-400"
                />
              )}
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                />
                <span>{item.label}</span>
              </span>

              {showApprovalBadge && (
                <span className="inline-flex min-w-[1.35rem] items-center justify-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-300/70 tabular-nums dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/40">
                  {approvalsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Compact Footer with Theme Toggle + Store Status */}
      <div className="space-y-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3.5 transition-colors duration-200 dark:border-slate-800 dark:bg-slate-950/50">
        {/* Tactile Light / Dark Segmented Switch */}
        <div
          role="group"
          aria-label="Theme mode"
          className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950/80"
        >
          <button
            type="button"
            onClick={() => onSetTheme("light")}
            aria-pressed={!isDark}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-all ${
              !isDark
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-200"
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            Light
          </button>
          <button
            type="button"
            onClick={() => onSetTheme("dark")}
            aria-pressed={isDark}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-all ${
              isDark
                ? "bg-slate-800 text-slate-100 shadow-xs ring-1 ring-inset ring-slate-700"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            Dark
          </button>
        </div>

        <div>
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Building2 className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
            <span className="truncate text-xs font-semibold" title={businessName}>
              {businessName}
            </span>
          </div>

          <div className="mt-2">
            {isGroqLive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                Groq Live (GPT-OSS 120B)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                Demo Mode (Mock AI)
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white">
              <Bot className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">BizPilot AI</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSetTheme(isDark ? "light" : "dark")}
            aria-label="Toggle theme"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {approvalsCount > 0 && (
            <button
              type="button"
              onClick={() => handleSelect("approvals")}
              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-300/70 tabular-nums dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/40"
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
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            {renderNavContent(true)}
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-slate-800 dark:lg:bg-slate-900">
        {renderNavContent(false)}
      </aside>
    </>
  );
}
