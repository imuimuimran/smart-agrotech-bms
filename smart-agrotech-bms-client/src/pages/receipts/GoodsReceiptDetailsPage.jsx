// src/pages/receipts/GoodsReceiptDetailsPage.jsx
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ReceiptService } from "../../services/receiptService";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import {
  INSPECTION_LABELS,
  RECEIPT_STATUS_LABELS,
  formatAmount,
  formatDate,
  formatDateTime,
  formatLabel,
  getErrorMessage,
  inspectionVariant,
  receiptVariant,
} from "../purchases/purchaseShared";

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

const CONDITIONS = ["NEW", "DAMAGED", "DEFECTIVE", "INCORRECT"];
const CHECKLIST = ["Packaging intact", "Quantity matches the delivery note", "Products match the order"];
const DISCREPANCY_TYPES = [
  "SHORT_SHIPMENT", "OVER_SHIPMENT", "DAMAGED_GOODS", "WRONG_PRODUCT", "WRONG_VARIANT", "WRONG_BATCH",
  "WRONG_SERIAL", "QUALITY_FAILURE", "EXPIRED_PRODUCT", "MISSING_COMPONENT", "PACKAGING_DAMAGE",
  "SPECIFICATION_MISMATCH", "DOCUMENTATION_MISMATCH", "OTHER",
];
const SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const RESOLUTION_TYPES = [
  "NO_ACTION", "ACCEPT_AS_IS", "PRICE_ADJUSTMENT", "CREDIT_NOTE", "SUPPLIER_RETURN", "SUPPLIER_EXCHANGE",
  "REPLACEMENT", "PARTIALLY_REPLACEMENT", "ADDITIONAL_SHIPMENT", "CANCEL_REMAINING", "INTERNAL_ADJUSTMENT", "OTHER",
];

function Field({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-800">{value || "—"}</dd>
    </div>
  );
}

function ResolutionForm({ discrepancy, items, onSubmit, busy }) {
  const [type, setType] = useState("SUPPLIER_RETURN");
  const [productId, setProductId] = useState(items[0]?.productId || "");
  const [quantity, setQuantity] = useState("1");
  const [value, setValue] = useState("0");
  const [notes, setNotes] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    void onSubmit(discrepancy._id, {
      type,
      productId,
      quantity: Number(quantity),
      value: Number(value) || 0,
      notes: notes.trim(),
    }).then((ok) => {
      if (ok) setNotes("");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-6">
      <select aria-label="Resolution type" value={type} onChange={(e) => setType(e.target.value)} className={`${inputClass} sm:col-span-2`}>
        {RESOLUTION_TYPES.map((t) => <option key={t} value={t}>{formatLabel(t)}</option>)}
      </select>
      <select aria-label="Product" value={productId} onChange={(e) => setProductId(e.target.value)} className={`${inputClass} sm:col-span-2`}>
        {items.map((item) => <option key={item.productId} value={item.productId}>{item.productName}</option>)}
      </select>
      <input type="number" min="1" aria-label="Quantity" placeholder="Qty" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass} />
      <input type="number" min="0" step="0.01" aria-label="Value" placeholder="Value" value={value} onChange={(e) => setValue(e.target.value)} className={inputClass} />
      <input aria-label="Justification" placeholder="Justification (at least 5 characters)" value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass} sm:col-span-5`} />
      <Button type="submit" disabled={busy}>Propose</Button>
    </form>
  );
}

export default function GoodsReceiptDetailsPage() {
  const { id } = useParams();
  const location = useLocation();

  const [receipt, setReceipt] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [message, setMessage] = useState(location.state?.notice || "");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  // Inspection form
  const [accepted, setAccepted] = useState({});
  const [conditions, setConditions] = useState({});
  const [batches, setBatches] = useState({});
  const [checks, setChecks] = useState(() => CHECKLIST.map(() => true));
  const [inspectionNotes, setInspectionNotes] = useState("");

  // Discrepancy form
  const [dType, setDType] = useState("SHORT_SHIPMENT");
  const [dSeverity, setDSeverity] = useState("MEDIUM");
  const [dProductId, setDProductId] = useState("");
  const [dAffected, setDAffected] = useState("1");
  const [dDescription, setDDescription] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await ReceiptService.getReceipt(id);
      const data = response.data;
      setReceipt(data);
      setLoadError("");
      const nextAccepted = {};
      const nextConditions = {};
      data.items.forEach((item) => {
        nextAccepted[item.productId] = String(item.receivedQuantity);
        nextConditions[item.productId] = "NEW";
      });
      setAccepted(nextAccepted);
      setConditions(nextConditions);
      setDProductId((current) => current || data.items[0]?.productId || "");
    } catch (error) {
      setReceipt(null);
      setLoadError(getErrorMessage(error, "Unable to load this goods receipt."));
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

  const inspectionLines = useMemo(() => {
    if (!receipt) return [];
    return receipt.items.map((item) => {
      const acceptedQty = Number(accepted[item.productId]);
      const valid = Number.isInteger(acceptedQty) && acceptedQty >= 0 && acceptedQty <= item.receivedQuantity;
      return { item, acceptedQty, rejectedQty: valid ? item.receivedQuantity - acceptedQty : 0, valid };
    });
  }, [receipt, accepted]);

  const suggestedResult = useMemo(() => {
    const totalAccepted = inspectionLines.reduce((sum, l) => sum + (l.valid ? l.acceptedQty : 0), 0);
    const totalRejected = inspectionLines.reduce((sum, l) => sum + l.rejectedQty, 0);
    if (totalAccepted === 0) return "FAILED";
    return totalRejected === 0 ? "PASSED" : "PARTIALLY_PASSED";
  }, [inspectionLines]);

  async function handleInspection(event) {
    event.preventDefault();
    setActionError("");
    setMessage("");

    if (inspectionLines.some((l) => !l.valid)) {
      setActionError("Accepted quantities must be whole numbers from 0 up to the received quantity.");
      return;
    }
    if (!window.confirm("Post this inspection? Accepted units will be added to warehouse stock and this cannot be undone.")) {
      return;
    }

    setBusy(true);
    try {
      await ReceiptService.submitInspection(id, {
        result: suggestedResult,
        checklist: CHECKLIST.map((criterion, index) => ({ criterion, passed: checks[index] })),
        notes: inspectionNotes.trim() || undefined,
        items: inspectionLines.map((l) => ({
          productId: l.item.productId,
          acceptedQuantity: l.acceptedQty,
          rejectedQuantity: l.rejectedQty,
          condition: l.rejectedQty > 0 && conditions[l.item.productId] === "NEW" ? "DAMAGED" : conditions[l.item.productId],
          batchNumber: batches[l.item.productId]?.trim() || undefined,
        })),
      });
      setMessage("Inspection posted. Accepted units have been added to stock.");
      await load();
    } catch (error) {
      setActionError(getErrorMessage(error, "Unable to post the inspection."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDiscrepancy(event) {
    event.preventDefault();
    setActionError("");
    setMessage("");

    const item = receipt.items.find((i) => i.productId === dProductId);
    const affected = Number(dAffected);
    if (!item) return setActionError("Select the affected product.");
    if (!Number.isInteger(affected) || affected < 1) return setActionError("Affected quantity must be a whole number of at least 1.");
    if (dDescription.trim().length < 5) return setActionError("Describe the problem (at least 5 characters).");

    setBusy(true);
    try {
      await ReceiptService.raiseDiscrepancy(id, {
        type: dType,
        severity: dSeverity,
        description: dDescription.trim(),
        items: [
          {
            productId: item.productId,
            expectedQuantity: item.orderedQuantity,
            receivedQuantity: item.receivedQuantity,
            affectedQuantity: affected,
          },
        ],
      });
      setMessage("Discrepancy recorded.");
      setDDescription("");
      setDAffected("1");
      await load();
    } catch (error) {
      setActionError(getErrorMessage(error, "Unable to record the discrepancy."));
    } finally {
      setBusy(false);
    }
  }

  async function handleResolution(discrepancyId, payload) {
    setActionError("");
    setMessage("");
    if (payload.notes.length < 5) {
      setActionError("Enter a justification of at least 5 characters.");
      return false;
    }
    setBusy(true);
    try {
      await ReceiptService.proposeResolution(discrepancyId, payload);
      setMessage("Resolution proposed.");
      await load();
      return true;
    } catch (error) {
      setActionError(getErrorMessage(error, "Unable to propose the resolution."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) return <LoadingSpinner label="Loading goods receipt..." />;

  if (loadError || !receipt) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">{loadError || "Goods receipt not found."}</p>
        <Link to="/receipts" className="text-sm font-medium text-emerald-700">Back to goods receipts</Link>
      </div>
    );
  }

  const isDraft = receipt.status === "DRAFT";
  const isFinalized = receipt.status === "FINALIZED";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link to="/receipts" className="mb-2 inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-800">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to goods receipts
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{receipt.receiptNumber}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Received {formatDate(receipt.receivedAt)} by {receipt.receivedBy?.name || "—"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={receiptVariant(receipt.status)}>{RECEIPT_STATUS_LABELS[receipt.status] || receipt.status}</Badge>
          <Badge variant={inspectionVariant(receipt.inspectionStatus)}>
            Inspection: {INSPECTION_LABELS[receipt.inspectionStatus] || receipt.inspectionStatus}
          </Badge>
        </div>
      </div>

      {message && <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}
      {actionError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}

      <Card>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-slate-500">Purchase order</dt>
            <dd className="mt-1 text-sm">
              {receipt.purchaseOrder?._id ? (
                <Link to={`/purchases/${receipt.purchaseOrder._id}`} className="font-medium text-emerald-700 hover:underline">
                  {receipt.purchaseOrder.poNumber}
                </Link>
              ) : "—"}
            </dd>
          </div>
          <Field label="Supplier" value={receipt.supplier?.supplierName || receipt.supplier?.companyName} />
          <Field label="Warehouse" value={receipt.warehouse?.warehouseName} />
          <Field label="Delivery reference" value={receipt.supplierDeliveryReference} />
        </dl>
        {receipt.notes && <p className="mt-4 text-sm text-slate-600"><span className="font-medium text-slate-700">Notes: </span>{receipt.notes}</p>}
      </Card>

      <Card className="p-0!">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Items</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Product</th>
                <th className="px-6 py-3">Ordered</th>
                <th className="px-6 py-3">Received</th>
                <th className="px-6 py-3">Accepted</th>
                <th className="px-6 py-3">Rejected</th>
                <th className="px-6 py-3">Condition</th>
                <th className="px-6 py-3">Unit cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {receipt.items.map((item) => (
                <tr key={item.productId}>
                  <td className="px-6 py-3">
                    <p className="font-medium text-slate-800">{item.productName}</p>
                    <p className="text-xs text-slate-500">{item.sku}{item.batchNumber ? ` · Batch ${item.batchNumber}` : ""}</p>
                  </td>
                  <td className="px-6 py-3">{item.orderedQuantity}</td>
                  <td className="px-6 py-3">{item.receivedQuantity}</td>
                  <td className="px-6 py-3">{isFinalized ? item.acceptedQuantity : "—"}</td>
                  <td className="px-6 py-3">{isFinalized ? item.rejectedQuantity : "—"}</td>
                  <td className="px-6 py-3">{isFinalized ? formatLabel(item.condition) : "—"}</td>
                  <td className="px-6 py-3">{formatAmount(item.unitCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {isDraft && (
        <Card>
          <form onSubmit={handleInspection} className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Inspect and post to stock</h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter how many units passed. Units that did not pass are recorded as rejected. Accepted units are added to
                {" "}{receipt.warehouse?.warehouseName || "the warehouse"} when you post.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-3">Product</th>
                    <th className="px-3 py-3">Received</th>
                    <th className="px-3 py-3">Accepted</th>
                    <th className="px-3 py-3">Rejected</th>
                    <th className="px-3 py-3">Condition of rejects</th>
                    <th className="px-3 py-3">Batch (optional)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspectionLines.map(({ item, rejectedQty }) => (
                    <tr key={item.productId}>
                      <td className="px-3 py-3 font-medium text-slate-800">{item.productName}</td>
                      <td className="px-3 py-3">{item.receivedQuantity}</td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="0"
                          max={item.receivedQuantity}
                          aria-label={`Accepted quantity for ${item.productName}`}
                          value={accepted[item.productId] ?? ""}
                          onChange={(e) => setAccepted((prev) => ({ ...prev, [item.productId]: e.target.value }))}
                          className="w-24 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                        />
                      </td>
                      <td className="px-3 py-3">{rejectedQty}</td>
                      <td className="px-3 py-3">
                        <select
                          aria-label={`Condition for ${item.productName}`}
                          value={conditions[item.productId] || "NEW"}
                          disabled={rejectedQty === 0}
                          onChange={(e) => setConditions((prev) => ({ ...prev, [item.productId]: e.target.value }))}
                          className="rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:bg-slate-50"
                        >
                          {CONDITIONS.map((c) => <option key={c} value={c}>{formatLabel(c)}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <input
                          aria-label={`Batch number for ${item.productName}`}
                          value={batches[item.productId] ?? ""}
                          onChange={(e) => setBatches((prev) => ({ ...prev, [item.productId]: e.target.value }))}
                          className="w-32 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-slate-700">Checklist</legend>
              {CHECKLIST.map((criterion, index) => (
                <label key={criterion} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={checks[index]}
                    onChange={(e) => setChecks((prev) => prev.map((value, i) => (i === index ? e.target.checked : value)))}
                  />
                  {criterion}
                </label>
              ))}
            </fieldset>

            <div>
              <label htmlFor="inspection-notes" className="mb-2 block text-sm font-medium text-slate-700">Inspection notes</label>
              <textarea id="inspection-notes" rows={2} value={inspectionNotes} onChange={(e) => setInspectionNotes(e.target.value)} maxLength={1000} className={inputClass} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                Result: <Badge variant={inspectionVariant(suggestedResult)}>{INSPECTION_LABELS[suggestedResult]}</Badge>
              </p>
              <Button type="submit" isLoading={busy}>Post inspection and add to stock</Button>
            </div>
          </form>
        </Card>
      )}

      {isFinalized && receipt.inspection && (
        <Card>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Inspection</h2>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Result" value={INSPECTION_LABELS[receipt.inspection.result] || receipt.inspection.result} />
            <Field label="Inspected by" value={receipt.inspection.inspectedBy?.name} />
            <Field label="Posted" value={formatDateTime(receipt.postedAt || receipt.inspection.inspectedAt)} />
          </dl>
          {Array.isArray(receipt.inspection.checklist) && receipt.inspection.checklist.length > 0 && (
            <ul className="mt-4 space-y-1 text-sm text-slate-700">
              {receipt.inspection.checklist.map((entry) => (
                <li key={entry.criterion}>{entry.passed ? "✓" : "✗"} {entry.criterion}</li>
              ))}
            </ul>
          )}
          {receipt.inspection.notes && <p className="mt-3 text-sm text-slate-600">{receipt.inspection.notes}</p>}
        </Card>
      )}

      {isFinalized && (
        <Card className="space-y-5">
          <h2 className="text-lg font-semibold text-slate-900">Discrepancies</h2>

          {receipt.discrepancies.length === 0 ? (
            <p className="text-sm text-slate-500">No discrepancies recorded for this receipt.</p>
          ) : (
            <div className="space-y-4">
              {receipt.discrepancies.map((discrepancy) => (
                <div key={discrepancy._id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-slate-800">
                      {discrepancy.discrepancyNumber} · {formatLabel(discrepancy.type)}
                    </p>
                    <div className="flex gap-2">
                      <Badge variant={["HIGH", "CRITICAL"].includes(discrepancy.severity) ? "danger" : "warning"}>{discrepancy.severity}</Badge>
                      <Badge variant="neutral">{formatLabel(discrepancy.status)}</Badge>
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{discrepancy.description}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {discrepancy.quantityImpact} unit(s) affected · estimated value {formatAmount(discrepancy.estimatedValueImpact)}
                  </p>

                  {discrepancy.resolutions.length > 0 && (
                    <ul className="mt-3 space-y-1 text-sm text-slate-700">
                      {discrepancy.resolutions.map((resolution) => (
                        <li key={resolution._id}>
                          {formatLabel(resolution.type)} · {resolution.quantity} unit(s) · {formatAmount(resolution.value)} ·{" "}
                          <span className="text-slate-500">{formatLabel(resolution.status)}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <ResolutionForm discrepancy={discrepancy} items={receipt.items} onSubmit={handleResolution} busy={busy} />
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleDiscrepancy} className="space-y-4 border-t border-slate-100 pt-5">
            <h3 className="text-base font-semibold text-slate-900">Report a problem with this delivery</h3>
            <div className="grid gap-4 sm:grid-cols-4">
              <select aria-label="Discrepancy type" value={dType} onChange={(e) => setDType(e.target.value)} className={inputClass}>
                {DISCREPANCY_TYPES.map((t) => <option key={t} value={t}>{formatLabel(t)}</option>)}
              </select>
              <select aria-label="Severity" value={dSeverity} onChange={(e) => setDSeverity(e.target.value)} className={inputClass}>
                {SEVERITIES.map((s) => <option key={s} value={s}>{formatLabel(s)}</option>)}
              </select>
              <select aria-label="Affected product" value={dProductId} onChange={(e) => setDProductId(e.target.value)} className={inputClass}>
                {receipt.items.map((item) => <option key={item.productId} value={item.productId}>{item.productName}</option>)}
              </select>
              <input type="number" min="1" aria-label="Affected quantity" placeholder="Affected qty" value={dAffected} onChange={(e) => setDAffected(e.target.value)} className={inputClass} />
            </div>
            <textarea aria-label="Description" rows={2} placeholder="Describe the problem" value={dDescription} onChange={(e) => setDDescription(e.target.value)} className={inputClass} />
            <Button type="submit" variant="secondary" disabled={busy}>Record discrepancy</Button>
          </form>
        </Card>
      )}
    </div>
  );
}