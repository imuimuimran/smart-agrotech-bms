// src/services/purchaseService.js
import { apiClient } from "../api/apiClient";
import { API_ENDPOINTS } from "../api/endpoints";

export const PurchaseService = {
  async getPurchaseOrders(params = {}) {
    const response = await apiClient.get(API_ENDPOINTS.PURCHASES.LIST, { params });
    return response.data;
  },

  async getPurchaseOrder(id) {
    const response = await apiClient.get(API_ENDPOINTS.PURCHASES.DETAILS(id));
    return response.data;
  },

  async createPurchaseOrder(payload) {
    const response = await apiClient.post(API_ENDPOINTS.PURCHASES.CREATE, payload);
    return response.data;
  },

  // action: submit | start-review | approve | reject | revise | send | cancel
  async runAction(id, action, payload = {}) {
    const response = await apiClient.post(API_ENDPOINTS.PURCHASES.ACTION(id, action), payload);
    return response.data;
  },

  async submitSupplierResponse(id, payload) {
    const response = await apiClient.post(
      API_ENDPOINTS.PURCHASES.ACTION(id, "supplier-response"),
      payload
    );
    return response.data;
  },
};