// src/modules/purchases/purchaseOrder.queries.js
// Read endpoints for Purchase Orders (list + full details).
import mongoose from "mongoose";

import { PurchaseOrder } from "./purchase.model.js";
import { PurchaseOrderApproval } from "./purchaseApproval.model.js";
import { PurchaseOrderCommunication } from "./purchaseCommunication.model.js";
import { SupplierResponse } from "./supplierResponse.model.js";
import { GoodsReceipt } from "./goodsReceipt.model.js";
import { PO_STATUS } from "./purchase.constants.js";

// Mongo returns money as Decimal128 ({ $numberDecimal: "12.00" }); the UI wants plain numbers.
const num = (value) =>
  value === undefined || value === null ? 0 : Number(value.toString());

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const serializeItem = (item) => ({
  productId: String(item.productId),
  productName: item.productNameSnapshot,
  sku: item.skuSnapshot,
  orderedQuantity: item.orderedQuantity,
  expectedUnitCost: num(item.expectedUnitCost),
  discount: num(item.discount),
  tax: num(item.tax),
  lineTotal: num(item.lineTotal),
});

const serializePO = (po) => ({
  _id: String(po._id),
  poNumber: po.poNumber,
  status: po.status,
  version: po.version,
  supplier: po.supplierId || null,
  orderDate: po.orderDate,
  expectedDeliveryDate: po.expectedDeliveryDate,
  items: (po.items || []).map(serializeItem),
  subtotal: num(po.subtotal),
  shippingCost: num(po.shippingCost),
  otherCharges: num(po.otherCharges),
  grandTotal: num(po.grandTotal),
  notes: po.notes || "",
  supplierResponseStatus: po.supplierResponseStatus || null,
  createdBy: po.createdBy || null,
  approvedBy: po.approvedBy || null,
  approvedAt: po.approvedAt || null,
  createdAt: po.createdAt,
  updatedAt: po.updatedAt,
});

export const handleListPurchaseOrders = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

    const filter = {};
    if (req.query.status && Object.values(PO_STATUS).includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.supplierId && mongoose.isValidObjectId(req.query.supplierId)) {
      filter.supplierId = req.query.supplierId;
    }
    if (req.query.search) {
      filter.poNumber = {
        $regex: escapeRegex(String(req.query.search).trim()),
        $options: "i",
      };
    }

    const [rows, total] = await Promise.all([
      PurchaseOrder.find(filter)
        .populate("supplierId", "publicId supplierName companyName")
        .populate("createdBy", "name")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      PurchaseOrder.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Purchase orders fetched successfully.",
      data: rows.map(serializePO),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

export const handleGetPurchaseOrderDetails = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findById(req.params.id)
      .populate(
        "supplierId",
        "publicId supplierName companyName email phone paymentTerms"
      )
      .populate("createdBy", "name email role")
      .populate("approvedBy", "name email role")
      .lean();

    if (!po) {
      return res
        .status(404)
        .json({ success: false, message: "Purchase order not found." });
    }

    const [approvals, communications, supplierResponses, receipts] =
      await Promise.all([
        PurchaseOrderApproval.find({ purchaseOrderId: po._id })
          .populate("performedBy", "name role")
          .sort({ performedAt: 1 })
          .lean(),
        PurchaseOrderCommunication.find({ purchaseOrderId: po._id })
          .sort({ createdAt: -1 })
          .lean(),
        SupplierResponse.find({ purchaseOrderId: po._id })
          .sort({ createdAt: -1 })
          .lean(),
        GoodsReceipt.find({ purchaseOrderId: po._id })
          .populate("warehouseId", "publicId warehouseName")
          .sort({ createdAt: -1 })
          .lean(),
      ]);

    // Units already accepted into stock through finalized receipts, per product.
    const receivedMap = {};
    receipts
      .filter((r) => r.status === "FINALIZED")
      .forEach((r) =>
        (r.items || []).forEach((item) => {
          const key = String(item.productId);
          receivedMap[key] = (receivedMap[key] || 0) + (item.acceptedQuantity || 0);
        })
      );

    const serialized = serializePO(po);
    serialized.items = serialized.items.map((item) => ({
      ...item,
      receivedQuantity: receivedMap[item.productId] || 0,
    }));

    return res.status(200).json({
      success: true,
      message: "Purchase order fetched successfully.",
      data: {
        ...serialized,
        approvals,
        communications,
        supplierResponses,
        receipts: receipts.map((r) => ({
          _id: String(r._id),
          receiptNumber: r.receiptNumber,
          status: r.status,
          inspectionStatus: r.inspectionStatus,
          warehouse: r.warehouseId || null,
          receivedAt: r.receivedAt,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};