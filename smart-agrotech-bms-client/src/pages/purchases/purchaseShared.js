// src/pages/purchases/purchaseShared.js
export const PO_STATUS_LABELS = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SENT_TO_SUPPLIER: "Sent to supplier",
  READY_FOR_FULFILLMENT: "Ready to receive",
  PARTIALLY_RECEIVED: "Partially received",
  FULLY_RECEIVED: "Fully received",
  CANCELLED: "Cancelled",
  CLOSED: "Closed",
};

export function statusVariant(status) {
  if (["APPROVED", "READY_FOR_FULFILLMENT", "FULLY_RECEIVED"].includes(status)) return "success";
  if (["SUBMITTED", "UNDER_REVIEW", "SENT_TO_SUPPLIER", "PARTIALLY_RECEIVED"].includes(status)) return "warning";
  if (["REJECTED", "CANCELLED"].includes(status)) return "danger";
  return "neutral";
}

export function formatAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export function getRole(user) {
  const raw = user?.role?.name ?? user?.role ?? "";
  return String(raw).trim().toLowerCase();
}

// Turns a Zod "format()" error object ({ _errors: [], field: { _errors: [] } }) into readable lines.
function flattenFormattedErrors(node, path = []) {
  if (!node || typeof node !== "object") return [];
  const lines = [];
  if (Array.isArray(node._errors)) {
    node._errors.forEach((message) => {
      lines.push(path.length ? `${path.join(".")}: ${message}` : message);
    });
  }
  Object.entries(node).forEach(([key, value]) => {
    if (key !== "_errors") lines.push(...flattenFormattedErrors(value, [...path, key]));
  });
  return lines;
}

export function getErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (Array.isArray(data?.details) && data.details.length) return data.details.join(" ");
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors.map((item) => item?.message || item?.msg || String(item)).join(" ");
  }
  if (data?.errors && typeof data.errors === "object") {
    const lines = flattenFormattedErrors(data.errors);
    if (lines.length) return lines.join(" ");
  }
  if (typeof data?.message === "string" && data.message.trim()) return data.message;
  if (error?.message === "Network Error") return "Could not connect to the server. Check that the backend is running.";
  return error?.message || fallback;
}

export const RECEIPT_STATUS_LABELS = {
  DRAFT: "Awaiting inspection",
  FINALIZED: "Posted to stock",
  CANCELLED: "Cancelled",
};

export const INSPECTION_LABELS = {
  PENDING: "Pending",
  NOT_REQUIRED: "Not required",
  PASSED: "Passed",
  PARTIALLY_PASSED: "Partially passed",
  FAILED: "Failed",
};

export function receiptVariant(status) {
  if (status === "FINALIZED") return "success";
  if (status === "DRAFT") return "warning";
  if (status === "CANCELLED") return "danger";
  return "neutral";
}

export function inspectionVariant(result) {
  if (result === "PASSED") return "success";
  if (result === "PARTIALLY_PASSED" || result === "PENDING") return "warning";
  if (result === "FAILED") return "danger";
  return "neutral";
}

export function formatLabel(text) {
  return String(text || "—")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}