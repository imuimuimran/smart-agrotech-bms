// src/pages/invoices/invoiceShared.js
export const INVOICE_STATUS_LABELS = {
  DRAFT: "Draft",
  MATCHED: "Matched",
  VARIANCE_FOUND: "Variance found",
  UNDER_REVIEW: "Under review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
};

export function invoiceVariant(status) {
  if (["MATCHED", "APPROVED", "PAID"].includes(status)) return "success";
  if (["VARIANCE_FOUND", "UNDER_REVIEW", "PARTIALLY_PAID"].includes(status)) return "warning";
  if (status === "REJECTED") return "danger";
  return "neutral";
}

export const MATCH_LABELS = {
  NOT_STARTED: "Not matched yet",
  MATCHED: "Matched",
  VARIANCE: "Variance",
  BLOCKED: "Blocked",
  IN_PROGRESS: "In progress",
  PARTIAL_MATCH: "Partial match",
};

export const PAYMENT_METHODS = ["Cash", "Bank Transfer", "bKash", "Nagad", "Rocket", "Cheque"];

export const AP_STATUS_LABELS = {
  OPEN: "Open",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
  CANCELLED: "Cancelled",
};

export function apVariant(status) {
  if (status === "PAID") return "success";
  if (status === "PARTIALLY_PAID") return "warning";
  if (status === "CANCELLED") return "neutral";
  return "danger";
}

export function newIdempotencyKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}