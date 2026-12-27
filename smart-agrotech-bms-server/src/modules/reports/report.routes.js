import express from "express";
import verifyToken from "../../middlewares/auth.middleware.js";
import authorize from "../../middlewares/authorize.middleware.js";
import validateRequest from "../../middlewares/validate.middleware.js";
import ROLES from "../../constants/roles.js";
import { ReportController } from "./report.controller.js";
import { ReportValidation } from "./report.validation.js";
import { handleGetDashboard } from "./dashboard.queries.js";

const router = express.Router();

router.get(
  "/sales",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(ReportValidation.salesReportSchema),
  ReportController.getSalesReport
);

// Purchase Route - Mounted under ADMIN security parameters
router.get(
  "/purchases",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(ReportValidation.purchaseReportSchema),
  ReportController.getPurchaseReport
);

// Inventory Report Routing Structure
router.get(
  "/inventory/current",
  verifyToken,
  authorize(ROLES.ADMIN),
  ReportController.getCurrentStockReport
);

router.get(
  "/inventory/low-stock",
  verifyToken,
  authorize(ROLES.ADMIN),
  ReportController.getLowStockReport
);

router.get(
  "/inventory/out-of-stock",
  verifyToken,
  authorize(ROLES.ADMIN),
  ReportController.getOutOfStockReport
);

router.get(
  "/inventory/movement",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(ReportValidation.inventoryMovementReportSchema),
  ReportController.getInventoryMovementReport
);

// Expense Report Gateway Endpoint
router.get(
  "/expenses",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(ReportValidation.expenseReportSchema),
  ReportController.getExpenseReport
);

// Revenue Report Gateway Path
router.get(
  "/revenue",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(ReportValidation.revenueReportSchema),
  ReportController.getRevenueReport
);

// Profit & Loss Gateway Path Route
router.get(
  "/profit-loss",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(ReportValidation.profitLossReportSchema),
  ReportController.getProfitLossReport
);

// Customer Due Report Gateway Path Route
router.get(
  "/customer-due",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(ReportValidation.customerDueReportSchema),
  ReportController.getCustomerDueReport
);

// Supplier Due Report Gateway Path Route
router.get(
  "/supplier-due",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(ReportValidation.supplierDueReportSchema),
  ReportController.getSupplierDueReport
);

router.get(
  "/dashboard",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  handleGetDashboard
);

// FIX: Convert default export to strict explicit named export
export const ReportRoutes = router;

