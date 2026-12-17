// src/pages/receipts/GoodsReceiptCreatePage.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { PurchaseService } from "../../services/purchaseService";
import { ReceiptService } from "../../services/receiptService";
import { WarehouseService } from "../../services/warehouseService";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { getErrorMessage } from "../purchases/purchaseShared";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const RECEIVABLE_STATUSES = ["READY_FOR_FULFILLMENT", "PARTIALLY_RECEIVED"];
const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function GoodsReceiptCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const presetPoId = searchParams.get("po") || "";

  const [orders, setOrders] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [poId, setPoId] = useState(OBJECT_ID_REGEX.test(presetPoId) ? presetPoId : "");
  const [po, setPo] = useState(null);
  const [isLoadingPo, setIsLoadingPo] = useState(false);

  const [warehouseId, setWarehouseId] = useState("");
  const [deliveryRef, setDeliveryRef] = useState("");
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState({});

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Orders that can receive goods + active warehouses
  useEffect(() => {
    let active = true;
    async function loadLookups() {
      try {
        const [orderResponses, warehouseResponse] = await Promise.all([
          Promise.all(
            RECEIVABLE_STATUSES.map((status) =>
              PurchaseService.getPurchaseOrders({ status, limit: 100 })
            )
          ),
          WarehouseService.getWarehouses({ status: "active", limit: 100 }),
        ]);
        if (!active) return;
        setOrders(orderResponses.flatMap((r) => (Array.isArray(r?.data) ? r.data : [])));
        setWarehouses(Array.isArray(warehouseResponse?.data) ? warehouseResponse.data : []);
      } catch (error) {
        if (active) setLoadError(getErrorMessage(error, "Unable to load purchase orders and warehouses."));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadLookups();
    return () => {
      active = false;
    };
  }, []);

  // Load the chosen order and pre-fill the remaining quantities
  useEffect(() => {
    if (!poId) {
    //   setPo(null);
      return undefined;
    }
    let active = true;
    async function loadPo() {
      setIsLoadingPo(true);
      setFormError("");
      try {
        const response = await PurchaseService.getPurchaseOrder(poId);
        if (!active) return;
        const order = response.data;
        setPo(order);
        const next = {};
        order.items.forEach((item) => {
          next[item.productId] = String(Math.max(0, item.orderedQuantity - (item.receivedQuantity || 0)));
        });
        setQuantities(next);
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

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting || !po) return;
    setFormError("");

    if (!RECEIVABLE_STATUSES.includes(po.status) && po.status !== "SENT_TO_SUPPLIER") {
      return setFormError("This purchase order is not ready to receive goods.");
    }
    if (!warehouseId) return setFormError("Select the warehouse that receives the goods.");
    if (!deliveryRef.trim()) return setFormError("Enter the supplier's delivery or challan reference.");

    const lines = [];
    for (const item of po.items) {
      const qty = Number(quantities[item.productId] || 0);
      if (!Number.isInteger(qty) || qty < 0) {
        return setFormError(`Quantity for ${item.productName} must be a whole number, 0 or more.`);
      }
      if (qty > 0) lines.push({ productId: item.productId, receivedQuantity: qty });
    }
    if (lines.length === 0) return setFormError("Enter a received quantity for at least one product.");

    setIsSubmitting(true);
    try {
      const response = await ReceiptService.createReceipt({
        purchaseOrderId: po._id,
        warehouseId,
        supplierDeliveryReference: deliveryRef.trim(),
        notes: notes.trim() || undefined,
        items: lines,
      });
      const created = response?.data;
      navigate(created?._id ? `/receipts/${created._id}` : "/receipts", {
        replace: true,
        state: { notice: "Receipt recorded. Inspect the goods to add them to stock." },
      });
    } catch (error) {
      setFormError(getErrorMessage(error, "Unable to record the receipt."));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) return <LoadingSpinner label="Loading..." />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link to="/receipts" className="text-sm font-medium text-emerald-700 hover:underline">← Back to goods receipts</Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Receive Goods</h1>
        <p className="mt-1 text-sm text-slate-500">
          Count what arrived. Nothing is added to stock until the goods are inspected.
        </p>
      </div>

      {loadError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Delivery</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="po" className="mb-2 block text-sm font-medium text-slate-700">Purchase order *</label>
              <select id="po" value={poId} onChange={(e) => setPoId(e.target.value)} className={inputClass}>
                <option value="">Select a purchase order</option>
                {orders.map((order) => (
                  <option key={order._id} value={order._id}>
                    {order.poNumber} — {order.supplier?.supplierName || order.supplier?.companyName || "Supplier"}
                  </option>
                ))}
                {poId && !orders.some((order) => order._id === poId) && (
                  <option value={poId}>{po?.poNumber || "Selected order"}</option>
                )}
              </select>
              {orders.length === 0 && (
                <p className="mt-2 text-xs text-slate-500">
                  No orders are ready to receive. An order must be accepted by the supplier first.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="warehouse" className="mb-2 block text-sm font-medium text-slate-700">Receiving warehouse *</label>
              <select id="warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className={inputClass}>
                <option value="">Select a warehouse</option>
                {warehouses.map((warehouse) => (
                  <option key={warehouse._id} value={warehouse._id}>{warehouse.warehouseName}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="deliveryRef" className="mb-2 block text-sm font-medium text-slate-700">Supplier delivery reference *</label>
              <input id="deliveryRef" value={deliveryRef} onChange={(e) => setDeliveryRef(e.target.value)} maxLength={100} placeholder="Challan or delivery note number" className={inputClass} />
            </div>
            <div>
              <label htmlFor="notes" className="mb-2 block text-sm font-medium text-slate-700">Notes</label>
              <input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
            </div>
          </div>
        </Card>

        {isLoadingPo && <LoadingSpinner label="Loading purchase order..." />}

        {po && !isLoadingPo && (
          <Card className="space-y-4">
            <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">
              Items on {po.poNumber}
            </h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-3">Product</th>
                    <th className="px-3 py-3">Ordered</th>
                    <th className="px-3 py-3">Already received</th>
                    <th className="px-3 py-3">Received now</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {po.items.map((item) => (
                    <tr key={item.productId}>
                      <td className="px-3 py-3">
                        <p className="font-medium text-slate-800">{item.productName}</p>
                        <p className="text-xs text-slate-500">{item.sku}</p>
                      </td>
                      <td className="px-3 py-3">{item.orderedQuantity}</td>
                      <td className="px-3 py-3">{item.receivedQuantity || 0}</td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          aria-label={`Received quantity for ${item.productName}`}
                          value={quantities[item.productId] ?? ""}
                          onChange={(e) => setQuantities((prev) => ({ ...prev, [item.productId]: e.target.value }))}
                          className="w-28 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">
              Leave a product at 0 if it did not arrive. The system allows up to 5% over the ordered quantity.
            </p>
          </Card>
        )}

        {formError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p>}

        <div className="flex flex-wrap justify-end gap-3">
          <Link to="/receipts" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</Link>
          <Button type="submit" isLoading={isSubmitting} disabled={!po}>Record receipt</Button>
        </div>
      </form>
    </div>
  );
}