import { z } from "zod";
import {
  PURCHASE_RETURN_TYPE,
  PURCHASE_RETURN_TYPE_LIST,
} from "./purchaseReturn.constants.js";

// Note: the old pattern ended in `\$`, which demanded a literal "$" character,
// so no real id could ever pass.
const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId reference format.");

const positiveIntegerSchema = z
  .number()
  .int("Quantity must be an integer")
  .min(1, "Quantity must be at least 1");

// The server rebuilds names, SKUs, costs and totals from the goods receipt and the product
// list, so the client only needs to say WHAT is being returned and WHY.
export const purchaseReturnItemSchema = z.object({
  productId: objectIdSchema,
  returnQuantity: positiveIntegerSchema,
  reason: z.string().trim().min(1, "Return item reason is required"),
});

export const replacementItemSchema = z.object({
  productId: objectIdSchema,
  quantity: positiveIntegerSchema,
});

export const createPurchaseReturnSchema = z
  .object({
    supplierId: objectIdSchema,
    purchaseId: objectIdSchema,
    goodsReceiptId: objectIdSchema,
    discrepancyId: objectIdSchema.optional(),
    warehouseId: objectIdSchema,
    returnType: z.enum(PURCHASE_RETURN_TYPE_LIST),
    items: z.array(purchaseReturnItemSchema).min(1, "At least one return item is required"),
    replacementItems: z.array(replacementItemSchema).default([]),
    reason: z.string().trim().min(1, "Return reason is required"),
    remarks: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.returnType === PURCHASE_RETURN_TYPE.RETURN && data.replacementItems.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["replacementItems"],
        message: "Replacement items are not allowed for a RETURN",
      });
    }
    if (data.returnType === PURCHASE_RETURN_TYPE.EXCHANGE && data.replacementItems.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["replacementItems"],
        message: "Replacement items are required for an EXCHANGE",
      });
    }
  });

// validateRequest expects schemas shaped { body, params, query }
export const createPurchaseReturnRequestSchema = z.object({ body: createPurchaseReturnSchema });

export const purchaseReturnPublicIdParamSchema = z.object({
  params: z.object({
    publicId: z.string().trim().min(1, "Public purchase return ID parameter is required."),
  }),
});

export const rejectPurchaseReturnSchema = z.object({
  params: z.object({
    publicId: z.string().trim().min(1, "Public purchase return ID parameter is required."),
  }),
  body: z.object({
    reason: z
      .string()
      .trim()
      .min(5, "An explicit rejection reason of at least 5 characters is required."),
  }),
});