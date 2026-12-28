// src/services/reportService.js
import { apiClient } from "../api/apiClient";
import { API_ENDPOINTS } from "../api/endpoints";

export const ReportService = {
    async getDashboard() {
        const response = await apiClient.get(API_ENDPOINTS.REPORTS.DASHBOARD);
        return response.data;
    },

    // name: one of the keys inside API_ENDPOINTS.REPORTS (SALES, PURCHASES, ...)
    async getReport(name, params = {}) {
        const response = await apiClient.get(API_ENDPOINTS.REPORTS[name], { params });
        return response.data;
    },
};