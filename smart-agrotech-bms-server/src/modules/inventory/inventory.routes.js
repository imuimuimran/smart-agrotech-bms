import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import verifyToken from "../../middlewares/auth.middleware.js";
import authorize from "../../middlewares/authorize.middleware.js";
import validateRequest from "../../middlewares/validate.middleware.js";
import ROLES from "../../constants/roles.js";
import catchAsync from "../../shared/catchAsync.js";
import sendResponse from "../../shared/sendResponse.js";
import { InventoryService } from "./inventory.service.js";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/);
const schema = z.object({
  body: z.object({
    productId: objectId,
    warehouseId: objectId,
    quantity: z.number().int().positive(),
    unitCost: z.number().min(0),
    remarks: z.string().trim().max(500).optional(),
  }).strict(),
});

const router = Router();

router.post(
  "/adjustments",
  verifyToken,
  authorize(ROLES.ADMIN),
  validateRequest(schema),
  catchAsync(async (req, res) => {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(() =>
        InventoryService.adjustStock({
          ...req.body,
          referenceId: new mongoose.Types.ObjectId(),
          postedBy: req.user.id,
          session,
        })
      );
    } finally {
      await session.endSession();
    }
    sendResponse({ res, statusCode: 201, message: "Stock added." });
  })
);

export const inventoryRoutes = router;