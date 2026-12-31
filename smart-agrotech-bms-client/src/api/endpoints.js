// src/api/endpoints.js

export const API_ENDPOINTS = {
  HEALTH: "/health",
  AUTH: {
    LOGIN: "/auth/login",
    LOGOUT: "/auth/logout",
    CURRENT_USER: "/auth/me",
  },

  PRODUCTS: {
    LIST: "/products",
    DETAILS: (publicId) =>
      `/products/${encodeURIComponent(publicId)}`,
    CREATE: "/products",
    UPDATE: (publicId) =>
      `/products/${encodeURIComponent(publicId)}`,
    DELETE: (publicId) =>
      `/products/${encodeURIComponent(publicId)}`,
    DELETED: "/products/deleted",
    RESTORE: (publicId) =>
      `/products/${encodeURIComponent(publicId)}/restore`,
  },

  CATEGORIES: {
    LIST: "/product-categories",
    DETAILS: (publicId) => `/product-categories/${encodeURIComponent(publicId)}`,
    CREATE: "/product-categories",
    UPDATE: (publicId) => `/product-categories/${encodeURIComponent(publicId)}`,
    DELETE: (publicId) => `/product-categories/${encodeURIComponent(publicId)}`,
    DELETED: "/product-categories/deleted",
    RESTORE: (publicId) => `/product-categories/${encodeURIComponent(publicId)}/restore`,
  },
  // Verified backend configuration resource collection paths
  BRANDS: {
    LIST: "/brands",
    DETAILS: (publicId) => `/brands/${encodeURIComponent(publicId)}`,
    CREATE: "/brands",
    UPDATE: (publicId) => `/brands/${encodeURIComponent(publicId)}`,
    DELETE: (publicId) => `/brands/${encodeURIComponent(publicId)}`,
    RESTORE: (publicId) => `/brands/${encodeURIComponent(publicId)}/restore`,
    DELETED: "/brands/deleted",
  },

  SUPPLIERS: {
    LIST: "/suppliers",
    DETAILS: (publicId) => `/suppliers/${encodeURIComponent(publicId)}`,
    CREATE: "/suppliers",
    UPDATE: (publicId) => `/suppliers/${encodeURIComponent(publicId)}`,
    DELETE: (publicId) => `/suppliers/${encodeURIComponent(publicId)}`,
    DELETED: "/suppliers/deleted",
    RESTORE: (publicId) => `/suppliers/${encodeURIComponent(publicId)}/restore`,
    STATISTICS: "/suppliers/statistics/overview",
    DASHBOARD_SUMMARY: "/suppliers/dashboard/summary",
  },

  CUSTOMERS: {
    LIST: "/customers",
    DETAILS: (publicId) => `/customers/${encodeURIComponent(publicId)}`,
    CREATE: "/customers",
    UPDATE: (publicId) => `/customers/${encodeURIComponent(publicId)}`,
    DELETE: (publicId) => `/customers/${encodeURIComponent(publicId)}`,
    DELETED: "/customers/deleted",
    RESTORE: (publicId) => `/customers/${encodeURIComponent(publicId)}/restore`,
    STATISTICS: "/customers/statistics/overview",
  },


  SALES: {
    LIST: "/sales",
    DETAILS: (publicId) =>
      `/sales/${encodeURIComponent(publicId)}`,
    CREATE: "/sales",
    RECORD_PAYMENT: (publicId) =>
      `/sales/${encodeURIComponent(publicId)}/payments`,
  },

  SALE_RETURNS: {
    LIST: "/sales/returns",
    CREATE: "/sales/returns",
    DETAILS: (publicId) => `/sales/returns/${encodeURIComponent(publicId)}`,
    ELIGIBLE: (salePublicId) => `/sales/returns/eligible/${encodeURIComponent(salePublicId)}`,
    ACTION: (publicId, action) => `/sales/returns/${encodeURIComponent(publicId)}/${action}`,
    RECONCILE: (publicId) => `/accounting/reconcile/sales/${encodeURIComponent(publicId)}`,
  },

  WAREHOUSES: {
    LIST: "/warehouses",
    CREATE: "/warehouses",
    DETAILS: (publicId) => `/warehouses/${encodeURIComponent(publicId)}`,
    UPDATE: (publicId) => `/warehouses/${encodeURIComponent(publicId)}`,
    DELETE: (publicId) => `/warehouses/${encodeURIComponent(publicId)}`,
  },

  PURCHASES: {
    LIST: "/purchases",
    CREATE: "/purchases",
    DETAILS: (id) => `/purchases/${encodeURIComponent(id)}`,
    ACTION: (id, action) => `/purchases/${encodeURIComponent(id)}/${action}`,
  },

  RECEIPTS: {
    LIST: "/purchases/goods-receipts",
    CREATE: "/purchases/goods-receipts",
    DETAILS: (id) => `/purchases/goods-receipts/${encodeURIComponent(id)}`,
    INSPECTION: (id) => `/purchases/goods-receipts/${encodeURIComponent(id)}/inspection`,
    DISCREPANCY: (id) => `/purchases/goods-receipts/${encodeURIComponent(id)}/discrepancies`,
    RESOLVE: (id) => `/purchases/receiving-discrepancies/${encodeURIComponent(id)}/resolve`,
  },

  INVOICES: {
    LIST: "/purchases/purchase-invoices",
    CREATE: "/purchases/purchase-invoices",
    DETAILS: (id) => `/purchases/purchase-invoices/${encodeURIComponent(id)}`,
    ACTION: (id, action) => `/purchases/purchase-invoices/${encodeURIComponent(id)}/${action}`,
  },

  ACCOUNTS_PAYABLE: {
    LIST: "/purchases/accounts-payable",
    SUPPLIER_DUE: "/purchases/accounts-payable/supplier-due",
  },

  EXPENSES: {
    LIST: "/expenses",
    CREATE: "/expenses",
    DETAILS: (publicId) => `/expenses/${encodeURIComponent(publicId)}`,
    UPDATE: (publicId) => `/expenses/${encodeURIComponent(publicId)}`,
    DELETE: (publicId) => `/expenses/${encodeURIComponent(publicId)}`,
  },

  REPORTS: {
    DASHBOARD: "/reports/dashboard",
    SALES: "/reports/sales",
    PURCHASES: "/reports/purchases",
    EXPENSES: "/reports/expenses",
    REVENUE: "/reports/revenue",
    PROFIT_LOSS: "/reports/profit-loss",
    STOCK_CURRENT: "/reports/inventory/current",
    STOCK_LOW: "/reports/inventory/low-stock",
    STOCK_OUT: "/reports/inventory/out-of-stock",
    CUSTOMER_DUE: "/reports/customer-due",
    SUPPLIER_DUE: "/reports/supplier-due",
  },

};
