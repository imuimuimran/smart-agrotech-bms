import { apiClient } from "../api/apiClient";
import { API_ENDPOINTS } from "../api/endpoints";

export const WarehouseService = {
  async getWarehouses(params = {}) {
    const response = await apiClient.get(API_ENDPOINTS.WAREHOUSES.LIST, { params });
    return response.data;
  },

  async getWarehouseByPublicId(publicId) {
    const response = await apiClient.get(API_ENDPOINTS.WAREHOUSES.DETAILS(publicId));
    return response.data;
  },

  async createWarehouse(payload) {
    const response = await apiClient.post(API_ENDPOINTS.WAREHOUSES.CREATE, payload);
    return response.data;
  },

  async updateWarehouse(publicId, payload) {
    const response = await apiClient.patch(API_ENDPOINTS.WAREHOUSES.UPDATE(publicId), payload);
    return response.data;
  },

  async deleteWarehouse(publicId) {
    const response = await apiClient.delete(API_ENDPOINTS.WAREHOUSES.DELETE(publicId));
    return response.data;
  },
};