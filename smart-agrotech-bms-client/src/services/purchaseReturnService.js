// src/services/purchaseReturnService.js
import { apiClient } from "../api/apiClient";
import { API_ENDPOINTS } from "../api/endpoints";

export const PurchaseReturnService = {
    async getReturns(params = {}) {
        const response = await apiClient.get(API_ENDPOINTS.PURCHASE_RETURNS.LIST, { params });
        return response.data;
    },

    async getReturn(publicId) {
        const response = await apiClient.get(API_ENDPOINTS.PURCHASE_RETURNS.DETAILS(publicId));
        return response.data;
    },

    async getEligibility(receiptId) {
        const response = await apiClient.get(API_ENDPOINTS.PURCHASE_RETURNS.ELIGIBLE(receiptId));
        return response.data;
    },

    async createReturn(payload) {
        const response = await apiClient.post(API_ENDPOINTS.PURCHASE_RETURNS.CREATE, payload);
        return response.data;
    },

    // action: submit | approve | reject | cancel | process
    async runAction(publicId, action, payload = {}) {
        const response = await apiClient.post(API_ENDPOINTS.PURCHASE_RETURNS.ACTION(publicId, action), payload);
        return response.data;
    },

    // Settles the supplier's payable after the goods have gone back.
    async settleSupplierAccount(publicId) {
        const response = await apiClient.post(API_ENDPOINTS.PURCHASE_RETURNS.RECONCILE(publicId));
        return response.data;
    },
};