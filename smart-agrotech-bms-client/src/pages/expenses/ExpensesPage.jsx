// src/pages/expenses/ExpensesPage.jsx
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { ExpenseService } from "../../services/expenseService";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, formatDate, formatLabel, getErrorMessage } from "../purchases/purchaseShared";
import { EXPENSE_CATEGORIES, EXPENSE_PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "./expenseShared";

const PAGE_SIZE = 10;
const selectClass = "rounded-lg border border-slate-300 px-3 py-2.5 text-sm";

export default function ExpensesPage() {
  const location = useLocation();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [expenses, setExpenses] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 0, total: 0, totalAmount: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");

  const [toDelete, setToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await ExpenseService.getExpenses({
        page,
        limit: PAGE_SIZE,
        sortBy: "expenseDate",
        sortOrder: "desc",
        search: search || undefined,
        category: category || undefined,
        paymentMethod: paymentMethod || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
      setExpenses(Array.isArray(response?.data) ? response.data : []);
      setMeta(response?.meta || { page, totalPages: 0, total: 0, totalAmount: 0 });
    } catch (requestError) {
      setExpenses([]);
      setError(getErrorMessage(requestError, "Unable to load expenses."));
    } finally {
      setIsLoading(false);
    }
  }, [page, search, category, paymentMethod, dateFrom, dateTo]);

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
    setCategory("");
    setPaymentMethod("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await ExpenseService.deleteExpense(toDelete.publicId);
      setToDelete(null);
      setNotice("Expense deleted.");
      await load();
    } catch (requestError) {
      setDeleteError(getErrorMessage(requestError, "Unable to delete this expense."));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Expenses</h1>
          <p className="mt-1 text-sm text-slate-500">Record and review business running costs.</p>
        </div>
        <Link
          to="/expenses/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <Plus size={17} /> Add Expense
        </Link>
      </div>

      {notice && <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <form onSubmit={handleSearch} className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by expense number, reference or description"
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm"
              />
            </div>
            <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Filter by category" className={selectClass}>
              <option value="">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{formatLabel(c)}</option>)}
            </select>
            <select value={paymentMethod} onChange={(e) => { setPaymentMethod(e.target.value); setPage(1); }} aria-label="Filter by payment method" className={selectClass}>
              <option value="">All methods</option>
              {EXPENSE_PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              From <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} className={selectClass} />
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              To <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} className={selectClass} />
            </label>
            <div className="flex gap-3 sm:ml-auto">
              <Button type="submit"><Search className="mr-2 h-4 w-4" /> Search</Button>
              <Button type="button" variant="secondary" onClick={handleReset}><RefreshCw size={15} className="mr-2" /> Reset</Button>
            </div>
          </div>
        </form>
      </Card>

      <Card>
        <p className="text-sm text-slate-500">Total of the expenses shown by these filters</p>
        <p className="mt-1 text-3xl font-bold text-slate-900">{formatAmount(meta.totalAmount ?? 0)}</p>
      </Card>

      <Card>
        {isLoading ? (
          <LoadingSpinner label="Loading expenses..." />
        ) : error ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-red-700">{error}</p>
            <Button type="button" onClick={() => void load()}>Try again</Button>
          </div>
        ) : expenses.length === 0 ? (
          <div className="py-8 text-center">
            <h2 className="font-semibold text-slate-800">No expenses found</h2>
            <p className="mt-1 text-sm text-slate-500">Try different filters, or add an expense.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Expense</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((expense) => (
                  <tr key={expense.publicId} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(expense.expenseDate)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{expense.expenseNumber}</p>
                      <p className="text-xs text-slate-500">
                        {[expense.description, expense.reference && `Ref ${expense.reference}`].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3"><Badge variant="neutral">{formatLabel(expense.category)}</Badge></td>
                    <td className="px-4 py-3 text-slate-700">{PAYMENT_METHOD_LABELS[expense.paymentMethod] || expense.paymentMethod}</td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">{formatAmount(expense.amount)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link to={`/expenses/${expense.publicId}/edit`} aria-label={`Edit ${expense.expenseNumber}`} className="mr-3 inline-block text-slate-500 hover:text-emerald-700">
                        <Pencil size={17} />
                      </Link>
                      <button type="button" aria-label={`Delete ${expense.expenseNumber}`} onClick={() => { setToDelete(expense); setDeleteError(""); }} className="text-slate-400 hover:text-red-600">
                        <Trash2 size={17} />
                      </button>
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
              <Button type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((v) => Math.max(1, v - 1))}>Previous</Button>
              <Button type="button" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((v) => v + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Card>

      {toDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="expense-delete-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 id="expense-delete-title" className="text-lg font-bold text-slate-900">Delete expense</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Delete <span className="font-semibold">{toDelete.expenseNumber}</span> ({formatAmount(toDelete.amount)})? It will be removed from the list and totals, and kept in the history.
            </p>
            {deleteError && <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{deleteError}</div>}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button variant="secondary" disabled={isDeleting} onClick={() => setToDelete(null)}>Cancel</Button>
              <Button variant="danger" isLoading={isDeleting} onClick={confirmDelete}>Delete expense</Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}