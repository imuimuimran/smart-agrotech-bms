// src/services/saleReturnService.js
import { apiClient } from "../api/apiClient";
import { API_ENDPOINTS } from "../api/endpoints";

export const SaleReturnService = {
    async getReturns(params = {}) {
        const response = await apiClient.get(API_ENDPOINTS.SALE_RETURNS.LIST, { params });
        return response.data;
    },

    async getReturn(publicId) {
        const response = await apiClient.get(API_ENDPOINTS.SALE_RETURNS.DETAILS(publicId));
        return response.data;
    },

    async getEligibility(salePublicId) {
        const response = await apiClient.get(API_ENDPOINTS.SALE_RETURNS.ELIGIBLE(salePublicId));
        return response.data;
    },

    async createReturn(payload) {
        const response = await apiClient.post(API_ENDPOINTS.SALE_RETURNS.CREATE, payload);
        return response.data;
    },

    // action: submit | approve | reject | cancel | process
    async runAction(publicId, action, payload = {}) {
        const response = await apiClient.post(API_ENDPOINTS.SALE_RETURNS.ACTION(publicId, action), payload);
        return response.data;
    },

    // Settles the customer's account after stock has been received.
    async settleCustomerAccount(publicId) {
        const response = await apiClient.post(API_ENDPOINTS.SALE_RETURNS.RECONCILE(publicId));
        return response.data;
    },
};