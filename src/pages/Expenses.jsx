
import { useEffect, useMemo, useState } from "react";

import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import { auth, db } from "../firebase";

import {
  Plus,
  Search,
  Receipt,
  Wallet,
  TrendingDown,
  CalendarDays,
  Pencil,
  X,
  Loader2,
  AlertCircle,
  Banknote,
  Smartphone,
  Building2,
  CheckCircle,
} from "lucide-react";

// =====================================
// CONSTANTS
// =====================================

const BUSINESS_ID = "havens-beauty-hub";

const categories = [
  "Rent",
  "Salaries",
  "Utilities",
  "Transport",
  "Marketing",
  "Supplies",
  "Maintenance",
  "Other",
];

const paymentMethods = ["Cash", "M-Pesa", "Bank"];

const currencyFormatter = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();

  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const initialForm = {
  title: "",
  category: "Other",
  amount: "",
  incurredDate: today(),
  paymentMethod: "Cash",
  reference: "",
  notes: "",
};

// =====================================
// MAIN COMPONENT
// =====================================

function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);

  const [formData, setFormData] = useState(initialForm);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // =====================================
  // FETCH EXPENSES
  // =====================================

  useEffect(() => {
    const expensesQuery = query(
      collection(db, "expenses"),
      where("businessId", "==", BUSINESS_ID)
    );

    const unsubscribe = onSnapshot(
      expensesQuery,
      (snapshot) => {
        const expenseData = snapshot.docs.map((expenseDoc) => ({
          id: expenseDoc.id,
          ...expenseDoc.data(),
        }));

        expenseData.sort((a, b) =>
          (b.incurredDate || "").localeCompare(
            a.incurredDate || ""
          )
        );

        setExpenses(expenseData);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching expenses:", err);
        setError("Unable to load expenses. Please try again.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // =====================================
  // FILTER EXPENSES
  // =====================================

  const filteredExpenses = useMemo(() => {
    return expenses.filter((expense) => {
      const search = searchTerm.toLowerCase();

      const matchesSearch =
        (expense.title || "").toLowerCase().includes(search) ||
        (expense.category || "").toLowerCase().includes(search) ||
        (expense.reference || "").toLowerCase().includes(search) ||
        (expense.paymentMethod || "").toLowerCase().includes(search);

      const matchesMonth =
        !selectedMonth ||
        (expense.incurredDate || "").startsWith(selectedMonth);

      return matchesSearch && matchesMonth;
    });
  }, [expenses, searchTerm, selectedMonth]);

  // =====================================
  // CALCULATE TOTALS
  // =====================================

  const totalExpenses = useMemo(
    () =>
      expenses.reduce(
        (total, expense) => total + Number(expense.amount || 0),
        0
      ),
    [expenses]
  );

  const monthlyExpenses = useMemo(() => {
    const currentMonth = today().slice(0, 7);

    return expenses
      .filter((expense) =>
        (expense.incurredDate || "").startsWith(currentMonth)
      )
      .reduce(
        (total, expense) => total + Number(expense.amount || 0),
        0
      );
  }, [expenses]);

  const totalRecords = expenses.length;

  // =====================================
  // FORM HANDLING
  // =====================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const openAddForm = () => {
    setEditingExpense(null);
    setFormData(initialForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEditForm = (expense) => {
    setEditingExpense(expense);

    setFormData({
      title: expense.title || "",
      category: expense.category || "Other",
      amount: String(expense.amount || ""),
      incurredDate: expense.incurredDate || today(),
      paymentMethod: expense.paymentMethod || "Cash",
      reference: expense.reference || "",
      notes: expense.notes || "",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingExpense(null);
    setFormData(initialForm);
    setError("");
  };

  // =====================================
  // SAVE EXPENSE
  // =====================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const amount = Number(formData.amount);

    if (!formData.title.trim()) {
      setError("Please enter an expense title.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Please enter a valid expense amount.");
      return;
    }

    if (!formData.incurredDate) {
      setError("Please select the expense date.");
      return;
    }

    if (!auth.currentUser) {
      setError("Please log in before recording an expense.");
      return;
    }

    try {
      setSaving(true);

      const user = auth.currentUser;

      const expenseData = {
        title: formData.title.trim(),
        category: formData.category,
        amount,
        incurredDate: formData.incurredDate,
        paymentMethod: formData.paymentMethod,
        reference: formData.reference.trim(),
        notes: formData.notes.trim(),
        businessId: BUSINESS_ID,
        updatedAt: serverTimestamp(),
      };

      if (editingExpense) {
        await updateDoc(
          doc(db, "expenses", editingExpense.id),
          expenseData
        );

        setSuccess("Expense updated successfully.");
      } else {
        await addDoc(collection(db, "expenses"), {
          ...expenseData,
          recordedBy: user.displayName || user.email || "Manager",
          recordedByUid: user.uid,
          createdAt: serverTimestamp(),
        });

        setSuccess("Expense recorded successfully.");
      }

      setShowForm(false);
      setEditingExpense(null);
      setFormData(initialForm);
    } catch (err) {
      console.error("Error saving expense:", err);
      setError(
        err.code === "permission-denied"
          ? "You do not have permission to save this expense."
          : "Failed to save expense. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // CATEGORY SUMMARY
  // =====================================

  const categorySummary = useMemo(() => {
    const summary = {};

    expenses.forEach((expense) => {
      const category = expense.category || "Other";

      summary[category] =
        (summary[category] || 0) + Number(expense.amount || 0);
    });

    return Object.entries(summary).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  // =====================================
  // PAYMENT ICON
  // =====================================

  const PaymentIcon = ({ method }) => {
    if (method === "M-Pesa") return <Smartphone size={15} />;
    if (method === "Bank") return <Building2 size={15} />;

    return <Banknote size={15} />;
  };

  // =====================================
  // LOADING
  // =====================================

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="animate-spin text-[#7135A0]" size={35} />
      </div>
    );
  }

  // =====================================
  // PAGE UI
  // =====================================

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">

      {/* PAGE HEADER */}

      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#321047]">
            Expenses
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Record and manage your business expenses.
          </p>
        </div>

        <button
          onClick={openAddForm}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#58277e]"
        >
          <Plus size={19} />
          Add Expense
        </button>
      </div>

      {/* NOTIFICATIONS */}

      {error && !showForm && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      {/* SUMMARY CARDS */}

      <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

        <div className="rounded-2xl bg-[#321047] p-5 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-purple-200">
              Total Expenses
            </p>

            <div className="rounded-xl bg-white/10 p-3">
              <Wallet size={21} />
            </div>
          </div>

          <h2 className="mt-4 text-2xl font-bold">
            {currencyFormatter.format(totalExpenses)}
          </h2>

          <p className="mt-2 text-xs text-purple-200">
            All recorded expenses
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              This Month
            </p>

            <div className="rounded-xl bg-purple-50 p-3 text-[#7135A0]">
              <TrendingDown size={21} />
            </div>
          </div>

          <h2 className="mt-4 text-2xl font-bold text-[#321047]">
            {currencyFormatter.format(monthlyExpenses)}
          </h2>

          <p className="mt-2 text-xs text-gray-400">
            Expenses recorded this month
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              Expense Records
            </p>

            <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
              <Receipt size={21} />
            </div>
          </div>

          <h2 className="mt-4 text-2xl font-bold text-[#321047]">
            {totalRecords}
          </h2>

          <p className="mt-2 text-xs text-gray-400">
            Total recorded transactions
          </p>
        </div>

      </div>

      {/* CATEGORY SUMMARY */}

      <div className="mb-7 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-bold text-[#321047]">
          Expenses by Category
        </h2>

        {categorySummary.length === 0 ? (
          <p className="text-sm text-gray-400">
            No expense records available.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categorySummary.map(([category, amount]) => (
              <div
                key={category}
                className="rounded-xl bg-gray-50 p-4"
              >
                <p className="text-xs text-gray-500">
                  {category}
                </p>

                <p className="mt-2 font-bold text-[#321047]">
                  {currencyFormatter.format(amount)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* EXPENSE HISTORY */}

      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">

        <div className="border-b border-gray-100 p-5">
          <h2 className="font-bold text-[#321047]">
            Expense History
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            View and manage recorded expenses.
          </p>
        </div>

        {/* SEARCH AND FILTER */}

        <div className="flex flex-col gap-3 p-5 sm:flex-row">

          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search expenses..."
              className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-[#7135A0]"
            />
          </div>

          <div className="relative sm:w-52">
            <CalendarDays
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-[#7135A0]"
            />
          </div>

          {selectedMonth && (
            <button
              onClick={() => setSelectedMonth("")}
              className="rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
            >
              Clear Filter
            </button>
          )}

        </div>

        {/* TABLE */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[850px] text-left">

            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4">Expense</th>
                <th className="px-5 py-4">Category</th>
                <th className="px-5 py-4">Date</th>
                <th className="px-5 py-4">Payment</th>
                <th className="px-5 py-4">Amount</th>
                <th className="px-5 py-4 text-center">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">

              {filteredExpenses.length === 0 ? (
                <tr>
                  <td
                    colSpan="6"
                    className="px-5 py-12 text-center text-sm text-gray-400"
                  >
                    <Receipt
                      size={35}
                      className="mx-auto mb-3 text-gray-300"
                    />

                    No expenses found.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((expense) => (
                  <tr
                    key={expense.id}
                    className="transition hover:bg-gray-50"
                  >

                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-gray-800">
                        {expense.title}
                      </p>

                      {expense.reference && (
                        <p className="mt-1 text-xs text-gray-400">
                          Ref: {expense.reference}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-[#7135A0]">
                        {expense.category}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-sm text-gray-600">
                      {expense.incurredDate || "—"}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <PaymentIcon method={expense.paymentMethod} />
                        {expense.paymentMethod}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-sm font-bold text-[#321047]">
                      {currencyFormatter.format(
                        Number(expense.amount || 0)
                      )}
                    </td>

                    <td className="px-5 py-4 text-center">
                      <button
                        onClick={() => openEditForm(expense)}
                        className="rounded-lg p-2 text-[#7135A0] transition hover:bg-purple-50"
                        title="Edit expense"
                      >
                        <Pencil size={17} />
                      </button>
                    </td>

                  </tr>
                ))
              )}

            </tbody>

          </table>

        </div>

        <div className="border-t border-gray-100 px-5 py-4 text-xs text-gray-400">
          Showing {filteredExpenses.length} of {expenses.length} expenses
        </div>

      </div>

      {/* =====================================
          ADD / EDIT EXPENSE MODAL
      ===================================== */}

      {showForm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-5">

          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between bg-[#321047] p-5 text-white">

              <div>
                <h2 className="text-lg font-bold">
                  {editingExpense ? "Edit Expense" : "Record Expense"}
                </h2>

                <p className="mt-1 text-xs text-purple-200">
                  Enter your business expense details.
                </p>
              </div>

              <button
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg p-2 transition hover:bg-white/10"
              >
                <X size={21} />
              </button>

            </div>

            {/* MODAL FORM */}

            <form onSubmit={handleSubmit} className="space-y-4 p-5">

              {error && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Expense Title *
                </label>

                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="e.g. Monthly shop rent"
                  required
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#7135A0]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Category *
                  </label>

                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Amount (KES) *
                  </label>

                  <input
                    type="number"
                    name="amount"
                    value={formData.amount}
                    onChange={handleChange}
                    placeholder="0.00"
                    min="0.01"
                    step="0.01"
                    required
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>

              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Expense Date *
                  </label>

                  <input
                    type="date"
                    name="incurredDate"
                    value={formData.incurredDate}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Payment Method *
                  </label>

                  <select
                    name="paymentMethod"
                    value={formData.paymentMethod}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  >
                    {paymentMethods.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>

              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Reference Number
                  <span className="ml-1 font-normal text-gray-400">
                    (Optional)
                  </span>
                </label>

                <input
                  type="text"
                  name="reference"
                  value={formData.reference}
                  onChange={handleChange}
                  placeholder="Transaction or receipt number"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#7135A0]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Notes
                  <span className="ml-1 font-normal text-gray-400">
                    (Optional)
                  </span>
                </label>

                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows="3"
                  placeholder="Additional expense details..."
                  className="w-full resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#7135A0]"
                />
              </div>

              {/* FORM ACTIONS */}

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#58277e] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={17} />
                      {editingExpense ? "Update Expense" : "Save Expense"}
                    </>
                  )}
                </button>

              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}

export default Expenses;
