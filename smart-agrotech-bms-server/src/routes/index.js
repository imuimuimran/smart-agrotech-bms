import { Router } from "express";

import authRoutes from "../modules/auth/auth.routes.js";

import userRoutes from "../modules/users/user.routes.js";

import customerRoutes from "../modules/customers/customer.routes.js";

import { SupplierRoutes } from "../modules/suppliers/supplier.routes.js";

import { warehouseRoutes } from "../modules/warehouses/warehouse.routes.js";

import productCategoryRoutes from "../modules/product-categories/productCategory.routes.js";

import brandRoutes from "../modules/brands/brand.routes.js";

import productRoutes from "../modules/products/product.routes.js";

import purchaseRoutes from "../modules/purchases/purchase.routes.js";

import { purchaseReturnRoutes } from "../modules/purchases/purchaseReturn.routes.js";

import { saleRoutes } from "../modules/sales/sale.routes.js";

import { saleReturnRoutes } from "../modules/sales/saleReturn.routes.js";

import { returnFinancialReconciliationRoutes } from "../modules/accounting/returnFinancialReconciliation.routes.js";

import expenseRoutes from "../modules/expenses/expense.routes.js";

import { ReportRoutes } from "../modules/reports/report.routes.js";

import { ActivityLogRoutes } from "../modules/activity-logs/activityLog.routes.js";

import { NotificationRoutes } from "../modules/notifications/notification.route.js";

import { SettingsRoutes } from "../modules/settings/settings.routes.js";

import { inventoryRoutes } from "../modules/inventory/inventory.routes.js";


const router = Router();


router.use("/auth", authRoutes);

router.use("/users", userRoutes);

router.use("/customers", customerRoutes);

router.use("/suppliers", SupplierRoutes);

router.use("/warehouses", warehouseRoutes);

router.use("/product-categories", productCategoryRoutes);

router.use("/brands", brandRoutes);

router.use("/products", productRoutes);

// Purchase Orders, Goods Receipts, invoices, and related workflows
router.use("/purchases", purchaseRoutes);

// Purchase Returns remain available under the same prefix
router.use("/purchases", purchaseReturnRoutes);

router.use("/sales", saleRoutes);

router.use("/sales", saleReturnRoutes);

router.use("/accounting", returnFinancialReconciliationRoutes);

router.use("/expenses", expenseRoutes);

router.use("/reports", ReportRoutes);

router.use("/activity-logs", ActivityLogRoutes);

router.use("/notifications", NotificationRoutes);

router.use("/settings", SettingsRoutes);

router.use("/inventory", inventoryRoutes);

export default router;