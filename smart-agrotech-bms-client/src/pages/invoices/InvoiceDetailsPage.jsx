// src/pages/invoices/InvoiceDetailsPage.jsx
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { InvoiceService } from "../../services/invoiceService";
import { useAuth } from "../../hooks/useAuth";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import {
  formatAmount,
  formatDate,
  formatDateTime,
  formatLabel,
  getErrorMessage,
  getRole,
} from "../purchases/purchaseShared";
import {
  AP_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  MATCH_LABELS,
  PAYMENT_METHODS,
  apVariant,
  invoiceVariant,
  newIdempotencyKey,
} from "./invoiceShared";

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

const RESULT_HELP = {
  FULL_MATCH: "Everything agrees: quantities, prices and received goods.",
  PRICE_VARIANCE: "The invoice prices differ from the purchase order.",
  QUANTITY_VARIANCE: "The invoiced quantities differ from what was ordered or accepted into stock.",
  MANUAL_REVIEW: "Both prices and quantities differ.",
  DISCREPANCY_PENDING: "There are unresolved receiving discrepancies for these receipts.",
  BLOCKED: "The invoice bills more than was ordered.",
};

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

export default function InvoiceDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const role = getRole(user);
  const isAdmin = role === "admin";
  const canPrepare = isAdmin || role === "moderator";
  const currentUserId = String(user?.id ?? user?._id ?? "");

  const [invoice, setInvoice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [busyAction, setBusyAction] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState(location.state?.notice || "");
  const [comment, setComment] = useState("");

  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState(PAYMENT_METHODS[0]);
  const [payReference, setPayReference] = useState("");
  const [payComment, setPayComment] = useState("");
  const idempotencyKey = useRef(newIdempotencyKey());

  const [reviseLines, setReviseLines] = useState([]);
  const [reviseTotals, setReviseTotals] = useState({ discountAmount: "0", taxAmount: "0", shippingCost: "0", additionalCharges: "0" });

  const load = useCallback(async () => {
    try {
      const response = await InvoiceService.getInvoice(id);
      const data = response.data;
      setInvoice(data);
      setLoadError("");
      setReviseLines(
        data.comparison.map((line) => ({
          productId: line.productId,
          productName: line.productName,
          quantity: String(line.invoicedQuantity),
          unitPrice: String(line.invoiceUnitPrice),
        }))
      );
      setReviseTotals({
        discountAmount: String(data.discountAmount),
        taxAmount: String(data.taxAmount),
        shippingCost: String(data.shippingCost),
        additionalCharges: String(data.additionalCharges),
      });
      setPayAmount(data.accountsPayable ? String(data.accountsPayable.outstandingAmount) : "");
    } catch (error) {
      setInvoice(null);
      setLoadError(getErrorMessage(error, "Unable to load this invoice."));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function run(action, successMessage, payload = {}) {
    setBusyAction(action);
    setActionError("");
    setMessage("");
    try {
      await InvoiceService.runAction(id, action, payload);
      setMessage(successMessage);
      setComment("");
      await load();
      return true;
    } catch (error) {
      setActionError(getErrorMessage(error, "The action could not be completed."));
      return false;
    } finally {
      setBusyAction("");
    }
  }

  function handleReject() {
    if (comment.trim().length < 10) {
      setActionError("Enter a rejection reason of at least 10 characters.");
      return;
    }
    void run("reject", "Invoice rejected.", { comment: comment.trim() });
  }

  function handleRevise(event) {
    event.preventDefault();
    const items = [];
    for (const line of reviseLines) {
      const quantity = Number(line.quantity);
      const unitPrice = Number(line.unitPrice);
      if (!Number.isInteger(quantity) || quantity < 0 || !(unitPrice >= 0)) {
        setActionError(`Check the quantity and price for ${line.productName}.`);
        return;
      }
      if (quantity > 0) items.push({ productId: line.productId, invoicedQuantity: quantity, unitPrice });
    }
    if (items.length === 0) {
      setActionError("At least one product needs a quantity above zero.");
      return;
    }
    void run("revise", "Invoice revised and returned to draft. Run the match again.", {
      items,
      totals: {
        discountAmount: Number(reviseTotals.discountAmount) || 0,
        taxAmount: Number(reviseTotals.taxAmount) || 0,
        shippingCost: Number(reviseTotals.shippingCost) || 0,
        additionalCharges: Number(reviseTotals.additionalCharges) || 0,
      },
    });
  }

  async function handlePayment(event) {
    event.preventDefault();
    const amount = Number(payAmount);
    const outstanding = invoice.accountsPayable?.outstandingAmount ?? 0;
    if (!(amount > 0)) {
      setActionError("Enter a payment amount greater than zero.");
      return;
    }
    if (amount > outstanding) {
      setActionError(`Payment cannot be more than the outstanding amount (${formatAmount(outstanding)}).`);
      return;
    }
    const ok = await run("payment", "Payment recorded.", {
      amount,
      paymentMethod: payMethod,
      reference: payReference.trim(),
      comment: payComment.trim(),
      idempotencyKey: idempotencyKey.current,
    });
    if (ok) {
      idempotencyKey.current = newIdempotencyKey();
      setPayReference("");
      setPayComment("");
    }
  }

  if (isLoading) return <LoadingSpinner label="Loading invoice..." />;

  if (loadError || !invoice) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">{loadError || "Invoice not found."}</p>
        <Link to="/invoices" className="text-sm font-medium text-emerald-700">Back to invoices</Link>
      </div>
    );
  }

  const status = invoice.status;
  const matched = invoice.matchingStatus === "MATCHED";
  const isCreator = currentUserId && String(invoice.createdBy?._id || "") === currentUserId;
  const decisionOpen = ["MATCHED", "VARIANCE_FOUND", "UNDER_REVIEW"].includes(status) && invoice.approvalStatus === "PENDING";
  const ap = invoice.accountsPayable;
  const busy = Boolean(busyAction);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link to="/invoices" className="mb-2 inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-800">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to invoices
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{invoice.invoiceNumber}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Supplier invoice {invoice.supplierInvoiceNumber} · entered by {invoice.createdBy?.name || "—"} on {formatDate(invoice.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={invoiceVariant(status)}>{INVOICE_STATUS_LABELS[status] || status}</Badge>
          <Badge variant={matched ? "success" : "neutral"}>Match: {MATCH_LABELS[invoice.matchingStatus] || invoice.matchingStatus}</Badge>
        </div>
      </div>

      {message && <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}
      {actionError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Details</h2>
          <dl className="space-y-3">
            <Field label="Supplier" value={invoice.supplier?.supplierName || invoice.supplier?.companyName} />
            <div>
              <dt className="text-xs font-medium text-slate-500">Purchase order</dt>
              <dd className="mt-1 text-sm">
                {invoice.purchaseOrder?._id ? (
                  <Link to={`/purchases/${invoice.purchaseOrder._id}`} className="font-medium text-emerald-700 hover:underline">{invoice.purchaseOrder.poNumber}</Link>
                ) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Goods receipts</dt>
              <dd className="mt-1 flex flex-wrap gap-2 text-sm">
                {invoice.receipts.map((receipt) => (
                  <Link key={receipt._id} to={`/receipts/${receipt._id}`} className="font-medium text-emerald-700 hover:underline">{receipt.receiptNumber}</Link>
                ))}
              </dd>
            </div>
            <Field label="Invoice date" value={formatDate(invoice.invoiceDate)} />
            <Field label="Due date" value={formatDate(invoice.dueDate)} />
          </dl>
        </Card>

        <Card>
          <h2 className="mb-2 text-base font-semibold text-slate-900">Totals ({invoice.currency})</h2>
          <SummaryRow label="Subtotal" value={formatAmount(invoice.subtotal)} />
          <SummaryRow label="Discount" value={formatAmount(invoice.discountAmount)} />
          <SummaryRow label="Tax" value={formatAmount(invoice.taxAmount)} />
          <SummaryRow label="Shipping" value={formatAmount(invoice.shippingCost)} />
          <SummaryRow label="Additional charges" value={formatAmount(invoice.additionalCharges)} />
          <SummaryRow label="Invoice total" value={formatAmount(invoice.grandTotal)} strong />
        </Card>

        <Card>
          <h2 className="mb-2 text-base font-semibold text-slate-900">Payable</h2>
          {ap ? (
            <>
              <div className="mb-2"><Badge variant={apVariant(ap.status)}>{AP_STATUS_LABELS[ap.status] || ap.status}</Badge> <span className="ml-1 text-xs text-slate-500">{ap.apNumber}</span></div>
              <SummaryRow label="Payable" value={formatAmount(ap.payableAmount)} />
              <SummaryRow label="Paid" value={formatAmount(ap.paidAmount)} />
              <SummaryRow label="Outstanding" value={formatAmount(ap.outstandingAmount)} strong />
              <SummaryRow label="Due" value={formatDate(ap.dueDate)} />
            </>
          ) : (
            <p className="text-sm text-slate-500">Not posted to accounts payable yet.</p>
          )}
        </Card>
      </div>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Next step</h2>

        {invoice.matchingResult && (
          <p className="text-sm text-slate-600">
            <span className="font-medium text-slate-700">Match result: </span>
            {formatLabel(invoice.matchingResult)}. {RESULT_HELP[invoice.matchingResult] || ""}
          </p>
        )}

        {status === "DRAFT" && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-slate-600">Check this invoice against the purchase order and the goods received.</p>
            {canPrepare && (
              <Button isLoading={busyAction === "match"} disabled={busy} onClick={() => run("match", "Match completed.")}>Run match</Button>
            )}
          </div>
        )}

        {decisionOpen && (
          <div className="space-y-3">
            {canPrepare && (
              <Button variant="secondary" isLoading={busyAction === "match"} disabled={busy} onClick={() => run("match", "Match completed again.")}>Run match again</Button>
            )}
            {!isAdmin && <p className="text-sm text-amber-700">Only an admin can approve or reject this invoice.</p>}
            {isAdmin && !matched && (
              <p className="text-sm text-amber-700">
                An invoice can only be approved when it matches fully. Reject it so it can be corrected, or fix the cause (for example, resolve receiving discrepancies) and run the match again.
              </p>
            )}
            {isAdmin && matched && isCreator && (
              <p className="text-sm text-amber-700">You entered this invoice, and the system does not allow approving your own invoice. Ask another admin.</p>
            )}
            {isAdmin && (
              <>
                <div>
                  <label htmlFor="decision-comment" className="mb-2 block text-sm font-medium text-slate-700">Comment (at least 10 characters to reject)</label>
                  <textarea id="decision-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} className={inputClass} />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button
                    isLoading={busyAction === "approve"}
                    disabled={busy || !matched || isCreator}
                    onClick={() => run("approve", "Invoice approved.", comment.trim() ? { comment: comment.trim() } : {})}
                  >
                    Approve
                  </Button>
                  <Button variant="danger" isLoading={busyAction === "reject"} disabled={busy} onClick={handleReject}>Reject</Button>
                </div>
              </>
            )}
          </div>
        )}

        {status === "REJECTED" && (
          canPrepare ? (
            <form onSubmit={handleRevise} className="space-y-4">
              <p className="text-sm text-slate-600">This invoice was rejected. Correct it below and it returns to draft for another match.</p>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr><th className="px-3 py-3">Product</th><th className="px-3 py-3">Invoiced qty</th><th className="px-3 py-3">Unit price</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reviseLines.map((line) => (
                      <tr key={line.productId}>
                        <td className="px-3 py-3 font-medium text-slate-800">{line.productName}</td>
                        <td className="px-3 py-3">
                          <input type="number" min="0" step="1" aria-label={`Quantity for ${line.productName}`} value={line.quantity}
                            onChange={(e) => setReviseLines((prev) => prev.map((l) => (l.productId === line.productId ? { ...l, quantity: e.target.value } : l)))}
                            className="w-24 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
                        </td>
                        <td className="px-3 py-3">
                          <input type="number" min="0" step="0.01" aria-label={`Unit price for ${line.productName}`} value={line.unitPrice}
                            onChange={(e) => setReviseLines((prev) => prev.map((l) => (l.productId === line.productId ? { ...l, unitPrice: e.target.value } : l)))}
                            className="w-28 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-4 sm:grid-cols-4">
                {[["discountAmount", "Discount"], ["taxAmount", "Tax"], ["shippingCost", "Shipping"], ["additionalCharges", "Additional charges"]].map(([field, label]) => (
                  <div key={field}>
                    <label className="mb-2 block text-sm font-medium text-slate-700">{label}</label>
                    <input type="number" min="0" step="0.01" aria-label={label} value={reviseTotals[field]} onChange={(e) => setReviseTotals((prev) => ({ ...prev, [field]: e.target.value }))} className={inputClass} />
                  </div>
                ))}
              </div>
              <Button type="submit" isLoading={busyAction === "revise"} disabled={busy}>Save revision</Button>
            </form>
          ) : (
            <p className="text-sm text-slate-600">This invoice was rejected and is waiting for a correction.</p>
          )
        )}

        {status === "APPROVED" && !invoice.postedToAp && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-slate-600">Approved. Post it to accounts payable so it can be paid.</p>
            {isAdmin ? (
              <Button isLoading={busyAction === "post-to-ap"} disabled={busy} onClick={() => run("post-to-ap", "Posted to accounts payable.")}>Post to accounts payable</Button>
            ) : (
              <p className="text-sm text-amber-700">An admin needs to post this invoice.</p>
            )}
          </div>
        )}

        {ap && ap.outstandingAmount > 0 && isAdmin && (
          <form onSubmit={handlePayment} className="space-y-4">
            <p className="text-sm text-slate-600">Record a payment to the supplier. Outstanding: {formatAmount(ap.outstandingAmount)}.</p>
            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label htmlFor="pay-amount" className="mb-2 block text-sm font-medium text-slate-700">Amount</label>
                <input id="pay-amount" type="number" min="0" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="pay-method" className="mb-2 block text-sm font-medium text-slate-700">Method</label>
                <select id="pay-method" value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className={inputClass}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="pay-ref" className="mb-2 block text-sm font-medium text-slate-700">Reference</label>
                <input id="pay-ref" value={payReference} onChange={(e) => setPayReference(e.target.value)} maxLength={100} className={inputClass} />
              </div>
              <div>
                <label htmlFor="pay-comment" className="mb-2 block text-sm font-medium text-slate-700">Comment</label>
                <input id="pay-comment" value={payComment} onChange={(e) => setPayComment(e.target.value)} maxLength={500} className={inputClass} />
              </div>
            </div>
            <Button type="submit" isLoading={busyAction === "payment"} disabled={busy}>Record payment</Button>
          </form>
        )}

        {ap && ap.outstandingAmount > 0 && !isAdmin && (
          <p className="text-sm text-amber-700">Only an admin can record payments.</p>
        )}
        {status === "PAID" && <p className="text-sm text-slate-600">This invoice has been paid in full.</p>}
      </Card>

      <Card className="p-0!">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Ordered, received and invoiced</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Product</th>
                <th className="px-6 py-3">Ordered</th>
                <th className="px-6 py-3">Accepted</th>
                <th className="px-6 py-3">Invoiced</th>
                <th className="px-6 py-3">PO price</th>
                <th className="px-6 py-3">Invoice price</th>
                <th className="px-6 py-3 text-right">Line total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.comparison.map((line) => {
                const qtyOff = line.invoicedQuantity !== line.orderedQuantity || line.invoicedQuantity !== line.acceptedQuantity;
                const priceOff = line.invoiceUnitPrice !== line.poUnitPrice;
                return (
                  <tr key={line.productId}>
                    <td className="px-6 py-3"><p className="font-medium text-slate-800">{line.productName}</p><p className="text-xs text-slate-500">{line.sku}</p></td>
                    <td className="px-6 py-3">{line.orderedQuantity}</td>
                    <td className="px-6 py-3">{line.acceptedQuantity}</td>
                    <td className={`px-6 py-3 ${qtyOff ? "font-semibold text-red-700" : ""}`}>{line.invoicedQuantity}</td>
                    <td className="px-6 py-3">{formatAmount(line.poUnitPrice)}</td>
                    <td className={`px-6 py-3 ${priceOff ? "font-semibold text-red-700" : ""}`}>{formatAmount(line.invoiceUnitPrice)}</td>
                    <td className="px-6 py-3 text-right font-medium text-slate-800">{formatAmount(line.lineTotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {invoice.payments.length > 0 && (
        <Card className="p-0!">
          <div className="border-b border-slate-200 px-6 py-4"><h2 className="text-lg font-semibold text-slate-900">Payments</h2></div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-6 py-3">Payment</th><th className="px-6 py-3">Date</th><th className="px-6 py-3">Amount</th><th className="px-6 py-3">Method</th><th className="px-6 py-3">Reference</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.payments.map((payment) => (
                  <tr key={payment._id}>
                    <td className="px-6 py-3 font-medium text-slate-800">{payment.paymentNumber}</td>
                    <td className="px-6 py-3 text-slate-600">{formatDate(payment.paymentDate)}</td>
                    <td className="px-6 py-3 font-medium text-emerald-700">{formatAmount(payment.amount)}</td>
                    <td className="px-6 py-3">{payment.paymentMethod}</td>
                    <td className="px-6 py-3 text-slate-600">{payment.reference || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="p-0!">
        <div className="border-b border-slate-200 px-6 py-4"><h2 className="text-lg font-semibold text-slate-900">History</h2></div>
        {invoice.approvalHistory.length === 0 ? (
          <p className="px-6 py-6 text-sm text-slate-500">No activity yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-6 py-3">When</th><th className="px-6 py-3">Action</th><th className="px-6 py-3">By</th><th className="px-6 py-3">Comment</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.approvalHistory.map((entry, index) => (
                  <tr key={`${entry.performedAt}-${index}`}>
                    <td className="whitespace-nowrap px-6 py-3 text-slate-600">{formatDateTime(entry.performedAt)}</td>
                    <td className="px-6 py-3 font-medium text-slate-800">{formatLabel(entry.action)}</td>
                    <td className="px-6 py-3 text-slate-600">{entry.performedBy?.name || "—"}</td>
                    <td className="px-6 py-3 text-slate-600">{entry.comments || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}