// src/pages/invoices/AccountsPayablePage.jsx
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { InvoiceService } from "../../services/invoiceService";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, formatDate, getErrorMessage } from "../purchases/purchaseShared";
import { AP_STATUS_LABELS, apVariant } from "./invoiceShared";

const PAGE_SIZE = 10;

export default function AccountsPayablePage() {
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");

  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSummary = useCallback(async () => {
    try {
      const response = await InvoiceService.getSupplierDue();
      setSummary(response.data);
      setSummaryError("");
    } catch (requestError) {
      setSummaryError(getErrorMessage(requestError, "Unable to load the supplier balances."));
    }
  }, []);

  const loadRows = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await InvoiceService.getAccountsPayable({ page, limit: PAGE_SIZE, status: status || undefined });
      setRows(Array.isArray(response?.data) ? response.data : []);
      setMeta(response?.meta || { page, totalPages: 0 });
    } catch (requestError) {
      setRows([]);
      setError(getErrorMessage(requestError, "Unable to load payables."));
    } finally {
      setIsLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSummary();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadSummary]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRows();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadRows]);

  const breakdown = summary?.supplierBreakdownSheet || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Accounts Payable</h1>
        <p className="mt-1 text-sm text-slate-500">What you owe suppliers for approved invoices.</p>
      </div>

      {summaryError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{summaryError}</p>}

      <Card>
        <p className="text-sm text-slate-500">Total outstanding</p>
        <p className="mt-1 text-3xl font-bold text-slate-900">{formatAmount(summary?.globalSystemicOutstandingDue ?? 0)}</p>
      </Card>

      <Card className="p-0!">
        <div className="border-b border-slate-200 px-6 py-4"><h2 className="text-lg font-semibold text-slate-900">By supplier</h2></div>
        {breakdown.length === 0 ? (
          <p className="px-6 py-6 text-sm text-slate-500">No outstanding balances.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3">Supplier</th>
                  <th className="px-6 py-3">Invoices</th>
                  <th className="px-6 py-3 text-right">Billed</th>
                  <th className="px-6 py-3 text-right">Paid</th>
                  <th className="px-6 py-3 text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {breakdown.map((row) => (
                  <tr key={row._id}>
                    <td className="px-6 py-3 font-medium text-slate-800">{row.supplierName || "—"}</td>
                    <td className="px-6 py-3">{row.invoiceCount}</td>
                    <td className="px-6 py-3 text-right">{formatAmount(row.purchaseValue)}</td>
                    <td className="px-6 py-3 text-right">{formatAmount(row.paidAmount)}</td>
                    <td className="px-6 py-3 text-right font-semibold text-slate-900">{formatAmount(row.outstandingAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Payables</h2>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          >
            <option value="">All statuses</option>
            {Object.entries(AP_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>

        {isLoading ? (
          <LoadingSpinner label="Loading payables..." />
        ) : error ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-red-700">{error}</p>
            <Button type="button" onClick={() => void loadRows()}>Try again</Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No payables found. Post an approved invoice to create one.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Payable</th>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3 text-right">Payable</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{row.apNumber}</td>
                    <td className="px-4 py-3">
                      {row.invoice?._id ? (
                        <Link to={`/invoices/${row.invoice._id}`} className="text-emerald-700 hover:underline">{row.invoice.invoiceNumber}</Link>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.supplier?.supplierName || row.supplier?.companyName || "—"}</td>
                    <td className={`px-4 py-3 ${row.isOverdue ? "font-semibold text-red-700" : "text-slate-600"}`}>
                      {formatDate(row.dueDate)}{row.isOverdue ? " (overdue)" : ""}
                    </td>
                    <td className="px-4 py-3 text-right">{formatAmount(row.payableAmount)}</td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">{formatAmount(row.outstandingAmount)}</td>
                    <td className="px-4 py-3"><Badge variant={apVariant(row.status)}>{AP_STATUS_LABELS[row.status] || row.status}</Badge></td>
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