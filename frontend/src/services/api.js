import axios from 'axios';

const API_BASE_URL = `${import.meta.env.VITE_API_BASE_URL}/api`;

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

export const getHealth = async () => {
  const { data } = await apiClient.get('/health');
  return data;
};

export const getDashboardSummary = async () => {
  const { data } = await apiClient.get('/dashboard/summary');
  return data;
};

export const getProducts = async (params = {}) => {
  const { data } = await apiClient.get('/products', { params });
  return data;
};

export const createProduct = async (productData) => {
  const { data } = await apiClient.post('/products', productData);
  return data;
};

export const updateProduct = async (productId, productData) => {
  const { data } = await apiClient.put(`/products/${productId}`, productData);
  return data;
};

export const getOrders = async () => {
  const { data } = await apiClient.get('/orders');
  return data;
};

export const getOrderById = async (orderId) => {
  const { data } = await apiClient.get(`/orders/${orderId}`);
  return data;
};

export const customerConfirmOrder = async (orderId) => {
  const { data } = await apiClient.post(`/orders/${orderId}/customer-confirm`);
  return data;
};

export const dispatchOrder = async (orderId) => {
  const { data } = await apiClient.post(`/orders/${orderId}/dispatch`);
  return data;
};

export const submitAgentIntake = async (intakePayload) => {
  const { data } = await apiClient.post('/agent/intake', intakePayload);
  return data;
};

export const getApprovals = async () => {
  const { data } = await apiClient.get('/approvals');
  return data;
};

export const approveRequest = async (approvalId, decisionPayload = {}) => {
  const { data } = await apiClient.post(`/approvals/${approvalId}/approve`, decisionPayload);
  return data;
};

export const rejectRequest = async (approvalId, decisionPayload = {}) => {
  const { data } = await apiClient.post(`/approvals/${approvalId}/reject`, decisionPayload);
  return data;
};

export const getQuotations = async () => {
  const { data } = await apiClient.get('/quotations');
  return data;
};

export const sendQuotationDemo = async (quotationId) => {
  const { data } = await apiClient.post(`/quotations/${quotationId}/send-demo`);
  return data;
};

export const downloadQuotationPdf = async (quotationId, quotationNumber = `QTN-${quotationId}`) => {
  const response = await apiClient.get(`/quotations/${quotationId}/pdf`, {
    responseType: 'blob',
  });
  const blob = new Blob([response.data], { type: 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${quotationNumber}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
  return true;
};

export default apiClient;
