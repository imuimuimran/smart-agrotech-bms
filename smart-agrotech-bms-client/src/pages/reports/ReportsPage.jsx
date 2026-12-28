// src/pages/reports/ReportsPage.jsx
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ReportService } from "../../services/reportService";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatAmount, formatDate, formatLabel, getErrorMessage } from "../purchases/purchaseShared";

const TABS = [
    { id: "profit-loss", label: "Profit & Loss" },
    { id: "sales", label: "Sales" },
    { id: "purchases", label: "Purchases" },
    { id: "expenses", label: "Expenses" },
    { id: "stock", label: "Stock" },
    { id: "customer-due", label: "Customer dues" },
    { id: "supplier-due", label: "Supplier dues" },
];

const PERIODS = [
    { value: "daily", label: "Today" },
    { value: "monthly", label: "This month" },
    { value: "yearly", label: "This year" },
    { value: "custom", label: "Custom dates" },
];

const inputClass = "rounded-lg border border-slate-300 px-3 py-2.5 text-sm";

function Stat({ label, value, tone }) {
    const color = tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-red-700" : "text-slate-900";
    return (
        <Card>
            <p className="text-sm text-slate-500">{label}</p>
            <p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p>
        </Card>
    );
}

function Table({ headings, rows, empty = "Nothing to show." }) {
    if (rows.length === 0) return <p className="px-6 py-6 text-sm text-slate-500">{empty}</p>;
    return (
        <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                        {headings.map((heading, index) => (
                            <th key={heading} className={`px-6 py-3 ${index > 0 && heading.startsWith("#") ? "text-right" : ""}`}>
                                {heading.replace(/^#/, "")}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {rows.map((cells, rowIndex) => (
                        <tr key={rowIndex}>
                            {cells.map((cell, cellIndex) => (
                                <td key={cellIndex} className={`px-6 py-3 ${headings[cellIndex]?.startsWith("#") ? "text-right" : ""} ${cellIndex === 0 ? "font-medium text-slate-800" : "text-slate-700"}`}>
                                    {cell}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function PeriodBar({ period, setPeriod, startDate, setStartDate, endDate, setEndDate, allowCustom }) {
    return (
        <Card>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Report period" className={inputClass}>
                    {PERIODS.filter((p) => allowCustom || p.value !== "custom").map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                </select>
                {period === "custom" && (
                    <>
                        <label className="flex items-center gap-2 text-sm text-slate-600">
                            From <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
                        </label>
                        <label className="flex items-center gap-2 text-sm text-slate-600">
                            To <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
                        </label>
                    </>
                )}
            </div>
        </Card>
    );
}

// Loads one report whenever its parameters change.
function useReport(name, params, enabled = true) {
    const [state, setState] = useState({ loading: true, error: "", data: null });
    const key = JSON.stringify(params);

    useEffect(() => {
        if (!enabled) return undefined;
        let active = true;
        const timer = setTimeout(async () => {
            setState((previous) => ({ ...previous, loading: true, error: "" }));
            try {
                const response = await ReportService.getReport(name, JSON.parse(key));
                if (active) setState({ loading: false, error: "", data: response.data });
            } catch (error) {
                if (active) setState({ loading: false, error: getErrorMessage(error, "Unable to load this report."), data: null });
            }
        }, 0);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [name, key, enabled]);

    return state;
}

function ReportShell({ state, children }) {
    if (state.loading) return <LoadingSpinner label="Loading report..." />;
    if (state.error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>;
    if (!state.data) return null;
    return children(state.data);
}

function PeriodReport({ name, allowCustom = true, render }) {
    const [period, setPeriod] = useState("monthly");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const customReady = period !== "custom" || (startDate && endDate);
    const params = period === "custom" ? { period, startDate, endDate } : { period };
    const state = useReport(name, params, Boolean(customReady));

    return (
        <div className="space-y-6">
            <PeriodBar {...{ period, setPeriod, startDate, setStartDate, endDate, setEndDate, allowCustom }} />
            {!customReady ? (
                <p className="text-sm text-slate-500">Choose both dates to see the report.</p>
            ) : (
                <ReportShell state={state}>
                    {(data) => (
                        <>
                            <p className="text-sm text-slate-500">
                                {formatDate(data.startDate)} to {formatDate(data.endDate)}
                            </p>
                            {render(data)}
                        </>
                    )}
                </ReportShell>
            )}
        </div>
    );
}

function ProfitLoss() {
    return (
        <PeriodReport
            name="PROFIT_LOSS"
            render={({ summary: s }) => (
                <div className="space-y-6">
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Stat label="Net revenue" value={formatAmount(s.netRevenue)} />
                        <Stat label="Gross profit" value={formatAmount(s.grossProfit)} tone={s.grossProfit >= 0 ? "good" : "bad"} />
                        <Stat label="Net profit" value={formatAmount(s.netProfit)} tone={s.netProfit >= 0 ? "good" : "bad"} />
                    </div>
                    <Card className="p-0!">
                        <Table
                            headings={["Line", "#Amount"]}
                            rows={[
                                [`Sales revenue (${s.totalSales} sale${s.totalSales === 1 ? "" : "s"})`, formatAmount(s.grossRevenue)],
                                [`Less: returns (${s.totalReturns})`, formatAmount(s.returnRevenue)],
                                ["Net revenue", formatAmount(s.netRevenue)],
                                ["Cost of goods sold", formatAmount(s.grossCOGS)],
                                ["Less: cost of returned goods", formatAmount(s.returnedCOGS)],
                                ["Net cost of goods", formatAmount(s.netCOGS)],
                                ["Gross profit", formatAmount(s.grossProfit)],
                                [`Operating expenses (${s.totalExpenses})`, formatAmount(s.operatingExpenses)],
                                ["Net profit", formatAmount(s.netProfit)],
                            ]}
                        />
                    </Card>
                    <p className="text-xs text-slate-500">
                        Cost of goods uses the cost recorded on each sale line. Supplier invoices count as purchases, not as costs, until the goods are sold.
                    </p>
                </div>
            )}
        />
    );
}

function SalesReport() {
    return (
        <PeriodReport
            name="SALES"
            render={({ summary: s }) => (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Stat label="Sales" value={s.totalSales} />
                    <Stat label="Total amount" value={formatAmount(s.totalAmount)} />
                    <Stat label="Paid" value={formatAmount(s.totalPaid)} tone="good" />
                    <Stat label="Due" value={formatAmount(s.totalDue)} tone={s.totalDue > 0 ? "bad" : undefined} />
                </div>
            )}
        />
    );
}

function PurchasesReport() {
    return (
        <PeriodReport
            name="PURCHASES"
            allowCustom={false}
            render={({ summary: s }) => (
                <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <Stat label="Approved invoices" value={s.totalPurchases} />
                        <Stat label="Subtotal" value={formatAmount(s.totalSubtotal)} />
                        <Stat label="Discount" value={formatAmount(s.totalDiscount)} />
                        <Stat label="Tax" value={formatAmount(s.totalTax)} />
                        <Stat label="Shipping" value={formatAmount(s.totalShippingCost)} />
                        <Stat label="Other charges" value={formatAmount(s.totalOtherCharges)} />
                        <Stat label="Total purchases" value={formatAmount(s.totalAmount)} />
                    </div>
                    <p className="text-xs text-slate-500">Purchases are counted by the date of each approved supplier invoice.</p>
                </div>
            )}
        />
    );
}

function ExpensesReport() {
    return (
        <PeriodReport
            name="EXPENSES"
            render={({ summary: s, categoryBreakdown }) => (
                <div className="space-y-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Stat label="Expenses" value={s.totalExpenses} />
                        <Stat label="Total amount" value={formatAmount(s.totalAmount)} />
                    </div>
                    <Card className="p-0!">
                        <div className="border-b border-slate-200 px-6 py-4"><h3 className="text-base font-semibold text-slate-900">By category</h3></div>
                        <Table
                            headings={["Category", "#Entries", "#Amount"]}
                            rows={categoryBreakdown.map((c) => [formatLabel(c.category), c.expenseCount, formatAmount(c.totalAmount)])}
                            empty="No expenses in this period."
                        />
                    </Card>
                </div>
            )}
        />
    );
}

const STOCK_VIEWS = [
    { id: "STOCK_CURRENT", label: "Current stock" },
    { id: "STOCK_LOW", label: "Low stock" },
    { id: "STOCK_OUT", label: "Out of stock" },
];

function StockReport() {
    const [view, setView] = useState("STOCK_CURRENT");
    const state = useReport(view, {});

    return (
        <div className="space-y-6">
            <Card>
                <select value={view} onChange={(e) => setView(e.target.value)} aria-label="Stock report" className={inputClass}>
                    {STOCK_VIEWS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                </select>
            </Card>
            <ReportShell state={state}>
                {(rows) => {
                    const list = Array.isArray(rows) ? rows : [];
                    if (view === "STOCK_CURRENT") {
                        const total = list.reduce((sum, r) => sum + r.stockValue, 0);
                        return (
                            <div className="space-y-4">
                                <Stat label="Total stock value" value={formatAmount(total)} />
                                <Card className="p-0!">
                                    <Table
                                        headings={["Product", "SKU", "Warehouse", "#On hand", "#Reserved", "#Available", "#Avg cost", "#Value"]}
                                        rows={list.map((r) => [r.product.productName, r.product.sku, r.warehouse.warehouseName, r.physicalOnHand, r.reservedStock, r.availableStock, formatAmount(r.averageUnitCost), formatAmount(r.stockValue)])}
                                        empty="No stock recorded yet."
                                    />
                                </Card>
                            </div>
                        );
                    }
                    if (view === "STOCK_LOW") {
                        return (
                            <Card className="p-0!">
                                <Table
                                    headings={["Product", "SKU", "Warehouse", "#Available", "#Reorder level"]}
                                    rows={list.map((r) => [r.product.productName, r.product.sku, r.warehouse.warehouseName, r.availableStock, r.reorderLevel])}
                                    empty="No products are low on stock."
                                />
                            </Card>
                        );
                    }
                    return (
                        <Card className="p-0!">
                            <Table
                                headings={["Product", "SKU", "Warehouse", "#On hand", "#Reserved"]}
                                rows={list.map((r) => [r.product.productName, r.product.sku, r.warehouse.warehouseName, r.physicalOnHand, r.reservedStock])}
                                empty="Nothing is out of stock."
                            />
                        </Card>
                    );
                }}
            </ReportShell>
        </div>
    );
}

function CustomerDues() {
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const state = useReport("CUSTOMER_DUE", search ? { search } : {});

    return (
        <div className="space-y-6">
            <Card>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        setSearch(searchInput.trim());
                    }}
                    className="flex flex-col gap-3 sm:flex-row"
                >
                    <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search customer name, company, phone or email" className={`${inputClass} flex-1`} />
                    <Button type="submit">Search</Button>
                </form>
            </Card>
            <ReportShell state={state}>
                {({ summary, customers }) => (
                    <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Stat label="Customers with dues" value={summary.totalCustomersWithDue} />
                            <Stat label="Total outstanding" value={formatAmount(summary.totalOutstandingDue)} tone={summary.totalOutstandingDue > 0 ? "bad" : undefined} />
                        </div>
                        <Card className="p-0!">
                            <Table
                                headings={["Customer", "Phone", "#Due", "#Credit limit"]}
                                rows={customers.map((c) => [c.companyName ? `${c.name} (${c.companyName})` : c.name, c.phone || "—", formatAmount(c.currentBalance), formatAmount(c.creditLimit)])}
                                empty="No customers owe you money."
                            />
                        </Card>
                    </div>
                )}
            </ReportShell>
        </div>
    );
}

function SupplierDues() {
    const [overdueOnly, setOverdueOnly] = useState(false);
    const state = useReport("SUPPLIER_DUE", overdueOnly ? { overdueOnly: "true" } : {});

    return (
        <div className="space-y-6">
            <Card>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
                    Show overdue payables only
                </label>
            </Card>
            <ReportShell state={state}>
                {({ summary, suppliers }) => (
                    <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <Stat label="Suppliers with dues" value={summary.totalSuppliersWithDue} />
                            <Stat label="Total outstanding" value={formatAmount(summary.totalOutstandingDue)} tone={summary.totalOutstandingDue > 0 ? "bad" : undefined} />
                            <Stat label="Overdue" value={formatAmount(summary.totalOverdueAmount)} tone={summary.totalOverdueAmount > 0 ? "bad" : undefined} />
                        </div>
                        <Card className="p-0!">
                            <Table
                                headings={["Supplier", "#Invoices", "#Payable", "#Paid", "#Outstanding", "#Overdue"]}
                                rows={suppliers.map((s) => [s.supplierName || s.companyName || "—", s.invoiceCount, formatAmount(s.totalPayableAmount), formatAmount(s.totalPaidAmount), formatAmount(s.outstandingAmount), formatAmount(s.overdueAmount)])}
                                empty="You do not owe any supplier."
                            />
                        </Card>
                    </div>
                )}
            </ReportShell>
        </div>
    );
}

const PANELS = {
    "profit-loss": ProfitLoss,
    sales: SalesReport,
    purchases: PurchasesReport,
    expenses: ExpensesReport,
    stock: StockReport,
    "customer-due": CustomerDues,
    "supplier-due": SupplierDues,
};

export default function ReportsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const requested = searchParams.get("tab");
    const tab = PANELS[requested] ? requested : "profit-loss";
    const Panel = PANELS[tab];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
                <p className="mt-1 text-sm text-slate-500">Business summaries for any period.</p>
            </div>

            <div role="tablist" aria-label="Reports" className="flex flex-wrap gap-2">
                {TABS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={tab === item.id}
                        onClick={() => setSearchParams({ tab: item.id })}
                        className={`rounded-lg px-4 py-2 text-sm font-medium ${tab === item.id ? "bg-emerald-700 text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                            }`}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            <Panel key={tab} />
        </div>
    );
}