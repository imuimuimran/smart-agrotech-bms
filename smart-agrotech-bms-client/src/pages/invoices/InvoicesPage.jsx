// src/pages/invoices/InvoicesPage.jsx
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Plus, RefreshCw, Search } from "lucide-react";
import { InvoiceService } from "../../services/invoiceService";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, formatDate, getErrorMessage } from "../purchases/purchaseShared";
import { INVOICE_STATUS_LABELS, invoiceVariant } from "./invoiceShared";

const PAGE_SIZE = 10;

export default function InvoicesPage() {
  const location = useLocation();
  const notice = location.state?.notice || "";

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [invoices, setInvoices] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 0, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await InvoiceService.getInvoices({
        page,
        limit: PAGE_SIZE,
        status: status || undefined,
        search: search || undefined,
      });
      setInvoices(Array.isArray(response?.data) ? response.data : []);
      setMeta(response?.meta || { page, totalPages: 0, total: 0 });
    } catch (requestError) {
      setInvoices([]);
      setError(getErrorMessage(requestError, "Unable to load invoices."));
    } finally {
      setIsLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  function handleSearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function handleReset() {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Supplier Invoices</h1>
          <p className="mt-1 text-sm text-slate-500">Check supplier bills against what was ordered and received, then approve and pay them.</p>
        </div>
        <Link
          to="/invoices/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <Plus size={17} /> New Invoice
        </Link>
      </div>

      {notice && <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by invoice number or supplier invoice number"
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm"
            />
          </div>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          >
            <option value="">All statuses</option>
            {Object.entries(INVOICE_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <Button type="submit"><Search className="mr-2 h-4 w-4" /> Search</Button>
          <Button type="button" variant="secondary" onClick={handleReset}>
            <RefreshCw size={15} className="mr-2" /> Reset
          </Button>
        </form>
      </Card>

      <Card>
        {isLoading ? (
          <LoadingSpinner label="Loading invoices..." />
        ) : error ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-red-700">{error}</p>
            <Button type="button" onClick={() => void load()}>Try again</Button>
          </div>
        ) : invoices.length === 0 ? (
          <div className="py-8 text-center">
            <h2 className="font-semibold text-slate-800">No invoices found</h2>
            <p className="mt-1 text-sm text-slate-500">Enter a supplier invoice after goods have been received and inspected.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Supplier invoice</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Purchase order</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((invoice) => (
                  <tr key={invoice._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">
                      <Link to={`/invoices/${invoice._id}`} className="text-emerald-700 hover:underline">{invoice.invoiceNumber}</Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{invoice.supplierInvoiceNumber}</td>
                    <td className="px-4 py-3 text-slate-700">{invoice.supplier?.supplierName || invoice.supplier?.companyName || "—"}</td>
                    <td className="px-4 py-3 text-slate-700">{invoice.purchaseOrder?.poNumber || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(invoice.dueDate)}</td>
                    <td className="px-4 py-3 text-right font-medium text-slate-800">{invoice.currency} {formatAmount(invoice.grandTotal)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={invoiceVariant(invoice.status)}>{INVOICE_STATUS_LABELS[invoice.status] || invoice.status}</Badge>
                    </td>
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
              <Button type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
              <Button type="button" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}