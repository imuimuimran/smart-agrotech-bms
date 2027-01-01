import express from "express";
import validateRequest from "../../middlewares/validate.middleware.js";
import verifyToken from "../../middlewares/auth.middleware.js";
import authorize from "../../middlewares/authorize.middleware.js";
import ROLES from "../../constants/roles.js";
import { PurchaseReturnController } from "./purchaseReturn.controller.js";
import {
  createPurchaseReturnRequestSchema,
  purchaseReturnPublicIdParamSchema,
  rejectPurchaseReturnSchema,
} from "./purchaseReturn.validation.js";
import {
  handleListPurchaseReturns,
  handleGetPurchaseReturnDetails,
  handleGetPurchaseReturnEligibility,
} from "./purchaseReturn.queries.js";

const router = express.Router();

router.post(
  "/returns",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  validateRequest(createPurchaseReturnRequestSchema),
  PurchaseReturnController.createPurchaseReturn
);

// Read endpoints
router.get("/returns", verifyToken, authorize(ROLES.ADMIN, ROLES.MODERATOR), handleListPurchaseReturns);
router.get(
  "/returns/eligible/:receiptId",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  handleGetPurchaseReturnEligibility
);
router.get("/returns/:publicId", verifyToken, authorize(ROLES.ADMIN, ROLES.MODERATOR), handleGetPurchaseReturnDetails);

router.post(
  "/returns/:publicId/submit",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  validateRequest(purchaseReturnPublicIdParamSchema),
  PurchaseReturnController.submitPurchaseReturn
);

router.post(
  "/returns/:publicId/approve",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(purchaseReturnPublicIdParamSchema),
  PurchaseReturnController.approvePurchaseReturn
);

router.post(
  "/returns/:publicId/reject",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(rejectPurchaseReturnSchema),
  PurchaseReturnController.rejectPurchaseReturn
);

router.post(
  "/returns/:publicId/cancel",
  verifyToken,
  authorize(ROLES.ADMIN, ROLES.MODERATOR),
  validateRequest(purchaseReturnPublicIdParamSchema),
  PurchaseReturnController.cancelPurchaseReturn
);

// NEW: this route was commented out, so approved returns could never be completed
router.post(
  "/returns/:publicId/process",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(purchaseReturnPublicIdParamSchema),
  PurchaseReturnController.processPurchaseReturn
);

export const purchaseReturnRoutes = router;