// src/modules/purchases/invoice.queries.js
// Read endpoints for Purchase Invoices and Accounts Payable.
import mongoose from "mongoose";

import { PurchaseInvoice } from "./purchaseInvoice.model.js";
import { PurchaseOrder } from "./purchase.model.js";
import { GoodsReceipt } from "./goodsReceipt.model.js";
import { AccountsPayable } from "./accountsPayable.model.js";
import { PurchasePayment } from "./purchasePayment.model.js";
import { AP_LIFECYCLE, PURCHASE_INVOICE_STATUS } from "./purchase.constants.js";

const num = (value) =>
  value === undefined || value === null ? 0 : Number(value.toString());

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const serializeInvoiceRow = (inv) => ({
  _id: String(inv._id),
  invoiceNumber: inv.invoiceNumber,
  supplierInvoiceNumber: inv.supplierInvoiceNumber,
  supplier: inv.supplierId || null,
  purchaseOrder: inv.purchaseOrderId || null,
  invoiceDate: inv.invoiceDate,
  dueDate: inv.dueDate,
  currency: inv.currency,
  grandTotal: num(inv.grandTotal),
  status: inv.status || "DRAFT",
  matchingStatus: inv.matchingStatus,
  matchingResult: inv.matchingResult || null,
  approvalStatus: inv.approvalStatus,
  paymentStatus: inv.paymentStatus,
  postedToAp: Boolean(inv.accountsPayableId),
  createdAt: inv.createdAt,
});

export const handleListPurchaseInvoices = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

    const filter = {};
    if (
      req.query.status &&
      Object.values(PURCHASE_INVOICE_STATUS).includes(req.query.status)
    ) {
      filter.status = req.query.status;
    }
    if (req.query.supplierId && mongoose.isValidObjectId(req.query.supplierId)) {
      filter.supplierId = req.query.supplierId;
    }
    if (req.query.search) {
      const pattern = { $regex: escapeRegex(String(req.query.search).trim()), $options: "i" };
      filter.$or = [{ invoiceNumber: pattern }, { supplierInvoiceNumber: pattern }];
    }

    const [rows, total] = await Promise.all([
      PurchaseInvoice.find(filter)
        .populate("supplierId", "publicId supplierName companyName")
        .populate("purchaseOrderId", "poNumber")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      PurchaseInvoice.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Purchase invoices fetched successfully.",
      data: rows.map(serializeInvoiceRow),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

export const handleGetPurchaseInvoiceDetails = async (req, res, next) => {
  try {
    const invoice = await PurchaseInvoice.findById(req.params.id)
      .populate("supplierId", "publicId supplierName companyName email phone")
      .populate("purchaseOrderId", "poNumber status")
      .populate("createdBy", "name")
      .populate("approvalHistory.performedBy", "name role")
      .lean();

    if (!invoice) {
      return res
        .status(404)
        .json({ success: false, message: "Purchase invoice not found." });
    }

    const [po, receipts, ap, payments] = await Promise.all([
      PurchaseOrder.findById(invoice.purchaseOrderId?._id || invoice.purchaseOrderId).lean(),
      GoodsReceipt.find({ _id: { $in: invoice.goodsReceiptIds || [] } })
        .select("receiptNumber status items")
        .lean(),
      invoice.accountsPayableId
        ? AccountsPayable.findById(invoice.accountsPayableId).lean()
        : null,
      PurchasePayment.find({ purchaseInvoiceId: invoice._id })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    // Three-way comparison: what was ordered, what was accepted, what was invoiced.
    const poMap = {};
    (po?.items || []).forEach((item) => {
      poMap[String(item.productId)] = item;
    });
    const acceptedMap = {};
    receipts.forEach((r) =>
      (r.items || []).forEach((item) => {
        const key = String(item.productId);
        acceptedMap[key] = (acceptedMap[key] || 0) + (item.acceptedQuantity || 0);
      })
    );

    const comparison = (invoice.items || []).map((item) => {
      const key = String(item.productId);
      const poItem = poMap[key];
      return {
        productId: key,
        productName: item.productNameSnapshot,
        sku: item.skuSnapshot,
        orderedQuantity: poItem ? poItem.orderedQuantity : 0,
        acceptedQuantity: acceptedMap[key] || 0,
        invoicedQuantity: item.invoicedQuantity,
        poUnitPrice: poItem ? num(poItem.expectedUnitCost) : 0,
        invoiceUnitPrice: num(item.unitPrice),
        lineTotal: num(item.lineTotal),
      };
    });

    return res.status(200).json({
      success: true,
      message: "Purchase invoice fetched successfully.",
      data: {
        ...serializeInvoiceRow(invoice),
        purchaseOrderStatus: invoice.purchaseOrderId?.status || null,
        supplierContact: {
          email: invoice.supplierId?.email || "",
          phone: invoice.supplierId?.phone || "",
        },
        createdBy: invoice.createdBy || null,
        notes: invoice.notes || "",
        subtotal: num(invoice.subtotal),
        discountAmount: num(invoice.discountAmount),
        taxAmount: num(invoice.taxAmount),
        shippingCost: num(invoice.shippingCost),
        additionalCharges: num(invoice.additionalCharges),
        receipts: receipts.map((r) => ({ _id: String(r._id), receiptNumber: r.receiptNumber })),
        comparison,
        approvalHistory: invoice.approvalHistory || [],
        accountsPayable: ap
          ? {
              _id: String(ap._id),
              apNumber: ap.apNumber,
              status: ap.status,
              payableAmount: num(ap.payableAmount),
              paidAmount: num(ap.paidAmount),
              outstandingAmount: num(ap.outstandingAmount),
              dueDate: ap.dueDate,
            }
          : null,
        payments: payments.map((p) => ({
          _id: String(p._id),
          paymentNumber: p.paymentNumber,
          amount: num(p.amount),
          paymentMethod: p.paymentMethod,
          reference: p.reference || "",
          comment: p.comment || "",
          paymentDate: p.paymentDate,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const handleListAccountsPayable = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

    const filter = {};
    if (req.query.status && Object.values(AP_LIFECYCLE).includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.supplierId && mongoose.isValidObjectId(req.query.supplierId)) {
      filter.supplierId = req.query.supplierId;
    }

    const [rows, total] = await Promise.all([
      AccountsPayable.find(filter)
        .populate("supplierId", "publicId supplierName companyName")
        .populate("purchaseInvoiceId", "invoiceNumber supplierInvoiceNumber")
        .sort({ dueDate: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AccountsPayable.countDocuments(filter),
    ]);

    const now = new Date();
    return res.status(200).json({
      success: true,
      message: "Accounts payable fetched successfully.",
      data: rows.map((ap) => ({
        _id: String(ap._id),
        apNumber: ap.apNumber,
        supplier: ap.supplierId || null,
        invoice: ap.purchaseInvoiceId || null,
        payableAmount: num(ap.payableAmount),
        paidAmount: num(ap.paidAmount),
        outstandingAmount: num(ap.outstandingAmount),
        dueDate: ap.dueDate,
        status: ap.status,
        isOverdue: ap.status !== AP_LIFECYCLE.PAID && new Date(ap.dueDate) < now,
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};