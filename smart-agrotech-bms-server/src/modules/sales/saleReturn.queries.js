// src/modules/sales/saleReturn.queries.js
// Read endpoints for sales returns: list, details and "what can still be returned" for a sale.
import mongoose from "mongoose";

import { Sale } from "./sale.model.js";
import { SaleReturn } from "./saleReturn.model.js";
import {
    SALE_RETURN_STATUS,
    SALE_RETURN_STATUS_LIST,
    SALE_RETURN_TYPE_LIST,
} from "./saleReturn.constants.js";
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
    customer: r.customerId || null,
    sale: r.saleId || null,
    warehouse: r.warehouseId || null,
    totalQuantity: r.totalQuantity,
    totalAmount: num(r.totalAmount),
    reason: r.reason,
    createdAt: r.createdAt,
    processedAt: r.processedAt || null,
});

export const handleListSaleReturns = async (req, res, next) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

        const filter = { isDeleted: false };
        if (SALE_RETURN_STATUS_LIST.includes(req.query.status)) filter.status = req.query.status;
        if (SALE_RETURN_TYPE_LIST.includes(req.query.returnType)) filter.returnType = req.query.returnType;
        if (req.query.search) {
            filter.returnNumber = {
                $regex: escapeRegex(String(req.query.search).trim()),
                $options: "i",
            };
        }

        const [rows, total] = await Promise.all([
            SaleReturn.find(filter)
                .populate("customerId", "publicId name")
                .populate("saleId", "publicId invoiceNumber")
                .populate("warehouseId", "publicId warehouseName")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            SaleReturn.countDocuments(filter),
        ]);

        return res.status(200).json({
            success: true,
            message: "Sales returns fetched successfully.",
            data: rows.map(serializeRow),
            meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
        });
    } catch (error) {
        return next(error);
    }
};

export const handleGetSaleReturnDetails = async (req, res, next) => {
    try {
        const saleReturn = await SaleReturn.findOne({
            publicId: req.params.publicId,
            isDeleted: false,
        })
            .populate("customerId", "publicId name phone email currentBalance")
            .populate("saleId", "publicId invoiceNumber")
            .populate("warehouseId", "publicId warehouseName")
            .populate("createdBy", "name")
            .populate("approvedBy", "name")
            .populate("processedBy", "name")
            .lean();

        if (!saleReturn) {
            return res.status(404).json({ success: false, message: "Sales return not found." });
        }

        const reconciliation = await ReturnFinancialReconciliation.findOne({
            sourceType: RETURN_FINANCIAL_SOURCE.SALES_RETURN,
            sourceReturnId: saleReturn._id,
        }).lean();

        let settlement = null;
        if (reconciliation) {
            const returnAmount = num(reconciliation.returnAmount);
            const replacementAmount = num(reconciliation.replacementAmount);
            const balanceAdjustment = num(reconciliation.balanceAdjustment);
            settlement = {
                reconciliationNumber: reconciliation.reconciliationNumber,
                reconciledAt: reconciliation.reconciledAt,
                returnAmount,
                replacementAmount,
                previousBalance: num(reconciliation.previousBalance),
                resultingBalance: num(reconciliation.resultingBalance),
                balanceAdjustment,
                // Money owed back to the customer once their due balance has been cleared
                refundAmount: round2(Math.max(0, returnAmount - replacementAmount + balanceAdjustment)),
                // Extra the customer must pay when the replacement costs more
                extraDue: round2(Math.max(0, balanceAdjustment)),
            };
        }

        return res.status(200).json({
            success: true,
            message: "Sales return fetched successfully.",
            data: {
                ...serializeRow(saleReturn),
                customer: saleReturn.customerId || null,
                remarks: saleReturn.remarks || "",
                createdBy: saleReturn.createdBy || null,
                approvedBy: saleReturn.approvedBy || null,
                approvedAt: saleReturn.approvedAt || null,
                processedBy: saleReturn.processedBy || null,
                items: (saleReturn.items || []).map((item) => ({
                    productId: String(item.productId),
                    productName: item.productNameSnapshot,
                    sku: item.skuSnapshot,
                    soldQuantity: item.soldQuantity,
                    returnQuantity: item.returnQuantity,
                    unitPrice: num(item.unitPrice),
                    lineTotal: num(item.lineTotal),
                    reason: item.reason,
                })),
                replacementItems: (saleReturn.replacementItems || []).map((item) => ({
                    productId: String(item.productId),
                    productName: item.productNameSnapshot,
                    sku: item.skuSnapshot,
                    quantity: item.quantity,
                    unitPrice: num(item.unitPrice),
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
 * What can still be returned from one sale. Only COMPLETED returns use up quantity.
 * The ids in the answer are exactly what the "create return" request needs.
 */
export const handleGetReturnEligibility = async (req, res, next) => {
    try {
        const sale = await Sale.findOne({ publicId: req.params.salePublicId, isDeleted: false })
            .populate("customerId", "publicId name")
            .populate("warehouseId", "publicId warehouseName")
            .lean();

        if (!sale) {
            return res.status(404).json({ success: false, message: "Sale not found." });
        }

        const returned = await SaleReturn.aggregate([
            {
                $match: {
                    saleId: new mongoose.Types.ObjectId(String(sale._id)),
                    status: SALE_RETURN_STATUS.COMPLETED,
                    isDeleted: false,
                },
            },
            { $unwind: "$items" },
            { $group: { _id: "$items.originalSaleItemId", quantity: { $sum: "$items.returnQuantity" } } },
        ]);
        const returnedMap = Object.fromEntries(returned.map((r) => [String(r._id), r.quantity]));

        const returnable = ["CONFIRMED", "COMPLETED"].includes(sale.status);

        return res.status(200).json({
            success: true,
            message: "Return eligibility fetched successfully.",
            data: {
                saleId: String(sale._id),
                salePublicId: sale.publicId,
                invoiceNumber: sale.invoiceNumber,
                saleStatus: sale.status,
                returnable,
                customer: sale.customerId
                    ? { _id: String(sale.customerId._id), name: sale.customerId.name }
                    : null,
                warehouse: sale.warehouseId
                    ? { _id: String(sale.warehouseId._id), name: sale.warehouseId.warehouseName }
                    : null,
                items: (sale.products || []).map((item) => {
                    const key = String(item._id);
                    const returnedQuantity = returnedMap[key] || 0;
                    return {
                        originalSaleItemId: key,
                        productId: String(item.productId),
                        productName: item.productName,
                        sku: item.sku,
                        soldQuantity: item.quantity,
                        returnedQuantity,
                        remainingQuantity: Math.max(0, item.quantity - returnedQuantity),
                        unitPrice: num(item.unitPrice),
                        unitCost: num(item.unitCost),
                    };
                }),
            },
        });
    } catch (error) {
        return next(error);
    }
};