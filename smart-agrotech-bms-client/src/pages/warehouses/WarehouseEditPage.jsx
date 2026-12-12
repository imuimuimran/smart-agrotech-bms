import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { WarehouseService } from "../../services/warehouseService";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";

const EMPTY_FORM = {
  warehouseName: "",
  description: "",
  address: "",
  contactPerson: "",
  phone: "",
  status: "active",
};

function getErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors.map((item) => item?.message || item?.msg || String(item)).join(" ");
  }
  return data?.message || error?.message || fallback;
}

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function WarehouseEditPage() {
  const { publicId } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [warehouseCode, setWarehouseCode] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function load() {
      await Promise.resolve();
      if (ignore) return;
      try {
        const response = await WarehouseService.getWarehouseByPublicId(publicId);
        if (ignore) return;
        const w = response.data;
        setWarehouseCode(w.warehouseCode || "");
        setFormData({
          warehouseName: w.warehouseName || "",
          description: w.description || "",
          address: w.address || "",
          contactPerson: w.contactPerson || "",
          phone: w.phone || "",
          status: w.status || "active",
        });
      } catch (error) {
        if (!ignore) setLoadError(getErrorMessage(error, "Unable to load this warehouse."));
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [publicId]);

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    setApiError("");

    if (formData.warehouseName.trim().length < 2) {
      setApiError("Warehouse name must be at least 2 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      await WarehouseService.updateWarehouse(publicId, {
        warehouseName: formData.warehouseName.trim(),
        description: formData.description.trim(),
        address: formData.address.trim(),
        contactPerson: formData.contactPerson.trim(),
        phone: formData.phone.trim(),
        status: formData.status,
      });
      navigate(`/warehouses/${publicId}`, { replace: true, state: { notice: "Warehouse updated successfully." } });
    } catch (error) {
      setApiError(getErrorMessage(error, "Unable to update the warehouse."));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) return <LoadingSpinner label="Loading warehouse..." />;

  if (loadError) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">{loadError}</p>
        <Link to="/warehouses" className="text-sm font-medium text-emerald-700">Back to warehouses</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link to={`/warehouses/${publicId}`} className="text-sm font-medium text-emerald-700 hover:underline">← Back to warehouse</Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Edit warehouse</h1>
        <p className="mt-1 text-sm text-slate-500">The warehouse code cannot be changed.</p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="warehouseName" className="mb-2 block text-sm font-medium text-slate-700">Warehouse name *</label>
              <input id="warehouseName" name="warehouseName" value={formData.warehouseName} onChange={handleChange} maxLength={150} required className={inputClass} />
            </div>
            <div>
              <label htmlFor="warehouseCode" className="mb-2 block text-sm font-medium text-slate-700">Warehouse code</label>
              <input id="warehouseCode" value={warehouseCode} disabled className={`${inputClass} bg-slate-50 text-slate-500`} />
            </div>
            <div>
              <label htmlFor="contactPerson" className="mb-2 block text-sm font-medium text-slate-700">Contact person</label>
              <input id="contactPerson" name="contactPerson" value={formData.contactPerson} onChange={handleChange} maxLength={100} className={inputClass} />
            </div>
            <div>
              <label htmlFor="phone" className="mb-2 block text-sm font-medium text-slate-700">Phone</label>
              <input id="phone" name="phone" type="tel" value={formData.phone} onChange={handleChange} maxLength={30} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="address" className="mb-2 block text-sm font-medium text-slate-700">Address</label>
              <input id="address" name="address" value={formData.address} onChange={handleChange} maxLength={500} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="description" className="mb-2 block text-sm font-medium text-slate-700">Description</label>
              <textarea id="description" name="description" value={formData.description} onChange={handleChange} rows={3} maxLength={500} className={inputClass} />
            </div>
            <div>
              <label htmlFor="status" className="mb-2 block text-sm font-medium text-slate-700">Status</label>
              <select id="status" name="status" value={formData.status} onChange={handleChange} className={inputClass}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {apiError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{apiError}</p>}

          <div className="flex flex-wrap justify-end gap-3">
            <Link to={`/warehouses/${publicId}`} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</Link>
            <Button type="submit" isLoading={isSubmitting}>Save changes</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}