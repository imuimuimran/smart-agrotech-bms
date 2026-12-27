// src/modules/reports/dashboard.queries.js
// GET /api/v1/reports/dashboard — one call that feeds the whole dashboard page.
import { Sale } from "../sales/sale.model.js";
import { SALE_STATUS } from "../sales/sale.constants.js";
import Customer from "../customers/customer.model.js";
import Product from "../products/product.model.js";
import ProductCategory from "../product-categories/productCategory.model.js";
import { ProductWarehouseStock } from "../inventory/productWarehouseStock.model.js";
import { AccountsPayable } from "../purchases/accountsPayable.model.js";
import { PurchaseInvoice } from "../purchases/purchaseInvoice.model.js";
import { Expense } from "../expenses/expense.model.js";
import { ReportService } from "./report.service.js";

const REVENUE_SALE_STATUSES = [
    SALE_STATUS.CONFIRMED,
    SALE_STATUS.PARTIAL_PAID,
    SALE_STATUS.PAID,
    SALE_STATUS.COMPLETED,
    SALE_STATUS.RETURNED,
];

// Day and month buckets are cut in this time zone. Set REPORT_TIMEZONE in .env to change it.
const TIME_ZONE = process.env.REPORT_TIMEZONE || "Asia/Dhaka";

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

const startOfDay = (date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
};

const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

// Totals for a date range: { amount, count }
const salesTotals = async (from) => {
    const [row] = await Sale.aggregate([
        { $match: { isDeleted: false, status: { $in: REVENUE_SALE_STATUSES }, saleDate: { $gte: from } } },
        { $group: { _id: null, amount: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
    ]);
    return { amount: round2(row?.amount), count: row?.count || 0 };
};

const sumField = async (model, match, field) => {
    const [row] = await model.aggregate([
        { $match: match },
        { $group: { _id: null, total: { $sum: { $toDouble: `$${field}` } } } },
    ]);
    return round2(row?.total);
};

const groupedSeries = async (model, match, dateField, amountExpr, format) => {
    const rows = await model.aggregate([
        { $match: match },
        {
            $group: {
                _id: { $dateToString: { format, date: `$${dateField}`, timezone: TIME_ZONE } },
                total: { $sum: amountExpr },
            },
        },
    ]);
    return Object.fromEntries(rows.map((r) => [r._id, round2(r.total)]));
};

export const handleGetDashboard = async (req, res, next) => {
    try {
        const isAdmin = req.user?.role === "admin";
        const now = new Date();
        const todayStart = startOfDay(now);
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const sixMonthsStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
        const fourteenDaysStart = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13));

        const saleMatch = (from) => ({
            isDeleted: false,
            status: { $in: REVENUE_SALE_STATUSES },
            saleDate: { $gte: from },
        });

        const [
            totalProducts,
            totalCategories,
            stockValueRow,
            lowStock,
            outOfStock,
            todaySales,
            monthSales,
            customerDue,
            dailySalesMap,
            monthlySalesMap,
            recentSales,
        ] = await Promise.all([
            Product.countDocuments({ isDeleted: false }),
            ProductCategory.countDocuments({ isDeleted: false }),
            ProductWarehouseStock.aggregate([
                {
                    $group: {
                        _id: null,
                        value: {
                            $sum: { $multiply: [{ $toDouble: "$physicalOnHand" }, { $toDouble: "$averageUnitCost" }] },
                        },
                    },
                },
            ]),
            ReportService.getLowStockReport(),
            ReportService.getOutOfStockReport(),
            salesTotals(todayStart),
            salesTotals(monthStart),
            sumField(Customer, { isDeleted: false, currentBalance: { $gt: 0 } }, "currentBalance"),
            groupedSeries(Sale, saleMatch(fourteenDaysStart), "saleDate", "$totalAmount", "%Y-%m-%d"),
            groupedSeries(Sale, saleMatch(sixMonthsStart), "saleDate", "$totalAmount", "%Y-%m"),
            Sale.find({ isDeleted: false })
                .sort({ createdAt: -1 })
                .limit(5)
                .populate("customerId", "name")
                .select("publicId invoiceNumber totalAmount dueAmount saleDate status customerId")
                .lean(),
        ]);

        // Money that only admins may see
        let supplierDue = null;
        let monthPurchases = null;
        let monthExpenses = null;
        let monthNetProfit = null;
        let monthlyPurchasesMap = {};
        let monthlyExpensesMap = {};

        if (isAdmin) {
            const billed = { approvalStatus: "APPROVED" };
            const [due, purchases, expenses, profitLoss, purchaseSeries, expenseSeries] = await Promise.all([
                sumField(AccountsPayable, { status: { $nin: ["PAID", "CANCELLED"] } }, "outstandingAmount"),
                sumField(PurchaseInvoice, { ...billed, invoiceDate: { $gte: monthStart } }, "grandTotal"),
                sumField(Expense, { isDeleted: false, expenseDate: { $gte: monthStart } }, "amount"),
                ReportService.getProfitLossReport({ period: "monthly" }),
                groupedSeries(
                    PurchaseInvoice,
                    { ...billed, invoiceDate: { $gte: sixMonthsStart } },
                    "invoiceDate",
                    { $toDouble: "$grandTotal" },
                    "%Y-%m"
                ),
                groupedSeries(
                    Expense,
                    { isDeleted: false, expenseDate: { $gte: sixMonthsStart } },
                    "expenseDate",
                    { $toDouble: "$amount" },
                    "%Y-%m"
                ),
            ]);
            supplierDue = due;
            monthPurchases = purchases;
            monthExpenses = expenses;
            monthNetProfit = round2(profitLoss.summary.netProfit);
            monthlyPurchasesMap = purchaseSeries;
            monthlyExpensesMap = expenseSeries;
        }

        // Fill days and months that had no activity with zero so charts have no gaps
        const dailySales = [];
        for (let i = 13; i >= 0; i -= 1) {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
            const key = dayKey(d);
            dailySales.push({ date: key, amount: dailySalesMap[key] || 0 });
        }

        const monthlyTrend = [];
        for (let i = 5; i >= 0; i -= 1) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = monthKey(d);
            monthlyTrend.push({
                month: key,
                sales: monthlySalesMap[key] || 0,
                purchases: isAdmin ? monthlyPurchasesMap[key] || 0 : null,
                expenses: isAdmin ? monthlyExpensesMap[key] || 0 : null,
            });
        }

        return res.status(200).json({
            success: true,
            message: "Dashboard fetched successfully.",
            data: {
                generatedAt: now,
                isAdminView: isAdmin,
                cards: {
                    totalProducts,
                    totalCategories,
                    inventoryValue: round2(stockValueRow[0]?.value),
                    lowStockCount: lowStock.length,
                    outOfStockCount: outOfStock.length,
                    todaySales,
                    monthSales,
                    customerDue,
                    supplierDue,
                    monthPurchases,
                    monthExpenses,
                    monthNetProfit,
                },
                charts: { dailySales, monthlyTrend },
                recentSales: recentSales.map((sale) => ({
                    _id: String(sale._id),
                    publicId: sale.publicId,
                    invoiceNumber: sale.invoiceNumber,
                    customerName: sale.customerId?.name || "—",
                    totalAmount: sale.totalAmount,
                    dueAmount: sale.dueAmount,
                    saleDate: sale.saleDate,
                    status: sale.status,
                })),
            },
        });
    } catch (error) {
        return next(error);
    }
};