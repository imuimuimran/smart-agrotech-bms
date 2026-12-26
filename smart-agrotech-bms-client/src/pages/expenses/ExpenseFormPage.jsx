// src/pages/expenses/ExpenseFormPage.jsx
// Used for both "Add expense" (/expenses/new) and "Edit expense" (/expenses/:publicId/edit).
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ExpenseService } from "../../services/expenseService";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingSpinner } from "../../components/ui/LoadingSpinner";
import { formatLabel, getErrorMessage } from "../purchases/purchaseShared";
import { EXPENSE_CATEGORIES, EXPENSE_PAYMENT_METHODS, PAYMENT_METHOD_LABELS, todayInput } from "./expenseShared";

const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function ExpenseFormPage() {
    const { publicId } = useParams();
    const isEdit = Boolean(publicId);
    const navigate = useNavigate();

    const [form, setForm] = useState({
        category: EXPENSE_CATEGORIES[0],
        amount: "",
        expenseDate: todayInput(),
        paymentMethod: EXPENSE_PAYMENT_METHODS[0],
        reference: "",
        description: "",
    });
    const [isLoading, setIsLoading] = useState(isEdit);
    const [loadError, setLoadError] = useState("");
    const [formError, setFormError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (!isEdit) return undefined;
        let active = true;
        async function load() {
            try {
                const response = await ExpenseService.getExpense(publicId);
                if (!active) return;
                const e = response.data;
                setForm({
                    category: e.category,
                    amount: String(Number(e.amount)),
                    expenseDate: e.expenseDate ? String(e.expenseDate).slice(0, 10) : todayInput(),
                    paymentMethod: e.paymentMethod,
                    reference: e.reference || "",
                    description: e.description || "",
                });
            } catch (error) {
                if (active) setLoadError(getErrorMessage(error, "Unable to load this expense."));
            } finally {
                if (active) setIsLoading(false);
            }
        }
        load();
        return () => {
            active = false;
        };
    }, [isEdit, publicId]);

    function handleChange(event) {
        const { name, value } = event.target;
        setForm((previous) => ({ ...previous, [name]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (isSubmitting) return;
        setFormError("");

        const amount = Number(form.amount);
        if (!(amount > 0)) return setFormError("Enter an amount greater than zero.");
        if (!form.expenseDate) return setFormError("Choose the expense date.");

        const payload = {
            category: form.category,
            amount,
            expenseDate: form.expenseDate,
            paymentMethod: form.paymentMethod,
            reference: form.reference.trim(),
            description: form.description.trim(),
        };

        setIsSubmitting(true);
        try {
            if (isEdit) await ExpenseService.updateExpense(publicId, payload);
            else await ExpenseService.createExpense(payload);
            navigate("/expenses", {
                replace: true,
                state: { notice: isEdit ? "Expense updated." : "Expense recorded." },
            });
        } catch (error) {
            setFormError(getErrorMessage(error, "Unable to save the expense."));
        } finally {
            setIsSubmitting(false);
        }
    }

    if (isLoading) return <LoadingSpinner label="Loading expense..." />;

    if (loadError) {
        return (
            <div className="space-y-4">
                <p className="text-sm text-red-600">{loadError}</p>
                <Link to="/expenses" className="text-sm font-medium text-emerald-700">Back to expenses</Link>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <div>
                <Link to="/expenses" className="text-sm font-medium text-emerald-700 hover:underline">← Back to expenses</Link>
                <h1 className="mt-3 text-2xl font-bold text-slate-900">{isEdit ? "Edit expense" : "Add expense"}</h1>
            </div>

            <Card>
                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                            <label htmlFor="category" className="mb-2 block text-sm font-medium text-slate-700">Category *</label>
                            <select id="category" name="category" value={form.category} onChange={handleChange} className={inputClass}>
                                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{formatLabel(c)}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="amount" className="mb-2 block text-sm font-medium text-slate-700">Amount *</label>
                            <input id="amount" name="amount" type="number" min="0" step="0.01" value={form.amount} onChange={handleChange} className={inputClass} />
                        </div>
                        <div>
                            <label htmlFor="expenseDate" className="mb-2 block text-sm font-medium text-slate-700">Date *</label>
                            <input id="expenseDate" name="expenseDate" type="date" value={form.expenseDate} onChange={handleChange} className={inputClass} />
                        </div>
                        <div>
                            <label htmlFor="paymentMethod" className="mb-2 block text-sm font-medium text-slate-700">Payment method *</label>
                            <select id="paymentMethod" name="paymentMethod" value={form.paymentMethod} onChange={handleChange} className={inputClass}>
                                {EXPENSE_PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}
                            </select>
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="reference" className="mb-2 block text-sm font-medium text-slate-700">Reference (receipt, transaction or cheque number)</label>
                            <input id="reference" name="reference" value={form.reference} onChange={handleChange} maxLength={100} className={inputClass} />
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="description" className="mb-2 block text-sm font-medium text-slate-700">Description</label>
                            <textarea id="description" name="description" rows={3} value={form.description} onChange={handleChange} maxLength={1000} className={inputClass} />
                        </div>
                    </div>

                    {formError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p>}

                    <div className="flex flex-wrap justify-end gap-3">
                        <Link to="/expenses" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</Link>
                        <Button type="submit" isLoading={isSubmitting}>{isEdit ? "Save changes" : "Record expense"}</Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}