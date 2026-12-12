import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Plus, Search, RefreshCw } from "lucide-react";
import { WarehouseService } from "../../services/warehouseService";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { useAuth } from "../../hooks/useAuth";

const PAGE_SIZE = 10;

function getRole(user) {
  const raw = user?.role?.name ?? user?.role ?? "";
  return String(raw).trim().toLowerCase();
}

function getErrorMessage(error) {
  const data = error?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors.map((item) => item?.message || item?.msg || String(item)).join(" ");
  }
  if (typeof data?.message === "string" && data.message.trim()) return data.message;
  if (error?.message === "Network Error") return "Could not connect to the server. Check that the backend is running.";
  return error?.message || "Unable to load warehouses.";
}

export default function WarehousesPage() {
  const { user } = useAuth();
  const location = useLocation();
  const canCreate = ["admin", "moderator"].includes(getRole(user));
  const notice = location.state?.notice || "";

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [warehouses, setWarehouses] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadWarehouses = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await WarehouseService.getWarehouses({
        page,
        limit: PAGE_SIZE,
        status,
        search: search || undefined,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
      const rows = Array.isArray(response?.data) ? response.data : [];
      setWarehouses(rows);
      setMeta(response?.meta || { page, limit: PAGE_SIZE, total: rows.length, totalPages: rows.length ? 1 : 0 });
    } catch (loadError) {
      setWarehouses([]);
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadWarehouses();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWarehouses]);

  function handleSearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function handleReset() {
    setSearchInput("");
    setSearch("");
    setStatus("all");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Warehouse Management</h1>
          <p className="mt-1 text-sm text-slate-500">Manage the locations where your stock is kept.</p>
        </div>
        {canCreate && (
          <Link
            to="/warehouses/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Plus size={17} /> Create Warehouse
          </Link>
        )}
      </div>

      {notice && (
        <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <Card>
        <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search warehouse name or code"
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
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <Button type="submit">
            <Search className="mr-2 h-4 w-4" /> <span>Search</span>
          </Button>
          <Button type="button" variant="secondary" onClick={handleReset}>
            <RefreshCw size={15} className="mr-2" /> Reset
          </Button>
        </form>
      </Card>

      <Card>
        {isLoading ? (
          <LoadingSpinner label="Loading warehouses..." />
        ) : error ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-red-700">{error}</p>
            <Button type="button" onClick={() => void loadWarehouses()}>Try again</Button>
          </div>
        ) : warehouses.length === 0 ? (
          <div className="py-8 text-center">
            <h2 className="font-semibold text-slate-800">No warehouses found</h2>
            <p className="mt-1 text-sm text-slate-500">Try a different search or status, or create a warehouse.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Warehouse</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {warehouses.map((warehouse) => (
                  <tr key={warehouse._id || warehouse.publicId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">
                      <Link to={`/warehouses/${warehouse.publicId}`} className="text-emerald-700 hover:underline">
                        {warehouse.warehouseName}
                      </Link>
                      <p className="text-xs font-normal text-slate-500">{warehouse.publicId}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{warehouse.warehouseCode}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {warehouse.contactPerson || "—"}
                      {warehouse.phone && <p className="text-xs text-slate-500">{warehouse.phone}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={warehouse.status === "active" ? "success" : "neutral"}>
                        {warehouse.status === "active" ? "Active" : "Inactive"}
                      </Badge>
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
              <Button type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                Previous
              </Button>
              <Button type="button" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((value) => value + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
