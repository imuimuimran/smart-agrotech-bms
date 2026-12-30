// src/pages/returns/SaleReturnsPage.jsx
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Plus, RefreshCw, Search } from "lucide-react";
import { SaleReturnService } from "../../services/saleReturnService";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, formatDate, getErrorMessage } from "../purchases/purchaseShared";
import { RETURN_STATUS_LABELS, RETURN_TYPE_LABELS, returnStatusVariant } from "./returnShared";

const PAGE_SIZE = 10;
const selectClass = "rounded-lg border border-slate-300 px-3 py-2.5 text-sm";

export default function SaleReturnsPage() {
    const location = useLocation();
    const notice = location.state?.notice || "";

    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [returnType, setReturnType] = useState("");
    const [page, setPage] = useState(1);
    const [rows, setRows] = useState([]);
    const [meta, setMeta] = useState({ page: 1, totalPages: 0 });
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setIsLoading(true);
        setError("");
        try {
            const response = await SaleReturnService.getReturns({
                page,
                limit: PAGE_SIZE,
                status: status || undefined,
                returnType: returnType || undefined,
                search: search || undefined,
            });
            setRows(Array.isArray(response?.data) ? response.data : []);
            setMeta(response?.meta || { page, totalPages: 0 });
        } catch (requestError) {
            setRows([]);
            setError(getErrorMessage(requestError, "Unable to load sales returns."));
        } finally {
            setIsLoading(false);
        }
    }, [page, search, status, returnType]);

    useEffect(() => {
        const timer = setTimeout(() => {
            void load();
        }, 0);
        return () => clearTimeout(timer);
    }, [load]);

    function handleReset() {
        setSearchInput("");
        setSearch("");
        setStatus("");
        setReturnType("");
        setPage(1);
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Sales Returns</h1>
                    <p className="mt-1 text-sm text-slate-500">Goods customers bring back, and exchanges.</p>
                </div>
                <Link
                    to="/sale-returns/new"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                    <Plus size={17} /> New Return
                </Link>
            </div>

            {notice && <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

            <Card>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        setPage(1);
                        setSearch(searchInput.trim());
                    }}
                    className="flex flex-col gap-3 sm:flex-row"
                >
                    <div className="relative flex-1">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by return number" className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm" />
                    </div>
                    <select value={returnType} onChange={(e) => { setReturnType(e.target.value); setPage(1); }} aria-label="Filter by type" className={selectClass}>
                        <option value="">Returns and exchanges</option>
                        {Object.entries(RETURN_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status" className={selectClass}>
                        <option value="">All statuses</option>
                        {Object.entries(RETURN_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <Button type="submit"><Search className="mr-2 h-4 w-4" /> Search</Button>
                    <Button type="button" variant="secondary" onClick={handleReset}><RefreshCw size={15} className="mr-2" /> Reset</Button>
                </form>
            </Card>

            <Card>
                {isLoading ? (
                    <LoadingSpinner label="Loading returns..." />
                ) : error ? (
                    <div className="space-y-3">
                        <p role="alert" className="text-sm text-red-700">{error}</p>
                        <Button type="button" onClick={() => void load()}>Try again</Button>
                    </div>
                ) : rows.length === 0 ? (
                    <div className="py-8 text-center">
                        <h2 className="font-semibold text-slate-800">No returns found</h2>
                        <p className="mt-1 text-sm text-slate-500">Start a return from a sale.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-200 text-sm">
                            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Return</th>
                                    <th className="px-4 py-3">Type</th>
                                    <th className="px-4 py-3">Sale</th>
                                    <th className="px-4 py-3">Customer</th>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3 text-right">Amount</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {rows.map((row) => (
                                    <tr key={row._id} className="hover:bg-slate-50">
                                        <td className="px-4 py-3 font-medium">
                                            <Link to={`/sale-returns/${row.publicId}`} className="text-emerald-700 hover:underline">{row.returnNumber}</Link>
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">{RETURN_TYPE_LABELS[row.returnType] || row.returnType}</td>
                                        <td className="px-4 py-3 text-slate-700">
                                            {row.sale?.publicId ? <Link to={`/sales/${row.sale.publicId}`} className="hover:underline">{row.sale.invoiceNumber}</Link> : "—"}
                                        </td>
                                        <td className="px-4 py-3 text-slate-700">{row.customer?.name || "—"}</td>
                                        <td className="px-4 py-3 text-slate-600">{formatDate(row.createdAt)}</td>
                                        <td className="px-4 py-3 text-right font-medium text-slate-900">{formatAmount(row.totalAmount)}</td>
                                        <td className="px-4 py-3"><Badge variant={returnStatusVariant(row.status)}>{RETURN_STATUS_LABELS[row.status] || row.status}</Badge></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {!isLoading && !error && meta.totalPages > 1 && (
                    <div className="mt-5 flex items-center justify-between">
                        <p className="text-sm text-slate-500">Page {meta.page || page} of {meta.totalPages}</p>
                        <div className="flex gap-2">
                            <Button type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((v) => Math.max(1, v - 1))}>Previous</Button>
                            <Button type="button" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((v) => v + 1)}>Next</Button>
                        </div>
                    </div>
                )}
            </Card>
        </div>
    );
}