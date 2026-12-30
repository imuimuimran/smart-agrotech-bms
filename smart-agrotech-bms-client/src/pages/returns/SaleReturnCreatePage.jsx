// src/pages/returns/SaleReturnCreatePage.jsx
import { Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { SaleReturnService } from "../../services/saleReturnService";
import { SaleService } from "../../services/saleService";
import { ProductService } from "../../services/productService";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, getErrorMessage } from "../purchases/purchaseShared";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

function unwrapList(response) {
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.data)) return response.data;
    return [];
}

async function fetchAllProducts() {
    const all = [];
    let page = 1;
    let totalPages = 1;
    while (page <= totalPages && page <= 25) {
        const response = await ProductService.getProducts({ page, limit: 100, status: "active" });
        all.push(...unwrapList(response));
        const reported = Number(response?.meta?.totalPages);
        if (!Number.isFinite(reported) || reported < 1) break;
        totalPages = reported;
        page += 1;
    }
    return all.filter((p) => OBJECT_ID_REGEX.test(String(p?._id)));
}

export default function SaleReturnCreatePage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const presetSale = searchParams.get("sale") || "";

    const [sales, setSales] = useState([]);
    const [products, setProducts] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [salePublicId, setSalePublicId] = useState(presetSale);
    const [eligibility, setEligibility] = useState(null);
    const [isLoadingSale, setIsLoadingSale] = useState(false);
    const [quantities, setQuantities] = useState({});

    const [returnType, setReturnType] = useState("RETURN");
    const [reason, setReason] = useState("");
    const [remarks, setRemarks] = useState("");

    const [replacementProductId, setReplacementProductId] = useState("");
    const [replacements, setReplacements] = useState([]);

    const [formError, setFormError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        let active = true;
        async function loadLookups() {
            try {
                const [saleResponse, productList] = await Promise.all([
                    SaleService.getSales({ page: 1, limit: 100 }),
                    fetchAllProducts(),
                ]);
                if (!active) return;
                setSales(unwrapList(saleResponse).filter((s) => ["CONFIRMED", "COMPLETED"].includes(s.status)));
                setProducts(productList);
            } catch (error) {
                if (active) setLoadError(getErrorMessage(error, "Unable to load sales and products."));
            } finally {
                if (active) setIsLoading(false);
            }
        }
        loadLookups();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!salePublicId) {
            setEligibility(null);
            return undefined;
        }
        let active = true;
        async function loadEligibility() {
            setIsLoadingSale(true);
            setFormError("");
            try {
                const response = await SaleReturnService.getEligibility(salePublicId);
                if (!active) return;
                setEligibility(response.data);
                const next = {};
                response.data.items.forEach((item) => {
                    next[item.originalSaleItemId] = "0";
                });
                setQuantities(next);
            } catch (error) {
                if (active) {
                    setEligibility(null);
                    setFormError(getErrorMessage(error, "Unable to load this sale."));
                }
            } finally {
                if (active) setIsLoadingSale(false);
            }
        }
        loadEligibility();
        return () => {
            active = false;
        };
    }, [salePublicId]);

    const returnLines = useMemo(() => {
        if (!eligibility) return [];
        return eligibility.items.map((item) => {
            const qty = Number(quantities[item.originalSaleItemId] || 0);
            return { item, qty, lineTotal: round2(qty * item.unitPrice) };
        });
    }, [eligibility, quantities]);

    const returnTotal = round2(returnLines.reduce((sum, l) => sum + l.lineTotal, 0));
    const replacementTotal = round2(
        replacements.reduce((sum, r) => sum + (Number(r.quantity) || 0) * r.unitPrice, 0)
    );

    function addReplacement() {
        const product = products.find((p) => p._id === replacementProductId);
        if (!product) return;
        setReplacements((previous) => [
            ...previous,
            {
                productId: product._id,
                productName: product.productName,
                sku: product.sku,
                quantity: "1",
                unitPrice: Number(product?.pricing?.sellingPrice ?? 0),
                unitCost: Number(product?.pricing?.purchasePrice ?? 0),
            },
        ]);
        setReplacementProductId("");
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (isSubmitting || !eligibility) return;
        setFormError("");

        if (!eligibility.returnable) {
            return setFormError(`A return cannot be made from a sale with status ${eligibility.saleStatus}.`);
        }
        if (reason.trim().length < 3) return setFormError("Enter the reason for the return.");

        const items = [];
        for (const line of returnLines) {
            const { item, qty } = line;
            if (!Number.isInteger(qty) || qty < 0) {
                return setFormError(`Quantity for ${item.productName} must be a whole number, 0 or more.`);
            }
            if (qty > item.remainingQuantity) {
                return setFormError(`Only ${item.remainingQuantity} of ${item.productName} can still be returned.`);
            }
            if (qty > 0) {
                items.push({
                    productId: item.productId,
                    productNameSnapshot: item.productName,
                    skuSnapshot: item.sku,
                    originalSaleItemId: item.originalSaleItemId,
                    soldQuantity: item.soldQuantity,
                    returnQuantity: qty,
                    unitPrice: item.unitPrice,
                    unitCost: item.unitCost,
                    lineTotal: round2(qty * item.unitPrice),
                    reason: reason.trim(),
                });
            }
        }
        if (items.length === 0) return setFormError("Enter a return quantity for at least one product.");

        let replacementItems = [];
        if (returnType === "EXCHANGE") {
            if (replacements.length === 0) return setFormError("Add at least one replacement product for an exchange.");
            for (const r of replacements) {
                const qty = Number(r.quantity);
                if (!Number.isInteger(qty) || qty < 1) return setFormError(`Replacement quantity for ${r.productName} must be at least 1.`);
            }
            replacementItems = replacements.map((r) => ({
                productId: r.productId,
                productNameSnapshot: r.productName,
                skuSnapshot: r.sku,
                quantity: Number(r.quantity),
                unitPrice: r.unitPrice,
                unitCost: r.unitCost,
                lineTotal: round2(Number(r.quantity) * r.unitPrice),
            }));
        }

        setIsSubmitting(true);
        try {
            const response = await SaleReturnService.createReturn({
                customerId: eligibility.customer._id,
                saleId: eligibility.saleId,
                warehouseId: eligibility.warehouse._id,
                returnType,
                items,
                replacementItems,
                reason: reason.trim(),
                remarks: remarks.trim() || undefined,
                totalQuantity: items.reduce((sum, i) => sum + i.returnQuantity, 0),
                totalAmount: round2(items.reduce((sum, i) => sum + i.lineTotal, 0)),
            });
            const created = response?.data;
            navigate(created?.publicId ? `/sale-returns/${created.publicId}` : "/sale-returns", {
                replace: true,
                state: { notice: "Return saved as a draft. Submit it for approval when ready." },
            });
        } catch (error) {
            setFormError(getErrorMessage(error, "Unable to create the return."));
        } finally {
            setIsSubmitting(false);
        }
    }

    if (isLoading) return <LoadingSpinner label="Loading..." />;

    const difference = round2(replacementTotal - returnTotal);

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <div>
                <Link to="/sale-returns" className="text-sm font-medium text-emerald-700 hover:underline">← Back to sales returns</Link>
                <h1 className="mt-3 text-2xl font-bold text-slate-900">New Sales Return</h1>
                <p className="mt-1 text-sm text-slate-500">Saved as a draft. Stock only changes after the return is approved and received.</p>
            </div>

            {loadError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}

            <form onSubmit={handleSubmit} className="space-y-6">
                <Card className="space-y-4">
                    <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Sale</h2>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                            <label htmlFor="sale" className="mb-2 block text-sm font-medium text-slate-700">Original sale *</label>
                            <select id="sale" value={salePublicId} onChange={(e) => setSalePublicId(e.target.value)} className={inputClass}>
                                <option value="">Select a sale</option>
                                {sales.map((sale) => (
                                    <option key={sale.publicId} value={sale.publicId}>
                                        {sale.invoiceNumber} — {sale.customerId?.name || "Customer"}
                                    </option>
                                ))}
                                {salePublicId && !sales.some((s) => s.publicId === salePublicId) && (
                                    <option value={salePublicId}>{eligibility?.invoiceNumber || salePublicId}</option>
                                )}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="returnType" className="mb-2 block text-sm font-medium text-slate-700">Type *</label>
                            <select id="returnType" value={returnType} onChange={(e) => setReturnType(e.target.value)} className={inputClass}>
                                <option value="RETURN">Return (customer gets credit or a refund)</option>
                                <option value="EXCHANGE">Exchange (customer takes other products)</option>
                            </select>
                        </div>
                    </div>
                    {eligibility && (
                        <p className="text-sm text-slate-600">
                            Customer: <span className="font-medium text-slate-800">{eligibility.customer?.name}</span> · Warehouse:{" "}
                            <span className="font-medium text-slate-800">{eligibility.warehouse?.name}</span>
                        </p>
                    )}
                </Card>

                {isLoadingSale && <LoadingSpinner label="Loading sale..." />}

                {eligibility && !isLoadingSale && (
                    <>
                        <Card className="space-y-4">
                            <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Products being returned</h2>
                            {!eligibility.returnable && (
                                <p className="text-sm text-red-700">This sale is {eligibility.saleStatus} and cannot have a return.</p>
                            )}
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-slate-200 text-sm">
                                    <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                                        <tr>
                                            <th className="px-3 py-3">Product</th>
                                            <th className="px-3 py-3">Sold</th>
                                            <th className="px-3 py-3">Already returned</th>
                                            <th className="px-3 py-3">Can return</th>
                                            <th className="px-3 py-3">Price</th>
                                            <th className="px-3 py-3">Return qty</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {eligibility.items.map((item) => (
                                            <tr key={item.originalSaleItemId}>
                                                <td className="px-3 py-3"><p className="font-medium text-slate-800">{item.productName}</p><p className="text-xs text-slate-500">{item.sku}</p></td>
                                                <td className="px-3 py-3">{item.soldQuantity}</td>
                                                <td className="px-3 py-3">{item.returnedQuantity}</td>
                                                <td className="px-3 py-3">{item.remainingQuantity}</td>
                                                <td className="px-3 py-3">{formatAmount(item.unitPrice)}</td>
                                                <td className="px-3 py-3">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={item.remainingQuantity}
                                                        step="1"
                                                        disabled={item.remainingQuantity === 0}
                                                        aria-label={`Return quantity for ${item.productName}`}
                                                        value={quantities[item.originalSaleItemId] ?? "0"}
                                                        onChange={(e) => setQuantities((prev) => ({ ...prev, [item.originalSaleItemId]: e.target.value }))}
                                                        className="w-24 rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:bg-slate-50"
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <p className="text-sm font-medium text-slate-800">Value of returned goods: {formatAmount(returnTotal)}</p>
                            <p className="text-xs text-slate-500">Prices are the prices on the original sale. Quantities that are in a return still waiting for approval are not counted as returned yet.</p>
                        </Card>

                        {returnType === "EXCHANGE" && (
                            <Card className="space-y-4">
                                <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Replacement products</h2>
                                <div className="flex flex-col gap-3 sm:flex-row">
                                    <select value={replacementProductId} onChange={(e) => setReplacementProductId(e.target.value)} aria-label="Select a replacement product" className={`${inputClass} sm:flex-1`}>
                                        <option value="">Select a product</option>
                                        {products.map((p) => <option key={p._id} value={p._id}>{p.productName} ({p.sku})</option>)}
                                    </select>
                                    <Button type="button" variant="secondary" disabled={!replacementProductId} onClick={addReplacement}>Add product</Button>
                                </div>
                                {replacements.length === 0 ? (
                                    <p className="text-sm text-slate-500">No replacement products added yet.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {replacements.map((r, index) => (
                                            <div key={`${r.productId}-${index}`} className="flex items-center justify-between gap-3 text-sm">
                                                <span className="text-slate-800">{r.productName} <span className="text-slate-500">at {formatAmount(r.unitPrice)}</span></span>
                                                <span className="flex items-center gap-3">
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        step="1"
                                                        aria-label={`Quantity of ${r.productName}`}
                                                        value={r.quantity}
                                                        onChange={(e) => setReplacements((prev) => prev.map((x, i) => (i === index ? { ...x, quantity: e.target.value } : x)))}
                                                        className="w-24 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                                                    />
                                                    <button type="button" aria-label={`Remove ${r.productName}`} onClick={() => setReplacements((prev) => prev.filter((_, i) => i !== index))} className="text-slate-400 hover:text-red-600">
                                                        <Trash2 size={17} />
                                                    </button>
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <div className="rounded-lg bg-slate-50 p-4 text-sm">
                                    <div className="flex justify-between"><span className="text-slate-600">Replacement value</span><span>{formatAmount(replacementTotal)}</span></div>
                                    <div className="mt-1 flex justify-between font-semibold text-slate-900">
                                        <span>{difference > 0 ? "Customer owes" : difference < 0 ? "Customer is credited" : "Even exchange"}</span>
                                        <span>{formatAmount(Math.abs(difference))}</span>
                                    </div>
                                </div>
                                <p className="text-xs text-slate-500">Replacement prices come from the product price list when the return is saved. The warehouse must have the replacement products in stock when the return is received.</p>
                            </Card>
                        )}

                        <Card className="space-y-4">
                            <h2 className="border-b border-slate-100 pb-2 text-lg font-semibold text-slate-900">Reason</h2>
                            <div>
                                <label htmlFor="reason" className="mb-2 block text-sm font-medium text-slate-700">Why is it coming back? *</label>
                                <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className={inputClass} />
                            </div>
                            <div>
                                <label htmlFor="remarks" className="mb-2 block text-sm font-medium text-slate-700">Remarks</label>
                                <textarea id="remarks" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={inputClass} />
                            </div>
                        </Card>
                    </>
                )}

                {formError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p>}

                <div className="flex flex-wrap justify-end gap-3">
                    <Link to="/sale-returns" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</Link>
                    <Button type="submit" isLoading={isSubmitting} disabled={!eligibility || !eligibility.returnable}>Save as draft</Button>
                </div>
            </form>
        </div>
    );
}