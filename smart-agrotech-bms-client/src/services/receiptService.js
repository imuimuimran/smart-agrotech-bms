// src/services/receiptService.js
import { apiClient } from "../api/apiClient";
import { API_ENDPOINTS } from "../api/endpoints";

export const ReceiptService = {
  async getReceipts(params = {}) {
    const response = await apiClient.get(API_ENDPOINTS.RECEIPTS.LIST, { params });
    return response.data;
  },

  async getReceipt(id) {
    const response = await apiClient.get(API_ENDPOINTS.RECEIPTS.DETAILS(id));
    return response.data;
  },

  async createReceipt(payload) {
    const response = await apiClient.post(API_ENDPOINTS.RECEIPTS.CREATE, payload);
    return response.data;
  },

  async submitInspection(id, payload) {
    const response = await apiClient.post(API_ENDPOINTS.RECEIPTS.INSPECTION(id), payload);
    return response.data;
  },

  async raiseDiscrepancy(id, payload) {
    const response = await apiClient.post(API_ENDPOINTS.RECEIPTS.DISCREPANCY(id), payload);
    return response.data;
  },

  async proposeResolution(discrepancyId, payload) {
    const response = await apiClient.post(API_ENDPOINTS.RECEIPTS.RESOLVE(discrepancyId), payload);
    return response.data;
  },
};