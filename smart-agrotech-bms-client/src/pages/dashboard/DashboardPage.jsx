// src/pages/dashboard/DashboardPage.jsx
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { ReportService } from "../../services/reportService";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, formatDate, getErrorMessage } from "../purchases/purchaseShared";

function StatCard({ label, value, hint, tone = "default", to }) {
  const toneClass = { default: "text-slate-900", good: "text-emerald-700", bad: "text-red-700", warn: "text-amber-700" }[tone];
  const body = (
    <Card className="h-full">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${toneClass}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
}

// Simple bar chart made with plain HTML (no chart library needed).
function BarChart({ title, labels, series, height = 160 }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {series.length > 1 && (
          <div className="flex flex-wrap gap-3 text-xs text-slate-600">
            {series.map((s) => (
              <span key={s.name} className="flex items-center gap-1">
                <span className={`inline-block h-2.5 w-2.5 rounded-sm ${s.color}`} /> {s.name}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-end gap-1.5 sm:gap-2" style={{ height }} role="img" aria-label={title}>
        {labels.map((label, index) => (
          <div key={label} className="flex h-full flex-1 items-end justify-center gap-0.5">
            {series.map((s) => (
              <div
                key={s.name}
                title={`${label} · ${s.name}: ${formatAmount(s.values[index])}`}
                className={`w-full max-w-5 rounded-t ${s.color}`}
                style={{ height: `${Math.max(2, (s.values[index] / max) * 100)}%` }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2">
        {labels.map((label) => (
          <span key={label} className="flex-1 text-center text-[10px] text-slate-500">{label}</span>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">Highest bar: {formatAmount(max)}</p>
    </Card>
  );
}

const shortDay = (key) => key.slice(8);
const shortMonth = (key) => {
  const [year, month] = key.split("-");
  return new Date(Number(year), Number(month) - 1, 1).toLocaleString(undefined, { month: "short" });
};

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await ReportService.getDashboard();
      setData(response.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Unable to load the dashboard."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const cards = data?.cards;
  const isAdmin = Boolean(data?.isAdminView);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-emerald-700">Smart AgroTech BMS</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Dashboard</h2>
          <p className="mt-2 text-slate-600">How the business is doing right now.</p>
        </div>
        <Button type="button" variant="secondary" onClick={() => void load()} disabled={isLoading}>
          <RefreshCw size={15} className="mr-2" /> Refresh
        </Button>
      </section>

      {isLoading && !data ? (
        <LoadingSpinner label="Loading dashboard..." />
      ) : error && !data ? (
        <div className="space-y-3">
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
          <Button type="button" onClick={() => void load()}>Try again</Button>
        </div>
      ) : (
        <>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Today's sales" value={formatAmount(cards.todaySales.amount)} hint={`${cards.todaySales.count} sale(s)`} tone="good" to="/sales" />
            <StatCard label="This month's sales" value={formatAmount(cards.monthSales.amount)} hint={`${cards.monthSales.count} sale(s)`} to="/sales" />
            <StatCard label="Customer due" value={formatAmount(cards.customerDue)} hint="Owed to you" tone={cards.customerDue > 0 ? "warn" : "default"} to="/customers" />
            <StatCard label="Inventory value" value={formatAmount(cards.inventoryValue)} hint="At average cost" to="/warehouses" />

            {isAdmin && (
              <>
                <StatCard label="This month's purchases" value={formatAmount(cards.monthPurchases)} hint="Approved supplier invoices" to="/invoices" />
                <StatCard label="This month's expenses" value={formatAmount(cards.monthExpenses)} to="/expenses" />
                <StatCard label="Supplier due" value={formatAmount(cards.supplierDue)} hint="You owe suppliers" tone={cards.supplierDue > 0 ? "warn" : "default"} to="/accounts-payable" />
                <StatCard label="This month's net profit" value={formatAmount(cards.monthNetProfit)} hint="After cost of goods and expenses" tone={cards.monthNetProfit >= 0 ? "good" : "bad"} to="/reports" />
              </>
            )}

            <StatCard label="Products" value={cards.totalProducts} hint={`${cards.totalCategories} categories`} to="/products" />
            <StatCard label="Low stock" value={cards.lowStockCount} hint="At or below reorder level" tone={cards.lowStockCount > 0 ? "warn" : "default"} to="/reports?tab=stock" />
            <StatCard label="Out of stock" value={cards.outOfStockCount} tone={cards.outOfStockCount > 0 ? "bad" : "default"} to="/reports?tab=stock" />
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <BarChart
              title="Sales, last 14 days"
              labels={data.charts.dailySales.map((d) => shortDay(d.date))}
              series={[{ name: "Sales", color: "bg-emerald-600", values: data.charts.dailySales.map((d) => d.amount) }]}
            />
            <BarChart
              title={isAdmin ? "Last 6 months" : "Sales, last 6 months"}
              labels={data.charts.monthlyTrend.map((m) => shortMonth(m.month))}
              series={[
                { name: "Sales", color: "bg-emerald-600", values: data.charts.monthlyTrend.map((m) => m.sales) },
                ...(isAdmin
                  ? [
                    { name: "Purchases", color: "bg-sky-500", values: data.charts.monthlyTrend.map((m) => m.purchases) },
                    { name: "Expenses", color: "bg-amber-500", values: data.charts.monthlyTrend.map((m) => m.expenses) },
                  ]
                  : []),
              ]}
            />
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="p-0! lg:col-span-2">
              <div className="border-b border-slate-200 px-6 py-4">
                <h3 className="text-base font-semibold text-slate-900">Recent sales</h3>
              </div>
              {data.recentSales.length === 0 ? (
                <p className="px-6 py-6 text-sm text-slate-500">No sales yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-6 py-3">Invoice</th>
                        <th className="px-6 py-3">Customer</th>
                        <th className="px-6 py-3">Date</th>
                        <th className="px-6 py-3 text-right">Total</th>
                        <th className="px-6 py-3">Payment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentSales.map((sale) => (
                        <tr key={sale._id}>
                          <td className="px-6 py-3 font-medium">
                            <Link to={`/sales/${sale.publicId}`} className="text-emerald-700 hover:underline">{sale.invoiceNumber}</Link>
                          </td>
                          <td className="px-6 py-3 text-slate-700">{sale.customerName}</td>
                          <td className="px-6 py-3 text-slate-600">{formatDate(sale.saleDate)}</td>
                          <td className="px-6 py-3 text-right font-medium">{formatAmount(sale.totalAmount)}</td>
                          <td className="px-6 py-3">
                            <Badge variant={sale.dueAmount > 0 ? "warning" : "success"}>{sale.dueAmount > 0 ? "Due" : "Paid"}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card>
              <h3 className="mb-3 text-base font-semibold text-slate-900">Quick actions</h3>
              <div className="flex flex-col gap-2">
                {[
                  ["/sales/new", "Create sale"],
                  ["/purchases/new", "Create purchase order"],
                  ["/receipts/new", "Receive goods"],
                  ["/products/new", "Add product"],
                  ...(isAdmin ? [["/expenses/new", "Add expense"], ["/invoices/new", "Enter supplier invoice"]] : []),
                ].map(([to, label]) => (
                  <Link key={to} to={to} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50">
                    {label}
                  </Link>
                ))}
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

export default DashboardPage;