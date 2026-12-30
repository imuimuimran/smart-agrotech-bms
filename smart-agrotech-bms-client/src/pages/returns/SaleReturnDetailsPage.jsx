// src/pages/returns/SaleReturnDetailsPage.jsx
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { SaleReturnService } from "../../services/saleReturnService";
import { useAuth } from "../../hooks/useAuth";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, formatDate, getErrorMessage, getRole } from "../purchases/purchaseShared";
import { RETURN_STATUS_LABELS, RETURN_TYPE_LABELS, returnStatusVariant } from "./returnShared";

const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

function Field({ label, value }) {
    return (
        <div>
            <dt className="text-xs font-medium text-slate-500">{label}</dt>
            <dd className="mt-1 text-sm text-slate-800">{value || "—"}</dd>
        </div>
    );
}

function Row({ label, value, strong }) {
    return (
        <div className="flex items-center justify-between py-1.5 text-sm">
            <span className="text-slate-500">{label}</span>
            <span className={strong ? "font-semibold text-slate-900" : "text-slate-700"}>{value}</span>
        </div>
    );
}

function ItemsTable({ title, headings, rows }) {
    return (
        <Card className="p-0!">
            <div className="border-b border-slate-200 px-6 py-4"><h2 className="text-lg font-semibold text-slate-900">{title}</h2></div>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                        <tr>{headings.map((h) => <th key={h} className="px-6 py-3">{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {rows.map((cells, i) => (
                            <tr key={i}>{cells.map((c, j) => <td key={j} className={`px-6 py-3 ${j === 0 ? "font-medium text-slate-800" : "text-slate-700"}`}>{c}</td>)}</tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Card>
    );
}

export default function SaleReturnDetailsPage() {
    const { publicId } = useParams();
    const location = useLocation();
    const { user } = useAuth();
    const isAdmin = getRole(user) === "admin";

    const [ret, setRet] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [busyAction, setBusyAction] = useState("");
    const [actionError, setActionError] = useState("");
    const [message, setMessage] = useState(location.state?.notice || "");
    const [comment, setComment] = useState("");

    const load = useCallback(async () => {
        try {
            const response = await SaleReturnService.getReturn(publicId);
            setRet(response.data);
            setLoadError("");
        } catch (error) {
            setRet(null);
            setLoadError(getErrorMessage(error, "Unable to load this return."));
        } finally {
            setIsLoading(false);
        }
    }, [publicId]);

    useEffect(() => {
        const timer = setTimeout(() => {
            void load();
        }, 0);
        return () => clearTimeout(timer);
    }, [load]);

    async function run(name, successMessage, call) {
        setBusyAction(name);
        setActionError("");
        setMessage("");
        try {
            await call();
            setMessage(successMessage);
            setComment("");
            await load();
        } catch (error) {
            setActionError(getErrorMessage(error, "The action could not be completed."));
        } finally {
            setBusyAction("");
        }
    }

    function handleReject() {
        if (comment.trim().length < 3) {
            setActionError("Enter a reason for rejecting (at least 3 characters).");
            return;
        }
        void run("reject", "Return rejected.", () => SaleReturnService.runAction(publicId, "reject", { remarks: comment.trim() }));
    }

    function handleCancel() {
        if (!window.confirm("Cancel this return? This cannot be undone.")) return;
        void run("cancel", "Return cancelled.", () =>
            SaleReturnService.runAction(publicId, "cancel", comment.trim() ? { remarks: comment.trim() } : {})
        );
    }

    function handleProcess() {
        const exchange = ret.returnType === "EXCHANGE";
        const text = exchange
            ? "Receive the returned goods into stock and issue the replacement products? This changes stock and cannot be undone."
            : "Receive the returned goods into stock? This changes stock and cannot be undone.";
        if (!window.confirm(text)) return;
        void run("process", "Stock updated. The return is complete.", () => SaleReturnService.runAction(publicId, "process"));
    }

    function handleSettle() {
        if (!window.confirm("Settle the customer's account for this return? This changes their balance and cannot be undone.")) return;
        void run("settle", "Customer account settled.", () => SaleReturnService.settleCustomerAccount(publicId));
    }

    if (isLoading) return <LoadingSpinner label="Loading return..." />;

    if (loadError || !ret) {
        return (
            <div className="space-y-4">
                <p className="text-sm text-red-600">{loadError || "Return not found."}</p>
                <Link to="/sale-returns" className="text-sm font-medium text-emerald-700">Back to sales returns</Link>
            </div>
        );
    }

    const status = ret.status;
    const busy = Boolean(busyAction);
    const s = ret.settlement;

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <Link to="/sale-returns" className="mb-2 inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-800">
                        <ArrowLeft className="mr-1 h-4 w-4" /> Back to sales returns
                    </Link>
                    <h1 className="text-2xl font-bold text-slate-900">{ret.returnNumber}</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {RETURN_TYPE_LABELS[ret.returnType] || ret.returnType} · created by {ret.createdBy?.name || "—"} on {formatDate(ret.createdAt)}
                    </p>
                </div>
                <Badge variant={returnStatusVariant(status)}>{RETURN_STATUS_LABELS[status] || status}</Badge>
            </div>

            {message && <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}
            {actionError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card>
                    <h2 className="mb-3 text-base font-semibold text-slate-900">Sale</h2>
                    <dl className="space-y-3">
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Invoice</dt>
                            <dd className="mt-1 text-sm">
                                {ret.sale?.publicId ? <Link to={`/sales/${ret.sale.publicId}`} className="font-medium text-emerald-700 hover:underline">{ret.sale.invoiceNumber}</Link> : "—"}
                            </dd>
                        </div>
                        <Field label="Customer" value={ret.customer?.name} />
                        <Field label="Warehouse" value={ret.warehouse?.warehouseName} />
                    </dl>
                </Card>
                <Card>
                    <h2 className="mb-3 text-base font-semibold text-slate-900">Reason</h2>
                    <dl className="space-y-3">
                        <Field label="Reason" value={ret.reason} />
                        <Field label="Remarks" value={ret.remarks} />
                        <Field label="Approved by" value={ret.approvedBy ? `${ret.approvedBy.name} on ${formatDate(ret.approvedAt)}` : ""} />
                    </dl>
                </Card>
                <Card>
                    <h2 className="mb-2 text-base font-semibold text-slate-900">Totals</h2>
                    <Row label="Units returned" value={ret.totalQuantity} />
                    <Row label="Value of returned goods" value={formatAmount(ret.totalAmount)} strong />
                    {ret.replacementItems.length > 0 && (
                        <Row label="Replacement value" value={formatAmount(ret.replacementItems.reduce((sum, r) => sum + r.lineTotal, 0))} />
                    )}
                </Card>
            </div>

            <Card className="space-y-4">
                <h2 className="text-lg font-semibold text-slate-900">Next step</h2>

                {status === "DRAFT" && (
                    <div className="flex flex-wrap items-center gap-3">
                        <p className="text-sm text-slate-600">This return is a draft. Submit it so it can be approved.</p>
                        <Button isLoading={busyAction === "submit"} disabled={busy} onClick={() => run("submit", "Submitted for approval.", () => SaleReturnService.runAction(publicId, "submit"))}>
                            Submit for approval
                        </Button>
                        <Button variant="danger" disabled={busy} onClick={handleCancel}>Cancel return</Button>
                    </div>
                )}

                {status === "PENDING_APPROVAL" && (
                    <div className="space-y-3">
                        {!isAdmin && <p className="text-sm text-amber-700">Waiting for an admin to approve or reject this return.</p>}
                        <div>
                            <label htmlFor="decision-comment" className="mb-2 block text-sm font-medium text-slate-700">
                                Comment {isAdmin ? "(required to reject)" : "(optional, used if you cancel)"}
                            </label>
                            <textarea id="decision-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} className={inputClass} />
                        </div>
                        <div className="flex flex-wrap gap-3">
                            {isAdmin && (
                                <>
                                    <Button isLoading={busyAction === "approve"} disabled={busy} onClick={() => run("approve", "Return approved.", () => SaleReturnService.runAction(publicId, "approve"))}>Approve</Button>
                                    <Button variant="danger" isLoading={busyAction === "reject"} disabled={busy} onClick={handleReject}>Reject</Button>
                                </>
                            )}
                            <Button variant="secondary" disabled={busy} onClick={handleCancel}>Cancel return</Button>
                        </div>
                    </div>
                )}

                {status === "APPROVED" && (
                    <div className="flex flex-wrap items-center gap-3">
                        <p className="text-sm text-slate-600">
                            Approved. When the goods are physically back, receive them into stock{ret.returnType === "EXCHANGE" ? " and issue the replacements" : ""}.
                        </p>
                        {isAdmin ? (
                            <Button isLoading={busyAction === "process"} disabled={busy} onClick={handleProcess}>Receive stock</Button>
                        ) : (
                            <p className="text-sm text-amber-700">An admin needs to receive the stock.</p>
                        )}
                    </div>
                )}

                {status === "COMPLETED" && !s && (
                    <div className="flex flex-wrap items-center gap-3">
                        <p className="text-sm text-slate-600">Stock is updated. The last step is settling the customer's account: their due balance is reduced first, and any remainder is a refund.</p>
                        {isAdmin ? (
                            <Button isLoading={busyAction === "settle"} disabled={busy} onClick={handleSettle}>Settle customer account</Button>
                        ) : (
                            <p className="text-sm text-amber-700">An admin needs to settle the account.</p>
                        )}
                    </div>
                )}

                {s && (
                    <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-800">Customer account settled ({s.reconciliationNumber}) on {formatDate(s.reconciledAt)}</p>
                        <Row label="Customer balance before" value={formatAmount(s.previousBalance)} />
                        <Row label="Customer balance after" value={formatAmount(s.resultingBalance)} strong />
                        {s.refundAmount > 0 && <Row label="Refund to pay the customer" value={formatAmount(s.refundAmount)} strong />}
                        {s.extraDue > 0 && <Row label="Added to the customer's due (replacement costs more)" value={formatAmount(s.extraDue)} />}
                        {s.refundAmount > 0 && <p className="pt-2 text-xs text-slate-500">Pay the refund to the customer in cash or by transfer; the system does not record that payment.</p>}
                    </div>
                )}

                {["REJECTED", "CANCELLED"].includes(status) && <p className="text-sm text-slate-600">This return is closed. Nothing changed in stock or the customer's account.</p>}
                {status === "PROCESSING" && <p className="text-sm text-slate-600">Stock is being updated. Refresh in a moment.</p>}
            </Card>

            <ItemsTable
                title="Returned goods"
                headings={["Product", "SKU", "Sold", "Returned", "Price", "Total"]}
                rows={ret.items.map((i) => [i.productName, i.sku, i.soldQuantity, i.returnQuantity, formatAmount(i.unitPrice), formatAmount(i.lineTotal)])}
            />

            {ret.replacementItems.length > 0 && (
                <ItemsTable
                    title="Replacement products"
                    headings={["Product", "SKU", "Quantity", "Price", "Total"]}
                    rows={ret.replacementItems.map((i) => [i.productName, i.sku, i.quantity, formatAmount(i.unitPrice), formatAmount(i.lineTotal)])}
                />
            )}
        </div>
    );
}