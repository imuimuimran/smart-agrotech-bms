// src/services/expenseService.js
import { apiClient } from "../api/apiClient";
import { API_ENDPOINTS } from "../api/endpoints";

export const ExpenseService = {
  async getExpenses(params = {}) {
    const response = await apiClient.get(API_ENDPOINTS.EXPENSES.LIST, { params });
    return response.data;
  },

  async getExpense(publicId) {
    const response = await apiClient.get(API_ENDPOINTS.EXPENSES.DETAILS(publicId));
    return response.data;
  },

  async createExpense(payload) {
    const response = await apiClient.post(API_ENDPOINTS.EXPENSES.CREATE, payload);
    return response.data;
  },

  async updateExpense(publicId, payload) {
    const response = await apiClient.patch(API_ENDPOINTS.EXPENSES.UPDATE(publicId), payload);
    return response.data;
  },

  async deleteExpense(publicId) {
    const response = await apiClient.delete(API_ENDPOINTS.EXPENSES.DELETE(publicId));
    return response.data;
  },
};