import { z } from "zod";
import express from "express";

import {
  handleListPurchaseInvoices,
  handleGetPurchaseInvoiceDetails,
  handleListAccountsPayable,
} from "./invoice.queries.js";

import * as purchaseController from "./purchase.controller.js";

import { createPurchaseInvoiceSchema } from "./purchase.validation.js";

import verifyToken from "../../middlewares/auth.middleware.js";
import authorize from "../../middlewares/authorize.middleware.js";
import validateRequest from "../../middlewares/validate.middleware.js";

import ROLES from "../../constants/roles.js";

import {
  handleListPurchaseOrders,
  handleGetPurchaseOrderDetails,
} from "./purchaseOrder.queries.js";

import {
  handleListGoodsReceipts,
  handleGetGoodsReceiptDetails,
} from "./goodsReceipt.queries.js";

const createInvoiceRequestSchema = z.object({ body: createPurchaseInvoiceSchema });

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Purchase Order - Base Routes
|--------------------------------------------------------------------------
*/

// Create a new Purchase Order
router.post(
  "/",
  verifyToken,
  purchaseController.handleCreatePO
);

// Get Purchase Orders
router.get(
  "/",
  verifyToken,
  // purchaseController.handleGetPOs
  handleListPurchaseOrders
);

/*
|--------------------------------------------------------------------------
| Purchase Order - Lifecycle Commands
|--------------------------------------------------------------------------
*/

// Submit Purchase Order for review
router.post(
  "/:id/submit",
  verifyToken,
  purchaseController.handleSubmitPO
);

// Start Purchase Order review
router.post(
  "/:id/start-review",
  verifyToken,
  purchaseController.handleStartPOReview
);

// Approve Purchase Order
// The service applies its amount-based approval-role rule.
router.post(
  "/:id/approve",
  verifyToken,
  purchaseController.handleApprovePO
);

// Reject Purchase Order
router.post(
  "/:id/reject",
  verifyToken,
  purchaseController.handleRejectPO
);

// Revise a rejected Purchase Order
router.post(
  "/:id/revise",
  verifyToken,
  purchaseController.handleReviseRejectedPO
);



router.get("/:id([0-9a-fA-F]{24})", verifyToken, handleGetPurchaseOrderDetails);

router.post(
  "/:id/cancel",
  verifyToken,
  authorize(ROLES.ADMIN),
  purchaseController.handleCancelPO
);


/*
|--------------------------------------------------------------------------
| Purchase Order - Supplier Communication
|--------------------------------------------------------------------------
*/

// Send Purchase Order to supplier
router.post(
  "/:id/send",
  verifyToken,
  purchaseController.handleSendPOToSupplier
);

/*
 * Supplier response currently uses the existing controller contract.
 *
 * IMPORTANT:
 * The controller accepts req.body.supplierId as a fallback when
 * req.supplier is unavailable. verifyToken authenticates a normal user,
 * but does not prove that the caller represents that supplier.
 *
 * Before enabling supplier self-service, implement supplier-specific
 * authentication that sets req.supplier, and remove the body fallback
 * from handleSupplierResponseSubmission.
 */
router.post(
  "/:id/supplier-response",
  verifyToken,
  purchaseController.handleSupplierResponseSubmission
);

/*
|--------------------------------------------------------------------------
| Goods Receipt Note (GRN)
|--------------------------------------------------------------------------
*/

// Initialize a Goods Receipt
router.post(
  "/goods-receipts",
  verifyToken,
  purchaseController.handleInitializeReceipt
);

// Submit inspection and finalize Goods Receipt
router.post(
  "/goods-receipts/:id/inspection",
  verifyToken,
  purchaseController.handleFinalizeReceiptInspection
);

router.get(
  "/goods-receipts", 
  verifyToken, 
  handleListGoodsReceipts
);
router.get(
  "/goods-receipts/:id([0-9a-fA-F]{24})", 
  verifyToken, 
  handleGetGoodsReceiptDetails 
);

/*
|--------------------------------------------------------------------------
| Receiving Discrepancies
|--------------------------------------------------------------------------
*/

// Raise a receiving discrepancy
router.post(
  "/goods-receipts/:receiptId/discrepancies",
  verifyToken,
  purchaseController.handleRaiseDiscrepancy
);

// Propose discrepancy resolution
router.post(
  "/receiving-discrepancies/:id/resolve",
  verifyToken,
  purchaseController.handleProposeResolution
);

/*
|--------------------------------------------------------------------------
| Purchase Invoices
|--------------------------------------------------------------------------
*/

// Create Purchase Invoice
router.post(
  "/purchase-invoices",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  validateRequest(createInvoiceRequestSchema),
  purchaseController.handleCreatePurchaseInvoice
);

router.get("/purchase-invoices", verifyToken, handleListPurchaseInvoices);
router.get("/purchase-invoices/:id([0-9a-fA-F]{24})", verifyToken, handleGetPurchaseInvoiceDetails);

// Match Purchase Invoice
router.post(
  "/purchase-invoices/:id/match",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  purchaseController.handleMatchPurchaseInvoice
);

// Approve Purchase Invoice
router.post(
  "/purchase-invoices/:id/approve",
  verifyToken,
  authorize(ROLES.MANAGER, ROLES.ADMIN),
  purchaseController.handleApprovePurchaseInvoice
);

// Reject Purchase Invoice
router.post(
  "/purchase-invoices/:id/reject",
  verifyToken,
  authorize(ROLES.MANAGER, ROLES.ADMIN),
  purchaseController.handleRejectPurchaseInvoice
);

// Revise Purchase Invoice
router.post(
  "/purchase-invoices/:id/revise",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  purchaseController.handleRevisePurchaseInvoice
);

// Post Purchase Invoice to Accounts Payable
router.post(
  "/purchase-invoices/:id/post-to-ap",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.FINANCE_MANAGER),
  purchaseController.handlePostInvoiceToAP
);

// Record Purchase Invoice Payment
router.post(
  "/purchase-invoices/:id/payment",
  verifyToken,
  authorize(ROLES.ADMIN),
  purchaseController.handleRecordInvoicePayment
);

/*
|--------------------------------------------------------------------------
| Purchase Order - History and Audit
|--------------------------------------------------------------------------
*/

// Get Purchase Order communication history
router.get(
  "/:id/communications",
  verifyToken,
  purchaseController.handleGetPOCommunications
);

// Get Purchase Order approval history
router.get(
  "/:id/approval-history",
  verifyToken,
  purchaseController.handleGetPOHistory
);

/*
|--------------------------------------------------------------------------
| Accounts Payable
|--------------------------------------------------------------------------
*/

// Get supplier due dashboard
router.get(
  "/accounts-payable/supplier-due",
  verifyToken,
  authorize(ROLES.MANAGER, ROLES.ADMIN),
  purchaseController.handleGetSupplierDueDashboard
);

router.get(
  "/accounts-payable",
  verifyToken,
  authorize(ROLES.ADMIN),
  handleListAccountsPayable
);

export default router;
