// src/pages/returns/returnShared.js
export const RETURN_STATUS_LABELS = {
    DRAFT: "Draft",
    PENDING_APPROVAL: "Waiting for approval",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    PROCESSING: "Processing",
    COMPLETED: "Stock received",
    CANCELLED: "Cancelled",
};

export function returnStatusVariant(status) {
    if (["APPROVED", "COMPLETED"].includes(status)) return "success";
    if (["PENDING_APPROVAL", "PROCESSING"].includes(status)) return "warning";
    if (["REJECTED", "CANCELLED"].includes(status)) return "danger";
    return "neutral";
}

export const RETURN_TYPE_LABELS = {
    RETURN: "Return",
    EXCHANGE: "Exchange",
};

// Purchase returns use different wording: goods leave the warehouse instead of entering it.
export const PURCHASE_RETURN_STATUS_LABELS = {
    DRAFT: "Draft",
    PENDING_APPROVAL: "Waiting for approval",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    PROCESSING: "Processing",
    COMPLETED: "Goods sent back",
    CANCELLED: "Cancelled",
};