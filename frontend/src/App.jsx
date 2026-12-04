import { useCallback, useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import Approvals from './pages/Approvals';
import Copilot from './pages/Copilot';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Orders from './pages/Orders';
import Quotations from './pages/Quotations';
import {
  approveRequest,
  createProduct,
  customerConfirmOrder,
  dispatchOrder,
  downloadQuotationPdf,
  getApprovals,
  getDashboardSummary,
  getHealth,
  getOrders,
  getProducts,
  getQuotations,
  rejectRequest,
  sendQuotationDemo,
  submitAgentIntake,
  updateProduct,
} from './services/api';

const THEME_STORAGE_KEY = 'bizpilot-theme';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState(null);
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [health, setHealth] = useState({
    business_name: 'Kaveri Vastra Retail',
    ai_mode: 'MOCK_DEMO',
  });
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [quotations, setQuotations] = useState([]);

  useEffect(() => {
    document.title = 'BizPilot AI — Kaveri Vastra Retail';
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage persistence errors in restricted browser modes
    }
  }, [theme]);

  const loadDashboardData = useCallback(async () => {
    const [
      healthRes,
      summaryRes,
      productsRes,
      ordersRes,
      approvalsRes,
      quotationsRes,
    ] = await Promise.all([
      getHealth(),
      getDashboardSummary(),
      getProducts(),
      getOrders(),
      getApprovals(),
      getQuotations(),
    ]);
    setHealth(healthRes);
    setDashboardSummary(summaryRes);
    setProducts(productsRes);
    setOrders(ordersRes);
    setApprovals(approvalsRes);
    setQuotations(quotationsRes);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      await loadDashboardData();
    } catch (err) {
      setErrorBanner(
        err?.response?.data?.detail ||
          err?.message ||
          'Unable to reach BizPilot AI backend at http://127.0.0.1:8000/api.'
      );
    } finally {
      setLoading(false);
    }
  }, [loadDashboardData]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [
          healthRes,
          summaryRes,
          productsRes,
          ordersRes,
          approvalsRes,
          quotationsRes,
        ] = await Promise.all([
          getHealth(),
          getDashboardSummary(),
          getProducts(),
          getOrders(),
          getApprovals(),
          getQuotations(),
        ]);
        if (!active) return;
        setHealth(healthRes);
        setDashboardSummary(summaryRes);
        setProducts(productsRes);
        setOrders(ordersRes);
        setApprovals(approvalsRes);
        setQuotations(quotationsRes);
      } catch (err) {
        if (active) {
          setErrorBanner(
            err?.response?.data?.detail ||
              err?.message ||
              'Unable to reach BizPilot AI backend at http://127.0.0.1:8000/api.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectTab = (tab) => {
    setActiveTab(String(tab || 'dashboard').toLowerCase());
  };

  const handleAddProduct = async (productData) => {
    const created = await createProduct(productData);
    await refreshAll();
    return created;
  };

  const handleUpdateProduct = async (productId, productData) => {
    const updated = await updateProduct(productId, productData);
    await refreshAll();
    return updated;
  };

  const handleAgentIntake = async (intakePayload) => {
    const res = await submitAgentIntake(intakePayload);
    await refreshAll();
    return res;
  };

  const handleApprove = async (approvalId, decisionPayload = {}) => {
    const res = await approveRequest(approvalId, decisionPayload);
    await refreshAll();
    return res;
  };

  const handleReject = async (approvalId, decisionPayload = {}) => {
    const res = await rejectRequest(approvalId, decisionPayload);
    await refreshAll();
    return res;
  };

  const handleSendDemo = async (quotationId) => {
    const res = await sendQuotationDemo(quotationId);
    await refreshAll();
    return res;
  };

  const handleDownloadPdf = async (quotationId, quotationNumber) => {
    return downloadQuotationPdf(quotationId, quotationNumber);
  };

  const handleCustomerConfirm = async (orderId) => {
    const res = await customerConfirmOrder(orderId);
    await refreshAll();
    return res;
  };

  const handleDispatch = async (orderId) => {
    const res = await dispatchOrder(orderId);
    await refreshAll();
    return res;
  };

  const pendingApprovalsCount = approvals.filter((a) => a.status === 'PENDING').length;

  const renderPage = () => {
    switch (activeTab) {
      case 'copilot':
        return (
          <Copilot
            onSubmitIntake={handleAgentIntake}
            onGoToApprovals={() => setActiveTab('approvals')}
            aiMode={health.ai_mode}
          />
        );
      case 'inventory':
        return (
          <Inventory
            products={products}
            loading={loading}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
          />
        );
      case 'orders':
        return (
          <Orders
            orders={orders}
            loading={loading}
            onCustomerConfirm={handleCustomerConfirm}
            onDispatch={handleDispatch}
          />
        );
      case 'approvals':
        return (
          <Approvals
            approvals={approvals}
            products={products}
            loading={loading}
            onApprove={handleApprove}
            onReject={handleReject}
          />
        );
      case 'quotations':
        return (
          <Quotations
            quotations={quotations}
            loading={loading}
            onSendDemo={handleSendDemo}
            onDownloadPdf={handleDownloadPdf}
          />
        );
      case 'dashboard':
      default:
        return (
          <Dashboard
            summary={dashboardSummary}
            loading={loading}
            onNavigate={handleSelectTab}
            onRefresh={refreshAll}
            orders={orders}
            products={products}
            aiMode={health.ai_mode}
          />
        );
    }
  };

  return (
    <div className="flex min-h-screen bg-[#FAFAFA] text-neutral-950 transition-colors duration-200 dark:bg-[#050505] dark:text-neutral-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        pendingApprovalsCount={pendingApprovalsCount}
        aiMode={health.ai_mode}
        businessName={health.business_name || 'Kaveri Vastra Retail'}
        theme={theme}
        onSetTheme={setTheme}
      />

      <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl space-y-5">
          {errorBanner && (
            <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-300">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={refreshAll}
                className="rounded-md bg-rose-600 px-3 py-1 text-xs font-medium text-white hover:bg-rose-700"
              >
                Retry
              </button>
            </div>
          )}

          {renderPage()}
        </div>
      </main>
    </div>
  );
}
