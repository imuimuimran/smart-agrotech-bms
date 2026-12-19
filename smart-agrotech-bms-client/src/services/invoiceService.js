// src/services/invoiceService.js
import { apiClient } from "../api/apiClient";
import { API_ENDPOINTS } from "../api/endpoints";

export const InvoiceService = {
  async getInvoices(params = {}) {
    const response = await apiClient.get(API_ENDPOINTS.INVOICES.LIST, { params });
    return response.data;
  },

  async getInvoice(id) {
    const response = await apiClient.get(API_ENDPOINTS.INVOICES.DETAILS(id));
    return response.data;
  },

  async createInvoice(payload) {
    const response = await apiClient.post(API_ENDPOINTS.INVOICES.CREATE, payload);
    return response.data;
  },

  // action: match | approve | reject | revise | post-to-ap | payment
  async runAction(id, action, payload = {}) {
    const response = await apiClient.post(API_ENDPOINTS.INVOICES.ACTION(id, action), payload);
    return response.data;
  },

  async getAccountsPayable(params = {}) {
    const response = await apiClient.get(API_ENDPOINTS.ACCOUNTS_PAYABLE.LIST, { params });
    return response.data;
  },

  async getSupplierDue() {
    const response = await apiClient.get(API_ENDPOINTS.ACCOUNTS_PAYABLE.SUPPLIER_DUE);
    return response.data;
  },
};