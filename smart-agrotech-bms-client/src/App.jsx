// src/App.jsx
import { Navigate, Route, Routes } from "react-router-dom";
import { LoginPage } from "./pages/auth/LoginPage.jsx";
import { ProtectedRoute } from "./routes/ProtectedRoute.jsx";
import { AppLayout } from "./layouts/AppLayout.jsx"
import { DashboardPage } from "./pages/dashboard/DashboardPage.jsx";

import { ProductsPage } from "./pages/products/ProductsPage";
import { ProductDetailsPage } from "./pages/products/ProductDetailsPage";
import { ProductCreatePage } from "./pages/products/ProductCreatePage";
import { ProductEditPage } from "./pages/products/ProductEditPage";

import CategoriesPage from "./pages/categories/CategoriesPage.jsx";
import CategoryDetailsPage from "./pages/categories/CategoryDetailsPage";
import CategoryCreatePage from "./pages/categories/CategoryCreatePage";
import CategoryEditPage from "./pages/categories/CategoryEditPage";
import CategoryRestoreByIdPage from "./pages/categories/CategoryRestoreByIdPage.jsx";

import BrandsPage from "./pages/brands/BrandsPage";
import BrandDetailsPage from "./pages/brands/BrandDetailsPage.jsx";
import BrandCreatePage from "./pages/brands/BrandCreatePage.jsx";
import BrandEditPage from "./pages/brands/BrandEditPage";
import BrandRestoreByIdPage from "./pages/brands/BrandRestoreByIdPage";

import SuppliersPage from "./pages/suppliers/SuppliersPage.jsx";
import SupplierDetailsPage from "./pages/suppliers/SupplierDetailsPage.jsx";
import SupplierCreatePage from "./pages/suppliers/SupplierCreatePage.jsx";
import SupplierEditPage from "./pages/suppliers/SupplierEditPage.jsx";
import SupplierRestorePage from "./pages/suppliers/SupplierRestorePage.jsx";

import { CustomersPage } from "./pages/customers/CustomersPage.jsx";
import CustomerDetailsPage from "./pages/customers/CustomerDetailsPage.jsx";
import CustomerCreatePage from "./pages/customers/CustomerCreatePage.jsx";
import CustomerEditPage from "./pages/customers/CustomerEditPage.jsx";
import CustomerRestorePage from "./pages/customers/CustomerRestorePage.jsx";

import WarehousesPage from "./pages/warehouses/WarehousesPage.jsx";
import WarehouseCreatePage from "./pages/warehouses/WarehouseCreatePage.jsx";
import WarehouseDetailsPage from "./pages/warehouses/WarehouseDetailsPage.jsx";
import WarehouseEditPage from "./pages/warehouses/WarehouseEditPage.jsx";

import PurchasesPage from "./pages/purchases/PurchasesPage.jsx";
import PurchaseCreatePage from "./pages/purchases/PurchaseCreatePage.jsx";
import PurchaseDetailsPage from "./pages/purchases/PurchaseDetailsPage.jsx";

import GoodsReceiptsPage from "./pages/receipts/GoodsReceiptsPage.jsx";
import GoodsReceiptCreatePage from "./pages/receipts/GoodsReceiptCreatePage.jsx";
import GoodsReceiptDetailsPage from "./pages/receipts/GoodsReceiptDetailsPage.jsx";

import InvoicesPage from "./pages/invoices/InvoicesPage.jsx";
import InvoiceCreatePage from "./pages/invoices/InvoiceCreatePage.jsx";
import InvoiceDetailsPage from "./pages/invoices/InvoiceDetailsPage.jsx";
import AccountsPayablePage from "./pages/invoices/AccountsPayablePage.jsx";

import SalesPage from "./pages/sales/SalesPage.jsx";
import SaleCreatePage from "./pages/sales/SaleCreatePage.jsx";
import SaleDetailsPage from "./pages/sales/SaleDetailsPage.jsx";

import SaleReturnsPage from "./pages/returns/SaleReturnsPage.jsx";
import SaleReturnCreatePage from "./pages/returns/SaleReturnCreatePage.jsx";
import SaleReturnDetailsPage from "./pages/returns/SaleReturnDetailsPage.jsx";

import ExpensesPage from "./pages/expenses/ExpensesPage.jsx";
import ExpenseFormPage from "./pages/expenses/ExpenseFormPage.jsx";

import ReportsPage from "./pages/reports/ReportsPage.jsx";

function ForbiddenPage() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold text-red-700">Access denied</h1>
      <p className="mt-2 text-slate-600">
        You do not have permission to access this page.
      </p>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forbidden" element={<ForbiddenPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />

        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/new" element={<ProductCreatePage />} />
        <Route path="/products/:productId" element={<ProductDetailsPage />} />
        <Route path="/products/:productId/edit" element={<ProductEditPage />} />

        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/categories/:publicId" element={<CategoryDetailsPage />} />
        <Route path="/categories/new" element={<CategoryCreatePage />} />
        <Route path="/categories/:publicId/edit" element={<CategoryEditPage />} />
        <Route path="/categories/restore" element={<CategoryRestoreByIdPage />} />

        <Route path="/brands" element={<BrandsPage />} />
        <Route path="/brands/:publicId" element={<BrandDetailsPage />} />
        <Route path="/brands/new" element={<BrandCreatePage />} />
        <Route path="/brands/:publicId/edit" element={<BrandEditPage />} />
        <Route path="/brands/restore" element={<BrandRestoreByIdPage />} />

        <Route path="/suppliers" element={<SuppliersPage />} />
        <Route path="/suppliers/:id" element={<SupplierDetailsPage />} />
        <Route path="/suppliers/create" element={<SupplierCreatePage />} />
        <Route path="/suppliers/:publicId/edit" element={<SupplierEditPage />} />
        <Route path="/suppliers/restore" element={<SupplierRestorePage />} />

        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/customers/:publicId" element={<CustomerDetailsPage />} />
        <Route path="/customers/new" element={<CustomerCreatePage />} />
        <Route path="/customers/:publicId/edit" element={<CustomerEditPage />} />
        <Route path="/customers/restore" element={<CustomerRestorePage />} />

        <Route path="/warehouses" element={<WarehousesPage />} />
        <Route path="/warehouses/new" element={<WarehouseCreatePage />} />
        <Route path="/warehouses/:publicId" element={<WarehouseDetailsPage />} />
        <Route path="/warehouses/:publicId/edit" element={<WarehouseEditPage />} />

        <Route path="/purchases" element={<PurchasesPage />} />
        <Route path="/purchases/new" element={<PurchaseCreatePage />} />
        <Route path="/purchases/:id" element={<PurchaseDetailsPage />} />

        <Route path="/receipts" element={<GoodsReceiptsPage />} />
        <Route path="/receipts/new" element={<GoodsReceiptCreatePage />} />
        <Route path="/receipts/:id" element={<GoodsReceiptDetailsPage />} />

        <Route path="/invoices" element={<InvoicesPage />} />
        <Route path="/invoices/new" element={<InvoiceCreatePage />} />
        <Route path="/invoices/:id" element={<InvoiceDetailsPage />} />
        <Route path="/accounts-payable" element={<AccountsPayablePage />} />

        <Route path="/sales/new" element={<SaleCreatePage />} />
        <Route path="/sales/:publicId" element={<SaleDetailsPage />} />
        <Route path="/sales" element={<SalesPage />} />

        <Route path="/sale-returns" element={<SaleReturnsPage />} />
        <Route path="/sale-returns/new" element={<SaleReturnCreatePage />} />
        <Route path="/sale-returns/:publicId" element={<SaleReturnDetailsPage />} />

        <Route path="/expenses" element={<ExpensesPage />} />
        <Route path="/expenses/new" element={<ExpenseFormPage />} />
        <Route path="/expenses/:publicId/edit" element={<ExpenseFormPage />} />

        <Route path="/reports" element={<ReportsPage />} />

      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}