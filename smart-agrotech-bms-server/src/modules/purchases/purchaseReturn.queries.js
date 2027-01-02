// src/modules/purchases/purchaseReturn.queries.js
// Read endpoints for purchase returns: list, details, and "what can still be returned"
// from one goods receipt.
import mongoose from "mongoose";

import { PurchaseReturn } from "./purchaseReturn.model.js";
import { GoodsReceipt } from "./goodsReceipt.model.js";
import {
    PURCHASE_RETURN_STATUS,
    PURCHASE_RETURN_STATUS_LIST,
    PURCHASE_RETURN_TYPE_LIST,
} from "./purchaseReturn.constants.js";
import ReturnFinancialReconciliation from "../accounting/returnFinancialReconciliation.model.js";
import { RETURN_FINANCIAL_SOURCE } from "../accounting/returnFinancialReconciliation.constants.js";

const num = (value) =>
    value === undefined || value === null ? 0 : Number(value.toString());

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const serializeRow = (r) => ({
    _id: String(r._id),
    publicId: r.publicId,
    returnNumber: r.returnNumber,
    returnType: r.returnType,
    status: r.status,
    supplier: r.supplierId || null,
    purchaseOrder: r.purchaseId || null,
    goodsReceipt: r.goodsReceiptId || null,
    warehouse: r.warehouseId || null,
    totalQuantity: r.totalQuantity,
    totalAmount: num(r.totalAmount),
    reason: r.reason,
    createdAt: r.createdAt,
    processedAt: r.processedAt || null,
});

const populateReturn = (query) =>
    query
        .populate("supplierId", "publicId supplierName companyName")
        .populate("purchaseId", "poNumber")
        .populate("goodsReceiptId", "receiptNumber")
        .populate("warehouseId", "publicId warehouseName");

export const handleListPurchaseReturns = async (req, res, next) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

        const filter = { isDeleted: false };
        if (PURCHASE_RETURN_STATUS_LIST.includes(req.query.status)) filter.status = req.query.status;
        if (PURCHASE_RETURN_TYPE_LIST.includes(req.query.returnType)) filter.returnType = req.query.returnType;
        if (req.query.search) {
            filter.returnNumber = {
                $regex: escapeRegex(String(req.query.search).trim()),
                $options: "i",
            };
        }

        const [rows, total] = await Promise.all([
            populateReturn(PurchaseReturn.find(filter))
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            PurchaseReturn.countDocuments(filter),
        ]);

        return res.status(200).json({
            success: true,
            message: "Purchase returns fetched successfully.",
            data: rows.map(serializeRow),
            meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
        });
    } catch (error) {
        return next(error);
    }
};

export const handleGetPurchaseReturnDetails = async (req, res, next) => {
    try {
        const purchaseReturn = await populateReturn(
            PurchaseReturn.findOne({ publicId: req.params.publicId, isDeleted: false })
        )
            .populate("createdBy", "name")
            .populate("approvedBy", "name")
            .populate("processedBy", "name")
            .lean();

        if (!purchaseReturn) {
            return res.status(404).json({ success: false, message: "Purchase return not found." });
        }

        const reconciliation = await ReturnFinancialReconciliation.findOne({
            sourceType: RETURN_FINANCIAL_SOURCE.PURCHASE_RETURN,
            sourceReturnId: purchaseReturn._id,
        }).lean();

        let settlement = null;
        if (reconciliation) {
            const returnAmount = num(reconciliation.returnAmount);
            const replacementAmount = num(reconciliation.replacementAmount);
            const balanceAdjustment = num(reconciliation.balanceAdjustment);
            const netCredit = round2(returnAmount - replacementAmount);
            // netCredit > 0: the supplier owes us credit. It first reduces what we still owe them;
            // anything left over is money the supplier must refund (or credit on the next order).
            const payableReduction = netCredit > 0 ? round2(-balanceAdjustment) : 0;
            settlement = {
                reconciliationNumber: reconciliation.reconciliationNumber,
                reconciledAt: reconciliation.reconciledAt,
                returnAmount,
                replacementAmount,
                previousOutstanding: num(reconciliation.previousBalance),
                resultingOutstanding: num(reconciliation.resultingBalance),
                payableReduction,
                supplierRefundDue: netCredit > 0 ? round2(netCredit - payableReduction) : 0,
                extraPayable: netCredit < 0 ? round2(Math.max(0, balanceAdjustment)) : 0,
            };
        }

        return res.status(200).json({
            success: true,
            message: "Purchase return fetched successfully.",
            data: {
                ...serializeRow(purchaseReturn),
                remarks: purchaseReturn.remarks || "",
                createdBy: purchaseReturn.createdBy || null,
                approvedBy: purchaseReturn.approvedBy || null,
                approvedAt: purchaseReturn.approvedAt || null,
                processedBy: purchaseReturn.processedBy || null,
                items: (purchaseReturn.items || []).map((item) => ({
                    productId: String(item.productId),
                    productName: item.productNameSnapshot,
                    sku: item.skuSnapshot,
                    receivedQuantity: item.receivedQuantity,
                    returnQuantity: item.returnQuantity,
                    unitCost: num(item.unitCost),
                    lineTotal: num(item.lineTotal),
                    reason: item.reason,
                })),
                replacementItems: (purchaseReturn.replacementItems || []).map((item) => ({
                    productId: String(item.productId),
                    productName: item.productNameSnapshot,
                    sku: item.skuSnapshot,
                    quantity: item.quantity,
                    unitCost: num(item.unitCost),
                    lineTotal: num(item.lineTotal),
                })),
                settlement,
            },
        });
    } catch (error) {
        return next(error);
    }
};

/**
 * What can still be returned from one goods receipt. Only COMPLETED returns use up quantity.
 * The ids in the answer are exactly what the "create return" request needs.
 */
export const handleGetPurchaseReturnEligibility = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.receiptId)) {
            return res.status(400).json({ success: false, message: "Invalid goods receipt id." });
        }

        const receipt = await GoodsReceipt.findById(req.params.receiptId)
            .populate("purchaseOrderId", "poNumber")
            .populate("supplierId", "publicId supplierName companyName")
            .populate("warehouseId", "publicId warehouseName")
            .lean();

        if (!receipt) {
            return res.status(404).json({ success: false, message: "Goods receipt not found." });
        }

        const returned = await PurchaseReturn.aggregate([
            {
                $match: {
                    goodsReceiptId: new mongoose.Types.ObjectId(String(receipt._id)),
                    status: PURCHASE_RETURN_STATUS.COMPLETED,
                    isDeleted: false,
                },
            },
            { $unwind: "$items" },
            { $group: { _id: "$items.productId", quantity: { $sum: "$items.returnQuantity" } } },
        ]);
        const returnedMap = Object.fromEntries(returned.map((r) => [String(r._id), r.quantity]));

        return res.status(200).json({
            success: true,
            message: "Return eligibility fetched successfully.",
            data: {
                goodsReceiptId: String(receipt._id),
                receiptNumber: receipt.receiptNumber,
                receiptStatus: receipt.status,
                returnable: receipt.status === "FINALIZED",
                purchaseOrder: receipt.purchaseOrderId
                    ? { _id: String(receipt.purchaseOrderId._id), poNumber: receipt.purchaseOrderId.poNumber }
                    : null,
                supplier: receipt.supplierId
                    ? {
                        _id: String(receipt.supplierId._id),
                        name: receipt.supplierId.supplierName || receipt.supplierId.companyName,
                    }
                    : null,
                warehouse: receipt.warehouseId
                    ? { _id: String(receipt.warehouseId._id), name: receipt.warehouseId.warehouseName }
                    : null,
                items: (receipt.items || [])
                    .filter((item) => (item.acceptedQuantity || 0) > 0)
                    .map((item) => {
                        const key = String(item.productId);
                        const returnedQuantity = returnedMap[key] || 0;
                        return {
                            productId: key,
                            productName: item.productNameSnapshot,
                            sku: item.skuSnapshot,
                            acceptedQuantity: item.acceptedQuantity,
                            returnedQuantity,
                            remainingQuantity: Math.max(0, item.acceptedQuantity - returnedQuantity),
                            unitCost: num(item.unitCost),
                        };
                    }),
            },
        });
    } catch (error) {
        return next(error);
    }
};