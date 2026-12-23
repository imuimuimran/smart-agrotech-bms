// src/pages/purchases/PurchaseDetailsPage.jsx
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { PurchaseService } from "../../services/purchaseService";
import { useAuth } from "../../hooks/useAuth";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import {
  PO_STATUS_LABELS,
  formatAmount,
  formatDate,
  formatDateTime,
  getErrorMessage,
  getRole,
  statusVariant,
} from "./purchaseShared";

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

const RESPONSE_TYPES = [
  { value: "ACCEPTED", label: "Accepted" },
  { value: "PARTIALLY_ACCEPTED", label: "Partially accepted" },
  { value: "REJECTED", label: "Rejected" },
  { value: "AMENDMENT_REQUESTED", label: "Amendment requested" },
];

function Field({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-800">{value || "—"}</dd>
    </div>
  );
}

function SummaryRow({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className={strong ? "font-semibold text-slate-900" : "text-slate-700"}>{value}</span>
    </div>
  );
}

function TableCard({ title, empty, headings, children, hasRows }) {
  return (
    <Card className="p-0!">
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      </div>
      {!hasRows ? (
        <p className="px-6 py-6 text-sm text-slate-500">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {headings.map((heading) => (
                  <th key={heading} className="whitespace-nowrap px-6 py-3">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">{children}</tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function PurchaseDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const isAdmin = getRole(user) === "admin";
  const currentUserId = String(user?.id ?? user?._id ?? "");

  const [po, setPo] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [busyAction, setBusyAction] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState(location.state?.notice || "");
  const [comment, setComment] = useState("");

  const [responseType, setResponseType] = useState("ACCEPTED");
  const [supplierReference, setSupplierReference] = useState("");
  const [responseMessage, setResponseMessage] = useState("");
  const [acceptedQuantities, setAcceptedQuantities] = useState({});
  const [change, setChange] = useState({ field: "", currentValue: "", requestedValue: "", reason: "" });

  const loadPo = useCallback(async () => {
    try {
      const response = await PurchaseService.getPurchaseOrder(id);
      setPo(response.data);
      setLoadError("");
    } catch (error) {
      setPo(null);
      setLoadError(getErrorMessage(error, "Unable to load this purchase order."));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPo();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPo]);

  async function runAction(action, successMessage, payload = {}) {
    setBusyAction(action);
    setActionError("");
    setActionMessage("");
    try {
      await PurchaseService.runAction(id, action, payload);
      setActionMessage(successMessage);
      setComment("");
      await loadPo();
    } catch (error) {
      setActionError(getErrorMessage(error, "The action could not be completed."));
    } finally {
      setBusyAction("");
    }
  }

  function handleReject() {
    if (comment.trim().length < 10) {
      setActionError("Enter a rejection reason of at least 10 characters.");
      return;
    }
    void runAction("reject", "Purchase order rejected.", { comment: comment.trim() });
  }

  function handleCancel() {
    if (!window.confirm("Cancel this purchase order? This cannot be undone.")) return;
    void runAction("cancel", "Purchase order cancelled.");
  }

  async function handleSupplierResponse(event) {
    event.preventDefault();
    setActionError("");
    setActionMessage("");

    const payload = {
      responseType,
      responseChannel: "MANUAL",
      supplierId: po.supplier?._id,
      supplierReference: supplierReference.trim() || undefined,
      message: responseMessage.trim() || undefined,
    };

    if (responseType === "PARTIALLY_ACCEPTED") {
      payload.items = po.items.map((item) => ({
        productId: item.productId,
        orderedQuantity: item.orderedQuantity,
        acceptedQuantity: Number(acceptedQuantities[item.productId] ?? 0),
      }));
      const invalid = payload.items.find(
        (item) => !Number.isInteger(item.acceptedQuantity) || item.acceptedQuantity < 0 || item.acceptedQuantity > item.orderedQuantity
      );
      if (invalid) {
        setActionError("Accepted quantities must be whole numbers from 0 up to the ordered quantity.");
        return;
      }
    }

    if (responseType === "AMENDMENT_REQUESTED") {
      if (!change.field.trim() || !change.currentValue.trim() || !change.requestedValue.trim()) {
        setActionError("Enter the field, its current value and the requested value.");
        return;
      }
      payload.requestedChanges = [
        {
          field: change.field.trim(),
          currentValue: change.currentValue.trim(),
          requestedValue: change.requestedValue.trim(),
          reason: change.reason.trim() || undefined,
        },
      ];
    }

    setBusyAction("supplier-response");
    try {
      await PurchaseService.submitSupplierResponse(id, payload);
      setActionMessage("Supplier response recorded.");
      setSupplierReference("");
      setResponseMessage("");
      setAcceptedQuantities({});
      setChange({ field: "", currentValue: "", requestedValue: "", reason: "" });
      await loadPo();
    } catch (error) {
      setActionError(getErrorMessage(error, "Unable to record the supplier response."));
    } finally {
      setBusyAction("");
    }
  }

  if (isLoading) return <LoadingSpinner label="Loading purchase order..." />;

  if (loadError || !po) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">{loadError || "Purchase order not found."}</p>
        <Link to="/purchases" className="text-sm font-medium text-emerald-700">Back to purchase orders</Link>
      </div>
    );
  }

  const status = po.status;
  const isCreator = currentUserId && String(po.createdBy?._id || "") === currentUserId;
  const busy = Boolean(busyAction);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link to="/purchases" className="mb-2 inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-800">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to purchase orders
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{po.poNumber}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Version {po.version} · Created by {po.createdBy?.name || "—"} on {formatDate(po.createdAt)}
          </p>
        </div>
        <Badge variant={statusVariant(status)}>{PO_STATUS_LABELS[status] || status}</Badge>
      </div>

      {actionMessage && (
        <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{actionMessage}</div>
      )}
      {actionError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Supplier</h2>
          <dl className="space-y-3">
            <Field label="Name" value={po.supplier?.supplierName || po.supplier?.companyName} />
            <Field label="Email" value={po.supplier?.email} />
            <Field label="Phone" value={po.supplier?.phone} />
          </dl>
        </Card>
        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Dates</h2>
          <dl className="space-y-3">
            <Field label="Order date" value={formatDate(po.orderDate)} />
            <Field label="Expected delivery" value={formatDate(po.expectedDeliveryDate)} />
            <Field label="Approved" value={po.approvedAt ? `${formatDate(po.approvedAt)} by ${po.approvedBy?.name || "—"}` : "—"} />
          </dl>
        </Card>
        <Card>
          <h2 className="mb-2 text-base font-semibold text-slate-900">Totals</h2>
          <SummaryRow label="Subtotal" value={formatAmount(po.subtotal)} />
          <SummaryRow label="Shipping" value={formatAmount(po.shippingCost)} />
          <SummaryRow label="Other charges" value={formatAmount(po.otherCharges)} />
          <SummaryRow label="Grand total" value={formatAmount(po.grandTotal)} strong />
        </Card>
      </div>

      {/* Workflow actions */}
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Next step</h2>

        {status === "DRAFT" && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-slate-600">This order is a draft. Submit it so a reviewer can look at it.</p>
            <Button isLoading={busyAction === "submit"} disabled={busy} onClick={() => runAction("submit", "Submitted for review.")}>
              Submit for review
            </Button>
            {isAdmin && (
              <Button variant="danger" disabled={busy} onClick={handleCancel}>Cancel order</Button>
            )}
          </div>
        )}

        {status === "SUBMITTED" && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-slate-600">Waiting for review to begin.</p>
            <Button isLoading={busyAction === "start-review"} disabled={busy} onClick={() => runAction("start-review", "Review started.")}>
              Start review
            </Button>
            {isAdmin && (
              <Button variant="danger" disabled={busy} onClick={handleCancel}>Cancel order</Button>
            )}
          </div>
        )}

        {status === "UNDER_REVIEW" && (
          <div className="space-y-3">
            {!isAdmin && (
              <p className="text-sm text-amber-700">Only an admin can approve or reject this order.</p>
            )}
            {isAdmin && isCreator && (
              <p className="text-sm text-amber-700">
                You created this order, and the system does not allow approving your own order. Ask another admin to approve it.
              </p>
            )}
            {isAdmin && (
              <>
                <div>
                  <label htmlFor="decision-comment" className="mb-2 block text-sm font-medium text-slate-700">
                    Comment (required, at least 10 characters, to reject)
                  </label>
                  <textarea id="decision-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} className={inputClass} />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button
                    isLoading={busyAction === "approve"}
                    disabled={busy || isCreator}
                    onClick={() => runAction("approve", "Purchase order approved.", comment.trim() ? { comment: comment.trim() } : {})}
                  >
                    Approve
                  </Button>
                  <Button variant="danger" isLoading={busyAction === "reject"} disabled={busy} onClick={handleReject}>
                    Reject
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {status === "REJECTED" && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-slate-600">This order was rejected. Return it to draft to start again.</p>
            <Button isLoading={busyAction === "revise"} disabled={busy} onClick={() => runAction("revise", "Order returned to draft.")}>
              Return to draft
            </Button>
          </div>
        )}

        {status === "APPROVED" && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-slate-600">Approved. Send it to the supplier (the supplier needs a valid email address).</p>
            <Button isLoading={busyAction === "send"} disabled={busy} onClick={() => runAction("send", "Purchase order sent to the supplier.")}>
              Send to supplier
            </Button>
            {isAdmin && (
              <Button variant="danger" disabled={busy} onClick={handleCancel}>Cancel order</Button>
            )}
          </div>
        )}

        {status === "SENT_TO_SUPPLIER" && (
          <form onSubmit={handleSupplierResponse} className="space-y-4">
            <p className="text-sm text-slate-600">
              Record what the supplier replied. “Accepted” makes the order ready to receive. Any other reply sends the
              order back to review.
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="response-type" className="mb-2 block text-sm font-medium text-slate-700">Supplier reply</label>
                <select id="response-type" value={responseType} onChange={(e) => setResponseType(e.target.value)} className={inputClass}>
                  {RESPONSE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="supplier-ref" className="mb-2 block text-sm font-medium text-slate-700">Supplier reference</label>
                <input id="supplier-ref" value={supplierReference} onChange={(e) => setSupplierReference(e.target.value)} maxLength={100} className={inputClass} />
              </div>
              <div>
                <label htmlFor="response-message" className="mb-2 block text-sm font-medium text-slate-700">Message</label>
                <input id="response-message" value={responseMessage} onChange={(e) => setResponseMessage(e.target.value)} maxLength={1000} className={inputClass} />
              </div>
            </div>

            {responseType === "PARTIALLY_ACCEPTED" && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-700">Accepted quantity per product</p>
                {po.items.map((item) => (
                  <div key={item.productId} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-700">{item.productName} (ordered {item.orderedQuantity})</span>
                    <input
                      type="number"
                      min="0"
                      max={item.orderedQuantity}
                      aria-label={`Accepted quantity for ${item.productName}`}
                      value={acceptedQuantities[item.productId] ?? ""}
                      onChange={(e) => setAcceptedQuantities((prev) => ({ ...prev, [item.productId]: e.target.value }))}
                      className="w-28 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>
            )}

            {responseType === "AMENDMENT_REQUESTED" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <input placeholder="Field (e.g. unit cost)" value={change.field} onChange={(e) => setChange({ ...change, field: e.target.value })} className={inputClass} />
                <input placeholder="Reason (optional)" value={change.reason} onChange={(e) => setChange({ ...change, reason: e.target.value })} className={inputClass} />
                <input placeholder="Current value" value={change.currentValue} onChange={(e) => setChange({ ...change, currentValue: e.target.value })} className={inputClass} />
                <input placeholder="Requested value" value={change.requestedValue} onChange={(e) => setChange({ ...change, requestedValue: e.target.value })} className={inputClass} />
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button type="submit" isLoading={busyAction === "supplier-response"} disabled={busy}>Record response</Button>
              <Button type="button" variant="secondary" isLoading={busyAction === "send"} disabled={busy} onClick={() => runAction("send", "Purchase order sent to the supplier again.")}>
                Send again
              </Button>
            </div>
          </form>
        )}

        {["READY_FOR_FULFILLMENT", "PARTIALLY_RECEIVED"].includes(status) && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-slate-600">
              The supplier accepted this order. Record each delivery as a goods receipt.
            </p>
            <Link
              to={`/receipts/new?po=${po._id}`}
              className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Receive goods
            </Link>
          </div>
        )}
        {["FULLY_RECEIVED", "CANCELLED", "CLOSED"].includes(status) && (
          <p className="text-sm text-slate-600">No further action is needed on this order.</p>
        )}

        {["PARTIALLY_RECEIVED", "FULLY_RECEIVED"].includes(status) && (
          <Link
            to={`/invoices/new?po=${po._id}`}
            className="inline-block rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Enter supplier invoice
          </Link>
        )}
        
      </Card>

      <TableCard
        title="Items"
        hasRows={po.items.length > 0}
        empty="No items."
        headings={["Product", "SKU", "Qty", "Unit cost", "Discount", "Tax %", "Line total"]}
      >
        {po.items.map((item) => (
          <tr key={item.productId}>
            <td className="px-6 py-3 font-medium text-slate-800">{item.productName}</td>
            <td className="px-6 py-3 text-slate-600">{item.sku}</td>
            <td className="px-6 py-3">{item.orderedQuantity}</td>
            <td className="px-6 py-3">{formatAmount(item.expectedUnitCost)}</td>
            <td className="px-6 py-3">{formatAmount(item.discount)}</td>
            <td className="px-6 py-3">{item.tax}</td>
            <td className="px-6 py-3 font-medium text-slate-800">{formatAmount(item.lineTotal)}</td>
          </tr>
        ))}
      </TableCard>

      <TableCard
        title="Approval history"
        hasRows={po.approvals.length > 0}
        empty="No activity yet."
        headings={["When", "Action", "Status change", "By", "Comment"]}
      >
        {po.approvals.map((entry) => (
          <tr key={entry._id}>
            <td className="whitespace-nowrap px-6 py-3 text-slate-600">{formatDateTime(entry.performedAt)}</td>
            <td className="px-6 py-3 font-medium text-slate-800">{entry.action}</td>
            <td className="px-6 py-3 text-slate-600">{entry.previousStatus} → {entry.newStatus}</td>
            <td className="px-6 py-3 text-slate-600">{entry.performedBy?.name || "—"}</td>
            <td className="px-6 py-3 text-slate-600">{entry.comment || "—"}</td>
          </tr>
        ))}
      </TableCard>

      <TableCard
        title="Supplier responses"
        hasRows={po.supplierResponses.length > 0}
        empty="No supplier response recorded."
        headings={["Received", "Reply", "Reference", "Message"]}
      >
        {po.supplierResponses.map((entry) => (
          <tr key={entry._id}>
            <td className="whitespace-nowrap px-6 py-3 text-slate-600">{formatDateTime(entry.receivedAt || entry.createdAt)}</td>
            <td className="px-6 py-3 font-medium text-slate-800">{entry.responseType}</td>
            <td className="px-6 py-3 text-slate-600">{entry.supplierReference || "—"}</td>
            <td className="px-6 py-3 text-slate-600">{entry.message || "—"}</td>
          </tr>
        ))}
      </TableCard>

      <TableCard
        title="Messages sent to supplier"
        hasRows={po.communications.length > 0}
        empty="Nothing sent yet."
        headings={["When", "Version", "Channel", "Recipient", "Status"]}
      >
        {po.communications.map((entry) => (
          <tr key={entry._id}>
            <td className="whitespace-nowrap px-6 py-3 text-slate-600">{formatDateTime(entry.sentAt || entry.createdAt)}</td>
            <td className="px-6 py-3">{entry.documentVersion}</td>
            <td className="px-6 py-3">{entry.channel}</td>
            <td className="px-6 py-3 text-slate-600">{entry.recipient}</td>
            <td className="px-6 py-3">{entry.status}</td>
          </tr>
        ))}
      </TableCard>

      <TableCard
        title="Goods receipts"
        hasRows={po.receipts.length > 0}
        empty="No goods received against this order yet."
        headings={["Receipt", "Warehouse", "Status", "Inspection", "Received"]}
      >
        {po.receipts.map((receipt) => (
          <tr key={receipt._id}>
            <td className="px-6 py-3 font-medium">
              <Link to={`/receipts/${receipt._id}`} className="text-emerald-700 hover:underline">
                {receipt.receiptNumber}
              </Link>
            </td>
            <td className="px-6 py-3 text-slate-600">{receipt.warehouse?.warehouseName || "—"}</td>
            <td className="px-6 py-3">{receipt.status}</td>
            <td className="px-6 py-3">{receipt.inspectionStatus}</td>
            <td className="px-6 py-3 text-slate-600">{formatDate(receipt.receivedAt)}</td>
          </tr>
        ))}
      </TableCard>

      {po.notes && (
        <Card>
          <h2 className="mb-2 text-base font-semibold text-slate-900">Notes</h2>
          <p className="text-sm text-slate-700">{po.notes}</p>
        </Card>
      )}
    </div>
  );
}