// src/pages/purchases/PurchaseCreatePage.jsx
import { Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PurchaseService } from "../../services/purchaseService";
import { SupplierService } from "../../services/supplierService";
import { ProductService } from "../../services/productService";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, getErrorMessage } from "./purchaseShared";

const PAGE_SIZE = 100;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

function unwrapList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.data)) return response.data.data;
  return [];
}

async function fetchAllPages(fetchPage) {
  const all = [];
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages && page <= 25) {
    const response = await fetchPage({ page, limit: PAGE_SIZE });
    all.push(...unwrapList(response));
    const reported = Number(response?.meta?.totalPages ?? response?.data?.meta?.totalPages);
    if (!Number.isFinite(reported) || reported < 1) break;
    totalPages = reported;
    page += 1;
  }
  return all;
}

const getId = (record) => {
  const id = record?._id ?? record?.id;
  return typeof id === "string" && OBJECT_ID_REGEX.test(id) ? id : "";
};

function dateInput(offsetDays = 0) {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function lineTotals(item) {
  const qty = Number(item.orderedQuantity) || 0;
  const cost = Number(item.expectedUnitCost) || 0;
  const discount = Number(item.discount) || 0;
  const taxRate = Number(item.tax) || 0;
  const net = qty * cost - discount;
  return { gross: qty * cost, total: net + net * (taxRate / 100) };
}

export default function PurchaseCreatePage() {
  const navigate = useNavigate();

  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [isLoadingLookups, setIsLoadingLookups] = useState(true);
  const [lookupError, setLookupError] = useState("");

  const [supplierId, setSupplierId] = useState("");
  const [orderDate, setOrderDate] = useState(dateInput(0));
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(dateInput(7));
  const [selectedProductId, setSelectedProductId] = useState("");
  const [items, setItems] = useState([]);
  const [shippingCost, setShippingCost] = useState("0");
  const [otherCharges, setOtherCharges] = useState("0");
  const [notes, setNotes] = useState("");

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadLookups() {
      try {
        const [supplierList, productList] = await Promise.all([
          fetchAllPages((params) => SupplierService.getSuppliers({ ...params, status: "active" })),
          fetchAllPages((params) => ProductService.getProducts({ ...params, status: "active" })),
        ]);
        if (!active) return;
        setSuppliers(supplierList.filter((item) => getId(item)));
        setProducts(productList.filter((item) => getId(item)));
      } catch (error) {
        if (active) setLookupError(getErrorMessage(error, "Unable to load suppliers and products."));
      } finally {
        if (active) setIsLoadingLookups(false);
      }
    }
    loadLookups();
    return () => {
      active = false;
    };
  }, []);

  const availableProducts = useMemo(
    () => products.filter((product) => !items.some((item) => item.productId === getId(product))),
    [products, items]
  );

  const totals = useMemo(() => {
    const linesTotal = items.reduce((sum, item) => sum + lineTotals(item).total, 0);
    const grandTotal = linesTotal + (Number(shippingCost) || 0) + (Number(otherCharges) || 0);
    return { linesTotal, grandTotal };
  }, [items, shippingCost, otherCharges]);

  function addProduct() {
    const product = products.find((p) => getId(p) === selectedProductId);
    if (!product) return;
    setItems((previous) => [
      ...previous,
      {
        productId: getId(product),
        productName: product.productName,
        sku: product.sku,
        orderedQuantity: "1",
        expectedUnitCost: String(product?.pricing?.purchasePrice ?? 0),
        discount: "0",
        tax: "0",
      },
    ]);
    setSelectedProductId("");
  }

  function updateItem(productId, field, value) {
    setItems((previous) =>
      previous.map((item) => (item.productId === productId ? { ...item, [field]: value } : item))
    );
  }

  function removeItem(productId) {
    setItems((previous) => previous.filter((item) => item.productId !== productId));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    setFormError("");

    if (!supplierId) return setFormError("Select a supplier.");
    if (!expectedDeliveryDate || expectedDeliveryDate <= orderDate) {
      return setFormError("Expected delivery date must be after the order date.");
    }
    if (items.length === 0) return setFormError("Add at least one product.");

    for (const item of items) {
      const qty = Number(item.orderedQuantity);
      if (!Number.isInteger(qty) || qty < 1) {
        return setFormError(`Quantity for ${item.productName} must be a whole number of at least 1.`);
      }
      if (!(Number(item.expectedUnitCost) >= 0)) {
        return setFormError(`Unit cost for ${item.productName} cannot be negative.`);
      }
      if (Number(item.discount) < 0 || Number(item.tax) < 0 || Number(item.tax) > 100) {
        return setFormError(`Check the discount and tax values for ${item.productName}.`);
      }
    }

    setIsSubmitting(true);
    try {
      const response = await PurchaseService.createPurchaseOrder({
        supplierId,
        orderDate,
        expectedDeliveryDate,
        items: items.map((item) => ({
          productId: item.productId,
          orderedQuantity: Number(item.orderedQuantity),
          expectedUnitCost: Number(item.expectedUnitCost),
          discount: Number(item.discount) || 0,
          tax: Number(item.tax) || 0,
        })),
        shippingCost: Number(shippingCost) || 0,
        otherCharges: Number(otherCharges) || 0,
        notes: notes.trim(),
      });
      const created = response?.data;
      navigate(created?._id ? `/purchases/${created._id}` : "/purchases", {
        replace: true,
        state: { notice: "Purchase order created as a draft. Submit it for review when ready." },
      });
    } catch (error) {
      setFormError(getErrorMessage(error, "Unable to create the purchase order."));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoadingLookups) return <LoadingSpinner label="Loading suppliers and products..." />;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link to="/purchases" className="text-sm font-medium text-emerald-700 hover:underline">← Back to purchase orders</Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">New Purchase Order</h1>
        <p className="mt-1 text-sm text-slate-500">The order is saved as a draft until you submit it for review.</p>
      </div>

      {lookupError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{lookupError}</p>}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Order details</h2>
          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="supplier" className="mb-2 block text-sm font-medium text-slate-700">Supplier *</label>
              <select id="supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputClass}>
                <option value="">Select a supplier</option>
                {suppliers.map((supplier) => (
                  <option key={getId(supplier)} value={getId(supplier)}>
                    {supplier.supplierName || supplier.companyName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="orderDate" className="mb-2 block text-sm font-medium text-slate-700">Order date *</label>
              <input id="orderDate" type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="expectedDate" className="mb-2 block text-sm font-medium text-slate-700">Expected delivery *</label>
              <input id="expectedDate" type="date" value={expectedDeliveryDate} onChange={(e) => setExpectedDeliveryDate(e.target.value)} className={inputClass} />
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Products</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              aria-label="Select a product to add"
              className={`${inputClass} sm:flex-1`}
            >
              <option value="">Select a product to add</option>
              {availableProducts.map((product) => (
                <option key={getId(product)} value={getId(product)}>
                  {product.productName} ({product.sku})
                </option>
              ))}
            </select>
            <Button type="button" variant="secondary" disabled={!selectedProductId} onClick={addProduct}>
              Add product
            </Button>
          </div>

          {items.length === 0 ? (
            <p className="text-sm text-slate-500">No products added yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-3">Product</th>
                    <th className="px-3 py-3">Qty</th>
                    <th className="px-3 py-3">Unit cost</th>
                    <th className="px-3 py-3">Discount</th>
                    <th className="px-3 py-3">Tax %</th>
                    <th className="px-3 py-3 text-right">Line total</th>
                    <th className="px-3 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.productId}>
                      <td className="px-3 py-3">
                        <p className="font-medium text-slate-800">{item.productName}</p>
                        <p className="text-xs text-slate-500">{item.sku}</p>
                      </td>
                      {[
                        ["orderedQuantity", "1", "1"],
                        ["expectedUnitCost", "0", "0.01"],
                        ["discount", "0", "0.01"],
                        ["tax", "0", "0.01"],
                      ].map(([field, min, step]) => (
                        <td key={field} className="px-3 py-3">
                          <input
                            type="number"
                            min={min}
                            step={step}
                            max={field === "tax" ? "100" : undefined}
                            aria-label={`${field} for ${item.productName}`}
                            value={item[field]}
                            onChange={(e) => updateItem(item.productId, field, e.target.value)}
                            className="w-24 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                          />
                        </td>
                      ))}
                      <td className="px-3 py-3 text-right font-medium text-slate-800">
                        {formatAmount(lineTotals(item).total)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId)}
                          aria-label={`Remove ${item.productName}`}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Charges and notes</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="shipping" className="mb-2 block text-sm font-medium text-slate-700">Shipping cost</label>
              <input id="shipping" type="number" min="0" step="0.01" value={shippingCost} onChange={(e) => setShippingCost(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="other" className="mb-2 block text-sm font-medium text-slate-700">Other charges</label>
              <input id="other" type="number" min="0" step="0.01" value={otherCharges} onChange={(e) => setOtherCharges(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="notes" className="mb-2 block text-sm font-medium text-slate-700">Notes</label>
              <textarea id="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 p-4">
            <span className="text-sm font-medium text-slate-600">Grand total</span>
            <span className="text-xl font-bold text-slate-900">{formatAmount(totals.grandTotal)}</span>
          </div>
        </Card>

        {formError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p>}

        <div className="flex flex-wrap justify-end gap-3">
          <Link to="/purchases" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Cancel
          </Link>
          <Button type="submit" isLoading={isSubmitting}>Save as draft</Button>
        </div>
      </form>
    </div>
  );
}