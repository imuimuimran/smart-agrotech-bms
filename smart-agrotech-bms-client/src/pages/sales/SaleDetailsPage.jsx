// src/pages/sales/SaleDetailsPage.jsx
import { ArrowLeft, Printer } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { SaleService } from "../../services/saleService";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";

const PAYMENT_METHODS = [
  "CASH",
  "BANK_TRANSFER",
  "BKASH",
  "NAGAD",
  "ROCKET",
  "CHEQUE",
];

const formatAmount = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

const formatLabel = (text) =>
  String(text || "—")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

// The backend keeps the sale status as CONFIRMED, so payment progress
// is worked out here from the paid and due amounts.
const getPaymentState = (sale) => {
  const due = Number(sale?.dueAmount || 0);
  const paid = Number(sale?.paidAmount || 0);
  if (due <= 0) return { label: "Paid", variant: "success" };
  if (paid > 0) return { label: "Partially paid", variant: "warning" };
  return { label: "Unpaid", variant: "danger" };
};

function getRole(user) {
  const rawRole = user?.role?.name ?? user?.role ?? "";
  return String(rawRole).trim().toLowerCase();
}

function SummaryRow({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className={strong ? "font-semibold text-slate-900" : "text-slate-700"}>
        {value}
      </span>
    </div>
  );
}

export function SaleDetailsPage() {
  const { publicId } = useParams();
  const { user } = useAuth();
  const isAdmin = getRole(user) === "admin";

  const [sale, setSale] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  const [comment, setComment] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadSale = useCallback(async () => {
    setError("");
    try {
      const response = await SaleService.getSaleByPublicId(publicId);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load this sale.");
      }
      setSale(response.data);
    } catch (requestError) {
      setSale(null);
      setError(getErrorMessage(requestError, "Unable to load this sale."));
    } finally {
      setIsLoading(false);
    }
  }, [publicId]);

  useEffect(() => {
    let ignore = false;

    async function run() {
      await Promise.resolve();
      if (ignore) return;
      setIsLoading(true);
      await loadSale();
    }

    run();
    return () => {
      ignore = true;
    };
  }, [loadSale]);

  const handlePaymentSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");

    const paymentAmount = Number(amount);
    const due = Number(sale?.dueAmount || 0);

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      setFormError("Enter a payment amount greater than zero.");
      return;
    }
    if (paymentAmount > due) {
      setFormError(`Payment cannot be more than the due amount (${formatAmount(due)}).`);
      return;
    }

    setIsSaving(true);
    try {
      const response = await SaleService.recordSalePayment(publicId, {
        amount: paymentAmount,
        paymentMethod,
        reference: reference.trim(),
        comment: comment.trim(),
      });
      setSuccessMessage(response?.message || "Payment recorded.");
      setAmount("");
      setReference("");
      setComment("");
      await loadSale();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, "Unable to record the payment."));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <LoadingSpinner label="Loading sale..." />;
  }

  if (error || !sale) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">{error || "Sale not found."}</p>
        <Link to="/sales" className="text-sm font-medium text-emerald-700">
          Back to sales
        </Link>
      </div>
    );
  }

  const paymentState = getPaymentState(sale);
  const payments = Array.isArray(sale.payments) ? sale.payments : [];
  const canRecordPayment =
    isAdmin && Number(sale.dueAmount) > 0 && sale.status !== "CANCELLED";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to="/sales"
            className="mb-2 inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to sales
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            Invoice {sale.invoiceNumber}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {sale.publicId} · Sold on {formatDate(sale.saleDate)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={paymentState.variant}>{paymentState.label}</Badge>
          <Badge variant="neutral">{formatLabel(sale.status)}</Badge>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" /> Print
          </Button>
        </div>

        <Link
          to={`/sale-returns/new?sale=${sale.publicId}`}
          className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Return items
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Customer</h2>
          <p className="text-sm font-medium text-slate-800">
            {sale.customerId?.name || "Unknown customer"}
          </p>
          {sale.customerId?.phone && (
            <p className="mt-1 text-sm text-slate-500">{sale.customerId.phone}</p>
          )}
          {sale.customerId?.email && (
            <p className="text-sm text-slate-500">{sale.customerId.email}</p>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Warehouse</h2>
          <p className="text-sm font-medium text-slate-800">
            {sale.warehouseId?.warehouseName || "—"}
          </p>
          {sale.warehouseId?.warehouseCode && (
            <p className="mt-1 text-sm text-slate-500">{sale.warehouseId.warehouseCode}</p>
          )}
          {sale.remarks && (
            <p className="mt-3 text-sm text-slate-600">
              <span className="font-medium text-slate-700">Remarks: </span>
              {sale.remarks}
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-2 text-base font-semibold text-slate-900">Totals</h2>
          <SummaryRow label="Subtotal" value={formatAmount(sale.subtotal)} />
          <SummaryRow label="Discount" value={formatAmount(sale.discount)} />
          <SummaryRow label="Total" value={formatAmount(sale.totalAmount)} strong />
          <SummaryRow label="Paid" value={formatAmount(sale.paidAmount)} />
          <SummaryRow label="Due" value={formatAmount(sale.dueAmount)} strong />
        </Card>
      </div>

      <Card className="p-0!">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Items</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                {["Product", "SKU", "Qty", "Unit price", "Discount", "Line total"].map(
                  (heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="whitespace-nowrap px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
                    >
                      {heading}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {(sale.products || []).map((item) => (
                <tr key={item._id}>
                  <td className="px-6 py-4 text-sm font-medium text-slate-800">
                    {item.productName}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                    {item.sku}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-700">{item.quantity}</td>
                  <td className="px-6 py-4 text-sm text-slate-700">
                    {formatAmount(item.unitPrice)}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-700">
                    {formatAmount(item.discount)}
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-slate-800">
                    {formatAmount(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-0! lg:col-span-2">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900">Payment history</h2>
          </div>
          {payments.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-500">No payments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    {["Date", "Amount", "Method", "Reference", "Comment"].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="whitespace-nowrap px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {payments.map((payment) => (
                    <tr key={payment._id}>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                        {formatDate(payment.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-emerald-700">
                        {formatAmount(payment.amount)}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-700">
                        {formatLabel(payment.paymentMethod)}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {payment.reference || "—"}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {payment.comment || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {canRecordPayment && (
          <Card>
            <h2 className="mb-4 text-base font-semibold text-slate-900">Record payment</h2>
            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              <Input
                id="payment-amount"
                label={`Amount (due ${formatAmount(sale.dueAmount)})`}
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />

              <div>
                <label
                  htmlFor="payment-method"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Payment method
                </label>
                <select
                  id="payment-method"
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {formatLabel(method)}
                    </option>
                  ))}
                </select>
              </div>

              <Input
                id="payment-reference"
                label="Reference (optional)"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
              />
              <Input
                id="payment-comment"
                label="Comment (optional)"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />

              {formError && <p className="text-sm text-red-600">{formError}</p>}
              {successMessage && (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  {successMessage}
                </p>
              )}

              <Button type="submit" isLoading={isSaving} className="w-full">
                Record payment
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}

export default SaleDetailsPage;