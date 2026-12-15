// src/modules/purchases/goodsReceipt.queries.js
// Read endpoints for Goods Receipts (list + full details with discrepancies).
import mongoose from "mongoose";

import { GoodsReceipt } from "./goodsReceipt.model.js";
import { PurchaseReceivingDiscrepancy } from "./purchaseDiscrepancy.model.js";
import { DiscrepancyResolution } from "./discrepancyResolution.model.js";
import { GRN_LIFECYCLE } from "./purchase.constants.js";

const num = (value) =>
  value === undefined || value === null ? 0 : Number(value.toString());

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const serializeItem = (item) => ({
  productId: String(item.productId),
  productName: item.productNameSnapshot,
  sku: item.skuSnapshot,
  orderedQuantity: item.orderedQuantity,
  receivedQuantity: item.receivedQuantity,
  acceptedQuantity: item.acceptedQuantity || 0,
  rejectedQuantity: item.rejectedQuantity || 0,
  condition: item.condition,
  batchNumber: item.batchNumber || "",
  unitCost: num(item.unitCost),
});

const serializeReceipt = (r) => ({
  _id: String(r._id),
  receiptNumber: r.receiptNumber,
  status: r.status,
  inspectionStatus: r.inspectionStatus,
  postingStatus: r.postingStatus,
  purchaseOrder: r.purchaseOrderId || null,
  supplier: r.supplierId || null,
  warehouse: r.warehouseId || null,
  supplierDeliveryReference: r.supplierDeliveryReference,
  receivedBy: r.receivedBy || null,
  receivedAt: r.receivedAt,
  postedAt: r.postedAt || null,
  notes: r.notes || "",
  items: (r.items || []).map(serializeItem),
  inspection: r.inspection || null,
  createdAt: r.createdAt,
});

const populateReceipt = (query) =>
  query
    .populate("purchaseOrderId", "poNumber status")
    .populate("supplierId", "publicId supplierName companyName")
    .populate("warehouseId", "publicId warehouseName warehouseCode")
    .populate("receivedBy", "name")
    .populate("inspection.inspectedBy", "name");

export const handleListGoodsReceipts = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

    const filter = {};
    if (req.query.status && Object.values(GRN_LIFECYCLE).includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.purchaseOrderId && mongoose.isValidObjectId(req.query.purchaseOrderId)) {
      filter.purchaseOrderId = req.query.purchaseOrderId;
    }
    if (req.query.search) {
      filter.receiptNumber = {
        $regex: escapeRegex(String(req.query.search).trim()),
        $options: "i",
      };
    }

    const [rows, total] = await Promise.all([
      populateReceipt(GoodsReceipt.find(filter))
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      GoodsReceipt.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Goods receipts fetched successfully.",
      data: rows.map(serializeReceipt),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

export const handleGetGoodsReceiptDetails = async (req, res, next) => {
  try {
    const receipt = await populateReceipt(GoodsReceipt.findById(req.params.id)).lean();

    if (!receipt) {
      return res
        .status(404)
        .json({ success: false, message: "Goods receipt not found." });
    }

    const discrepancies = await PurchaseReceivingDiscrepancy.find({
      goodsReceiptId: receipt._id,
    })
      .sort({ createdAt: -1 })
      .lean();

    const resolutions = discrepancies.length
      ? await DiscrepancyResolution.find({
          discrepancyId: { $in: discrepancies.map((d) => d._id) },
        })
          .sort({ createdAt: 1 })
          .lean()
      : [];

    return res.status(200).json({
      success: true,
      message: "Goods receipt fetched successfully.",
      data: {
        ...serializeReceipt(receipt),
        discrepancies: discrepancies.map((d) => ({
          _id: String(d._id),
          discrepancyNumber: d.discrepancyNumber,
          type: d.type,
          severity: d.severity,
          status: d.status,
          description: d.description,
          quantityImpact: d.quantityImpact,
          estimatedValueImpact: num(d.estimatedValueImpact),
          createdAt: d.createdAt,
          resolutions: resolutions
            .filter((r) => String(r.discrepancyId) === String(d._id))
            .map((r) => ({
              _id: String(r._id),
              type: r.type,
              quantity: r.quantity,
              productId: String(r.productId),
              value: num(r.value),
              status: r.status,
              notes: r.notes || "",
              createdAt: r.createdAt,
            })),
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};