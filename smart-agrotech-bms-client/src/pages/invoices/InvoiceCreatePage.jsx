// src/pages/invoices/InvoiceCreatePage.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { InvoiceService } from "../../services/invoiceService";
import { PurchaseService } from "../../services/purchaseService";
import { ReceiptService } from "../../services/receiptService";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, getErrorMessage } from "../purchases/purchaseShared";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const INVOICEABLE_STATUSES = ["PARTIALLY_RECEIVED", "FULLY_RECEIVED"];
const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

function dateInput(offsetDays = 0) {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

// One line per purchase-order product, pre-filled with what was accepted into stock.
function buildLines(po, receipts, selectedIds) {
  const accepted = {};
  receipts
    .filter((receipt) => selectedIds.includes(receipt._id))
    .forEach((receipt) =>
      receipt.items.forEach((item) => {
        accepted[item.productId] = (accepted[item.productId] || 0) + (item.acceptedQuantity || 0);
      })
    );

  return po.items.map((item) => ({
    productId: item.productId,
    productName: item.productName,
    sku: item.sku,
    orderedQuantity: item.orderedQuantity,
    acceptedQuantity: accepted[item.productId] || 0,
    poUnitPrice: item.expectedUnitCost,
    quantity: String(accepted[item.productId] || 0),
    unitPrice: String(item.expectedUnitCost),
  }));
}

export default function InvoiceCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const presetPoId = searchParams.get("po") || "";

  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [poId, setPoId] = useState(OBJECT_ID_REGEX.test(presetPoId) ? presetPoId : "");
  const [po, setPo] = useState(null);
  const [receipts, setReceipts] = useState([]);
  const [selectedReceiptIds, setSelectedReceiptIds] = useState([]);
  const [lines, setLines] = useState([]);
  const [isLoadingPo, setIsLoadingPo] = useState(false);

  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(dateInput(0));
  const [dueDate, setDueDate] = useState(dateInput(30));
  const [currency, setCurrency] = useState("BDT");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [taxAmount, setTaxAmount] = useState("0");
  const [shippingCost, setShippingCost] = useState("0");
  const [additionalCharges, setAdditionalCharges] = useState("0");
  const [notes, setNotes] = useState("");

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadOrders() {
      try {
        const responses = await Promise.all(
          INVOICEABLE_STATUSES.map((status) => PurchaseService.getPurchaseOrders({ status, limit: 100 }))
        );
        if (active) setOrders(responses.flatMap((r) => (Array.isArray(r?.data) ? r.data : [])));
      } catch (error) {
        if (active) setLoadError(getErrorMessage(error, "Unable to load purchase orders."));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadOrders();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!poId) {
      setPo(null);
      setReceipts([]);
      setLines([]);
      return undefined;
    }
    let active = true;
    async function loadPo() {
      setIsLoadingPo(true);
      setFormError("");
      try {
        const [poResponse, receiptResponse] = await Promise.all([
          PurchaseService.getPurchaseOrder(poId),
          ReceiptService.getReceipts({ purchaseOrderId: poId, status: "FINALIZED", limit: 100 }),
        ]);
        if (!active) return;
        const order = poResponse.data;
        const finalized = Array.isArray(receiptResponse?.data) ? receiptResponse.data : [];
        const ids = finalized.map((r) => r._id);
        setPo(order);
        setReceipts(finalized);
        setSelectedReceiptIds(ids);
        setLines(buildLines(order, finalized, ids));
      } catch (error) {
        if (active) {
          setPo(null);
          setFormError(getErrorMessage(error, "Unable to load this purchase order."));
        }
      } finally {
        if (active) setIsLoadingPo(false);
      }
    }
    loadPo();
    return () => {
      active = false;
    };
  }, [poId]);

  function toggleReceipt(receiptId) {
    const next = selectedReceiptIds.includes(receiptId)
      ? selectedReceiptIds.filter((id) => id !== receiptId)
      : [...selectedReceiptIds, receiptId];
    setSelectedReceiptIds(next);
    if (po) setLines(buildLines(po, receipts, next));
  }

  function updateLine(productId, field, value) {
    setLines((previous) => previous.map((line) => (line.productId === productId ? { ...line, [field]: value } : line)));
  }

  const totals = useMemo(() => {
    const subtotal = lines.reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);
    const grand =
      subtotal - (Number(discountAmount) || 0) + (Number(taxAmount) || 0) + (Number(shippingCost) || 0) + (Number(additionalCharges) || 0);
    return { subtotal, grand };
  }, [lines, discountAmount, taxAmount, shippingCost, additionalCharges]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting || !po) return;
    setFormError("");

    if (!supplierInvoiceNumber.trim()) return setFormError("Enter the supplier's invoice number.");
    if (selectedReceiptIds.length === 0) return setFormError("Select at least one goods receipt.");
    if (!dueDate || dueDate < invoiceDate) return setFormError("The due date cannot be earlier than the invoice date.");
    if (currency.trim().length < 3) return setFormError("Enter a currency code such as BDT.");

    const items = [];
    for (const line of lines) {
      const quantity = Number(line.quantity);
      const unitPrice = Number(line.unitPrice);
      if (!Number.isInteger(quantity) || quantity < 0) {
        return setFormError(`Quantity for ${line.productName} must be a whole number, 0 or more.`);
      }
      if (!(unitPrice >= 0)) return setFormError(`Unit price for ${line.productName} cannot be negative.`);
      if (quantity > 0) items.push({ productId: line.productId, invoicedQuantity: quantity, unitPrice });
    }
    if (items.length === 0) return setFormError("Enter an invoiced quantity for at least one product.");

    for (const [label, value] of [["Discount", discountAmount], ["Tax", taxAmount], ["Shipping", shippingCost], ["Additional charges", additionalCharges]]) {
      if (!(Number(value) >= 0)) return setFormError(`${label} cannot be negative.`);
    }

    setIsSubmitting(true);
    try {
      const response = await InvoiceService.createInvoice({
        supplierInvoiceNumber: supplierInvoiceNumber.trim(),
        supplierId: po.supplier?._id,
        purchaseOrderId: po._id,
        purchaseOrderVersion: po.version,
        goodsReceiptIds: selectedReceiptIds,
        invoiceDate,
        dueDate,
        currency: currency.trim().toUpperCase(),
        items,
        discountAmount: Number(discountAmount) || 0,
        taxAmount: Number(taxAmount) || 0,
        shippingCost: Number(shippingCost) || 0,
        additionalCharges: Number(additionalCharges) || 0,
        notes: notes.trim() || undefined,
      });
      const created = response?.data;
      const createdId = created?._id || created?.id;
      navigate(createdId ? `/invoices/${createdId}` : "/invoices", {
        replace: true,
        state: { notice: "Invoice saved as a draft. Run the match to check it against the order and receipts." },
      });
    } catch (error) {
      setFormError(getErrorMessage(error, "Unable to create the invoice."));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) return <LoadingSpinner label="Loading..." />;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link to="/invoices" className="text-sm font-medium text-emerald-700 hover:underline">← Back to invoices</Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">New Supplier Invoice</h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter the bill exactly as the supplier sent it. It is saved as a draft, then checked against the order and the goods received.
        </p>
      </div>

      {loadError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Invoice details</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="po" className="mb-2 block text-sm font-medium text-slate-700">Purchase order *</label>
              <select id="po" value={poId} onChange={(e) => setPoId(e.target.value)} className={inputClass}>
                <option value="">Select a purchase order with received goods</option>
                {orders.map((order) => (
                  <option key={order._id} value={order._id}>
                    {order.poNumber} — {order.supplier?.supplierName || order.supplier?.companyName || "Supplier"}
                  </option>
                ))}
                {poId && !orders.some((order) => order._id === poId) && <option value={poId}>{po?.poNumber || "Selected order"}</option>}
              </select>
              {orders.length === 0 && (
                <p className="mt-2 text-xs text-slate-500">No orders have received goods yet. Receive and inspect goods first.</p>
              )}
            </div>
            <div>
              <label htmlFor="supplierInvoiceNumber" className="mb-2 block text-sm font-medium text-slate-700">Supplier invoice number *</label>
              <input id="supplierInvoiceNumber" value={supplierInvoiceNumber} onChange={(e) => setSupplierInvoiceNumber(e.target.value)} maxLength={100} className={inputClass} />
            </div>
            <div>
              <label htmlFor="currency" className="mb-2 block text-sm font-medium text-slate-700">Currency *</label>
              <input id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} maxLength={10} className={inputClass} />
            </div>
            <div>
              <label htmlFor="invoiceDate" className="mb-2 block text-sm font-medium text-slate-700">Invoice date *</label>
              <input id="invoiceDate" type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="dueDate" className="mb-2 block text-sm font-medium text-slate-700">Due date *</label>
              <input id="dueDate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
            </div>
          </div>
        </Card>

        {isLoadingPo && <LoadingSpinner label="Loading purchase order..." />}

        {po && !isLoadingPo && (
          <>
            <Card className="space-y-3">
              <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Goods receipts covered by this invoice</h2>
              {receipts.length === 0 ? (
                <p className="text-sm text-red-700">This order has no posted goods receipts, so it cannot be invoiced yet.</p>
              ) : (
                receipts.map((receipt) => (
                  <label key={receipt._id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={selectedReceiptIds.includes(receipt._id)} onChange={() => toggleReceipt(receipt._id)} />
                    {receipt.receiptNumber}
                  </label>
                ))
              )}
              <p className="text-xs text-slate-500">Changing the selection resets the quantities below to what those receipts accepted.</p>
            </Card>

            <Card className="space-y-4">
              <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Invoiced items</h2>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-3">Product</th>
                      <th className="px-3 py-3">Ordered</th>
                      <th className="px-3 py-3">Accepted</th>
                      <th className="px-3 py-3">PO price</th>
                      <th className="px-3 py-3">Invoiced qty</th>
                      <th className="px-3 py-3">Invoice price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lines.map((line) => (
                      <tr key={line.productId}>
                        <td className="px-3 py-3">
                          <p className="font-medium text-slate-800">{line.productName}</p>
                          <p className="text-xs text-slate-500">{line.sku}</p>
                        </td>
                        <td className="px-3 py-3">{line.orderedQuantity}</td>
                        <td className="px-3 py-3">{line.acceptedQuantity}</td>
                        <td className="px-3 py-3">{formatAmount(line.poUnitPrice)}</td>
                        <td className="px-3 py-3">
                          <input type="number" min="0" step="1" aria-label={`Invoiced quantity for ${line.productName}`} value={line.quantity} onChange={(e) => updateLine(line.productId, "quantity", e.target.value)} className="w-24 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
                        </td>
                        <td className="px-3 py-3">
                          <input type="number" min="0" step="0.01" aria-label={`Invoice unit price for ${line.productName}`} value={line.unitPrice} onChange={(e) => updateLine(line.productId, "unitPrice", e.target.value)} className="w-28 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                For the invoice to match automatically, the invoiced quantity must equal both the ordered and the accepted quantity, and the price must equal the order price.
              </p>
            </Card>

            <Card className="space-y-4">
              <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Totals and notes</h2>
              <div className="grid gap-5 sm:grid-cols-4">
                {[
                  ["Discount", discountAmount, setDiscountAmount],
                  ["Tax", taxAmount, setTaxAmount],
                  ["Shipping", shippingCost, setShippingCost],
                  ["Additional charges", additionalCharges, setAdditionalCharges],
                ].map(([label, value, setter]) => (
                  <div key={label}>
                    <label className="mb-2 block text-sm font-medium text-slate-700">{label}</label>
                    <input type="number" min="0" step="0.01" aria-label={label} value={value} onChange={(e) => setter(e.target.value)} className={inputClass} />
                  </div>
                ))}
                <div className="sm:col-span-4">
                  <label htmlFor="notes" className="mb-2 block text-sm font-medium text-slate-700">Notes</label>
                  <textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} className={inputClass} />
                </div>
              </div>
              <div className="space-y-1 rounded-lg bg-slate-50 p-4 text-sm">
                <div className="flex justify-between"><span className="text-slate-600">Subtotal</span><span>{formatAmount(totals.subtotal)}</span></div>
                <div className="flex justify-between text-base font-bold text-slate-900"><span>Invoice total</span><span>{currency} {formatAmount(totals.grand)}</span></div>
              </div>
            </Card>
          </>
        )}

        {formError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p>}

        <div className="flex flex-wrap justify-end gap-3">
          <Link to="/invoices" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</Link>
          <Button type="submit" isLoading={isSubmitting} disabled={!po || receipts.length === 0}>Save as draft</Button>
        </div>
      </form>
    </div>
  );
}