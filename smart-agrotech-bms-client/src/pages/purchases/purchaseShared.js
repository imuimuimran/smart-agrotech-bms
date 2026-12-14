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

export function getErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (Array.isArray(data?.details) && data.details.length) return data.details.join(" ");
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors.map((item) => item?.message || item?.msg || String(item)).join(" ");
  }
  if (typeof data?.message === "string" && data.message.trim()) return data.message;
  if (error?.message === "Network Error") return "Could not connect to the server. Check that the backend is running.";
  return error?.message || fallback;
}