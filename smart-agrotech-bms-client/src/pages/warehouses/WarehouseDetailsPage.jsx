import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { WarehouseService } from "../../services/warehouseService";
import { useAuth } from "../../hooks/useAuth";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";

function getRole(user) {
  const raw = user?.role?.name ?? user?.role ?? "";
  return String(raw).trim().toLowerCase();
}

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

function Field({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-800">{value || "—"}</dd>
    </div>
  );
}

export default function WarehouseDetailsPage() {
  const { publicId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const role = getRole(user);
  const canEdit = ["admin", "moderator"].includes(role);
  const canDelete = role === "admin";
  const notice = location.state?.notice || "";

  const [warehouse, setWarehouse] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [showDelete, setShowDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function load() {
      await Promise.resolve();
      if (ignore) return;
      setIsLoading(true);
      setError("");
      try {
        const response = await WarehouseService.getWarehouseByPublicId(publicId);
        if (ignore) return;
        setWarehouse(response.data);
      } catch (requestError) {
        if (!ignore) setError(getErrorMessage(requestError, "Unable to load this warehouse."));
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [publicId]);

  async function handleDelete() {
    setIsDeleting(true);
    setDeleteError("");
    try {
      await WarehouseService.deleteWarehouse(publicId);
      navigate("/warehouses", { replace: true, state: { notice: "Warehouse deleted successfully." } });
    } catch (requestError) {
      setDeleteError(getErrorMessage(requestError, "Unable to delete this warehouse."));
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) return <LoadingSpinner label="Loading warehouse..." />;

  if (error || !warehouse) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">{error || "Warehouse not found."}</p>
        <Link to="/warehouses" className="text-sm font-medium text-emerald-700">Back to warehouses</Link>
      </div>
    );
  }

  const stock = warehouse.stockSummary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link to="/warehouses" className="mb-2 inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-800">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to warehouses
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{warehouse.warehouseName}</h1>
          <p className="mt-1 text-sm text-slate-500">{warehouse.warehouseCode} · {warehouse.publicId}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={warehouse.status === "active" ? "success" : "neutral"}>
            {warehouse.status === "active" ? "Active" : "Inactive"}
          </Badge>
          {canEdit && (
            <Button variant="secondary" onClick={() => navigate(`/warehouses/${publicId}/edit`)}>
              <Pencil className="mr-2 h-4 w-4" /> Edit
            </Button>
          )}
          {canDelete && (
            <Button variant="danger" onClick={() => setShowDelete(true)}>
              <Trash2 className="mr-2 h-4 w-4" /> Delete
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Details</h2>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Contact person" value={warehouse.contactPerson} />
            <Field label="Phone" value={warehouse.phone} />
            <div className="sm:col-span-2"><Field label="Address" value={warehouse.address} /></div>
            <div className="sm:col-span-2"><Field label="Description" value={warehouse.description} /></div>
            <Field label="Created" value={warehouse.createdAt && new Date(warehouse.createdAt).toLocaleDateString()} />
            <Field label="Last updated" value={warehouse.updatedAt && new Date(warehouse.updatedAt).toLocaleDateString()} />
          </dl>
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-semibold text-slate-900">Stock in this warehouse</h2>
          <dl className="space-y-4">
            <Field label="Products in stock" value={String(stock.productCount ?? 0)} />
            <Field label="Units on hand" value={Number(stock.totalUnits ?? 0).toLocaleString()} />
            <Field label="Units reserved" value={Number(stock.reservedUnits ?? 0).toLocaleString()} />
          </dl>
        </Card>
      </div>

      {showDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="warehouse-delete-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 id="warehouse-delete-title" className="text-lg font-bold text-slate-900">Delete warehouse</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Delete <span className="font-semibold">{warehouse.warehouseName}</span>? A warehouse that still holds stock or
              appears on sales cannot be deleted. Set it to inactive instead.
            </p>
            {deleteError && (
              <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{deleteError}</div>
            )}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button variant="secondary" disabled={isDeleting} onClick={() => { setShowDelete(false); setDeleteError(""); }}>Cancel</Button>
              <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>Delete warehouse</Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}