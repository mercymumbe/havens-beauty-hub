
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";

import { onAuthStateChanged } from "firebase/auth";

import { auth, db } from "../firebase";

import {
  Search,
  Plus,
  Receipt,
  Banknote,
  CalendarDays,
  User,
  X,
  Loader2,
  AlertCircle,
  CheckCircle,
  Trash2,
  Pencil,
  Wallet,
  TrendingDown,
  Filter,
  Eye,
} from "lucide-react";

const BUSINESS_ID = "havens-beauty-hub";

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "—";

  const date = value?.toDate
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) return "—";

  const date = value?.toDate
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getToday = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getExpenseDate = (value) => {
  if (!value) return "";

  const date = value?.toDate
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const expenseCategories = [
  "Rent",
  "Salaries",
  "Utilities",
  "Transport",
  "Marketing",
  "Supplies",
  "Maintenance",
  "Packaging",
  "Internet",
  "Other",
];

const paymentMethods = [
  "Cash",
  "M-Pesa",
  "Bank",
  "Card",
];

const emptyForm = {
  title: "",
  category: "Other",
  amount: "",
  incurredDate: getToday(),
  paymentMethod: "Cash",
  reference: "",
  notes: "",
};

function Expenses() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);

  const [expenses, setExpenses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [selectedExpense, setSelectedExpense] = useState(null);

  const [form, setForm] = useState(emptyForm);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ------------------------------------------------
  // AUTHENTICATION AND USER PROFILE
  // ------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (cancelled) return;

      setUser(currentUser);
      setProfile(null);

      if (!currentUser) {
        setError("Please sign in to access expenses.");
        setLoading(false);
        return;
      }

      try {
        const profileSnapshot = await getDoc(
          doc(db, "users", currentUser.uid)
        );

        if (!profileSnapshot.exists()) {
          throw new Error("Your user profile could not be found.");
        }

        const userProfile = profileSnapshot.data();

        if (
          userProfile.status !== "active" ||
          userProfile.active !== true ||
          userProfile.businessId !== BUSINESS_ID ||
          !["admin", "manager"].includes(userProfile.role)
        ) {
          throw new Error(
            "Your account does not have permission to access expenses."
          );
        }

        if (cancelled) return;

        setProfile(userProfile);
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to verify your account.");
          setLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // ------------------------------------------------
  // LOAD EXPENSES
  // ------------------------------------------------

  useEffect(() => {
    if (!user || !profile) return;

    setLoading(true);

    const expensesQuery = query(
      collection(db, "expenses"),
      where("businessId", "==", BUSINESS_ID)
    );

    const unsubscribe = onSnapshot(
      expensesQuery,
      (snapshot) => {
        const records = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        records.sort((a, b) => {
          const dateA =
            a.createdAt?.toMillis?.() ||
            new Date(a.incurredDate || 0).getTime();

          const dateB =
            b.createdAt?.toMillis?.() ||
            new Date(b.incurredDate || 0).getTime();

          return dateB - dateA;
        });

        setExpenses(records);
        setLoading(false);
      },
      (err) => {
        console.error("Expenses loading error:", err);

        setError(
          "Unable to load expenses. Check your Firestore permissions."
        );

        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, profile]);

  // ------------------------------------------------
  // FILTER EXPENSES
  // ------------------------------------------------

  const filteredExpenses = useMemo(() => {
    const term = search.trim().toLowerCase();

    return expenses.filter((expense) => {
      const matchesSearch =
        !term ||
        String(expense.title || "").toLowerCase().includes(term) ||
        String(expense.category || "").toLowerCase().includes(term) ||
        String(expense.reference || "").toLowerCase().includes(term) ||
        String(expense.recordedBy || "").toLowerCase().includes(term);

      const matchesCategory =
        categoryFilter === "All" ||
        expense.category === categoryFilter;

      const matchesDate =
        !dateFilter ||
        expense.incurredDate === dateFilter;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesDate
      );
    });
  }, [expenses, search, categoryFilter, dateFilter]);

  // ------------------------------------------------
  // EXPENSE SUMMARIES
  // ------------------------------------------------

  const today = getToday();

  const currentMonth = today.slice(0, 7);

  const totalExpenses = expenses.reduce(
    (total, expense) =>
      total + (Number(expense.amount) || 0),
    0
  );

  const todaysExpenses = expenses.filter(
    (expense) => expense.incurredDate === today
  );

  const todayTotal = todaysExpenses.reduce(
    (total, expense) =>
      total + (Number(expense.amount) || 0),
    0
  );

  const monthlyExpenses = expenses.filter(
    (expense) =>
      String(expense.incurredDate || "").startsWith(currentMonth)
  );

  const monthlyTotal = monthlyExpenses.reduce(
    (total, expense) =>
      total + (Number(expense.amount) || 0),
    0
  );

  // ------------------------------------------------
  // FORM MANAGEMENT
  // ------------------------------------------------

  const openAddModal = () => {
    setEditingExpense(null);
    setForm({
      ...emptyForm,
      incurredDate: getToday(),
    });

    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const openEditModal = (expense) => {
    setEditingExpense(expense);

    setForm({
      title: expense.title || "",
      category: expense.category || "Other",
      amount: String(expense.amount ?? ""),
      incurredDate:
        expense.incurredDate || getToday(),
      paymentMethod: expense.paymentMethod || "Cash",
      reference: expense.reference || "",
      notes: expense.notes || "",
    });

    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const closeModal = () => {
    if (saving) return;

    setShowModal(false);
    setEditingExpense(null);
    setForm(emptyForm);
    setError("");
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // ------------------------------------------------
  // ADD OR UPDATE EXPENSE
  // ------------------------------------------------

  const saveExpense = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!user || !profile) {
      setError("Your account could not be verified.");
      return;
    }

    if (!form.title.trim()) {
      setError("Enter the expense title.");
      return;
    }

    if (!form.incurredDate) {
      setError("Select the expense date.");
      return;
    }

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid expense amount greater than zero.");
      return;
    }

    setSaving(true);

    try {
      const expenseData = {
        businessId: BUSINESS_ID,

        title: form.title.trim(),
        category: form.category,
        amount,

        incurredDate: form.incurredDate,
        paymentMethod: form.paymentMethod,

        reference: form.reference.trim(),
        notes: form.notes.trim(),

        recordedBy:
          profile.fullName ||
          profile.name ||
          profile.displayName ||
          user.email ||
          "Unknown",

        recordedByUid: user.uid,

        updatedAt: serverTimestamp(),
      };

      if (editingExpense) {
        const expenseRef = doc(
          db,
          "expenses",
          editingExpense.id
        );

        await updateDoc(expenseRef, expenseData);

        setSuccess("Expense updated successfully.");
      } else {
        await addDoc(collection(db, "expenses"), {
          ...expenseData,
          createdAt: serverTimestamp(),
        });

        setSuccess("Expense recorded successfully.");
      }

      setShowModal(false);
      setEditingExpense(null);
      setForm(emptyForm);
    } catch (err) {
      console.error("Saving expense error:", err);

      setError(
        err.message || "Unable to save expense. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------------
  // DELETE EXPENSE
  // ------------------------------------------------

  const handleDelete = async (expense) => {
    if (!expense?.id || deleting) return;

    if (expense.businessId !== BUSINESS_ID) {
      setError("You cannot delete an expense from another business.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${expense.title}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeleting(expense.id);

    try {
      await deleteDoc(
        doc(db, "expenses", expense.id)
      );

      if (selectedExpense?.id === expense.id) {
        setSelectedExpense(null);
      }

      setSuccess("Expense deleted successfully.");
    } catch (err) {
      console.error("Deleting expense error:", err);

      setError(
        err.message ||
          "Unable to delete expense. Check your Firestore permissions."
      );
    } finally {
      setDeleting("");
    }
  };

  // ------------------------------------------------
  // MAIN PAGE
  // ------------------------------------------------

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-5 lg:p-6">

      {/* HEADER */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#321047] sm:text-3xl">
            Expenses
          </h1>

        </div>

        <button
          onClick={openAddModal}
          disabled={!profile}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-[#5D2788] disabled:opacity-50"
        >
          <Plus size={19} />
          Add Expense
        </button>
      </div>

      {/* ALERTS */}
      {error && !showModal && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />

          <span className="flex-1">{error}</span>

          <button onClick={() => setError("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle size={18} className="mt-0.5 shrink-0" />

          <span className="flex-1">{success}</span>

          <button onClick={() => setSuccess("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">

        {/* TOTAL EXPENSES */}
        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Total Expenses
            </span>

            <Wallet className="text-[#7135A0]" size={22} />
          </div>

          <h2 className="text-xl font-bold text-[#321047]">
            {loading ? "..." : money(totalExpenses)}
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            All recorded expenses
          </p>
        </div>

        {/* THIS MONTH */}
        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              This Month
            </span>

            <CalendarDays className="text-[#7135A0]" size={22} />
          </div>

          <h2 className="text-xl font-bold text-[#321047]">
            {loading ? "..." : money(monthlyTotal)}
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Expenses recorded this month
          </p>
        </div>

        {/* TODAY */}
        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Today's Expenses
            </span>

            <TrendingDown className="text-[#7135A0]" size={22} />
          </div>

          <h2 className="text-xl font-bold text-[#321047]">
            {loading ? "..." : money(todayTotal)}
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            {todaysExpenses.length} expenses recorded today
          </p>
        </div>

      </div>

      {/* EXPENSE HISTORY */}
      <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">

        {/* FILTER HEADER */}
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-4 xl:flex-row xl:items-center">

          <div>
            <h2 className="font-bold text-[#321047]">
              Expense History
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              View, edit and delete recorded expenses.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">

            {/* SEARCH */}
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search expenses..."
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#7135A0]"
              />
            </div>

            {/* CATEGORY FILTER */}
            <div className="relative">
              <Filter
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value)
                }
                className="w-full appearance-none rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#7135A0]"
              >
                <option value="All">All categories</option>

                {expenseCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            {/* DATE FILTER */}
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#7135A0]"
            />

          </div>
        </div>

        {/* LOADING */}
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <Loader2 className="animate-spin" size={20} />
            Loading expenses...
          </div>
        ) : filteredExpenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="mb-3 rounded-full bg-purple-50 p-4 text-[#7135A0]">
              <Receipt size={30} />
            </div>

            <h3 className="font-semibold text-[#321047]">
              No expenses found
            </h3>

            <p className="mt-1 max-w-sm text-sm text-gray-500">
              Your recorded expenses will appear here.
            </p>

            {expenses.length === 0 && (
              <button
                onClick={openAddModal}
                className="mt-4 flex items-center gap-2 rounded-lg bg-[#7135A0] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5D2788]"
              >
                <Plus size={16} />
                Add Your First Expense
              </button>
            )}
          </div>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="hidden w-full overflow-x-auto lg:block">
              <table className="w-full min-w-[1000px] text-left text-sm">

                <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Expense</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Recorded By</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredExpenses.map((expense) => (
                    <tr
                      key={expense.id}
                      className="hover:bg-purple-50/40"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold text-[#321047]">
                          {expense.title || "Untitled expense"}
                        </p>

                        <p className="mt-1 text-xs text-gray-400">
                          {expense.reference || "No reference"}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-[#7135A0]">
                          {expense.category || "Other"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-gray-600">
                        {formatDate(expense.incurredDate)}
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {expense.paymentMethod || "—"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 font-semibold text-[#321047]">
                        {money(expense.amount)}
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {expense.recordedBy || "Unknown"}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1">

                          <button
                            onClick={() =>
                              setSelectedExpense(expense)
                            }
                            title="View expense"
                            className="rounded-lg p-2 text-[#7135A0] hover:bg-purple-50"
                          >
                            <Eye size={17} />
                          </button>

                          <button
                            onClick={() =>
                              openEditModal(expense)
                            }
                            title="Edit expense"
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            onClick={() => handleDelete(expense)}
                            disabled={deleting === expense.id}
                            title="Delete expense"
                            className="rounded-lg p-2 text-red-500 hover:bg-red-50 disabled:opacity-50"
                          >
                            {deleting === expense.id ? (
                              <Loader2
                                size={17}
                                className="animate-spin"
                              />
                            ) : (
                              <Trash2 size={17} />
                            )}
                          </button>

                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>

              </table>
            </div>

            {/* MOBILE AND TABLET CARDS */}
            <div className="divide-y divide-gray-100 lg:hidden">
              {filteredExpenses.map((expense) => (
                <div
                  key={expense.id}
                  className="space-y-3 p-4"
                >

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-[#321047]">
                        {expense.title || "Untitled expense"}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {formatDate(expense.incurredDate)}
                      </p>
                    </div>

                    <span className="shrink-0 rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-[#7135A0]">
                      {expense.category || "Other"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">

                    <div>
                      <p className="text-xs text-gray-400">
                        Amount
                      </p>

                      <p className="font-bold text-[#321047]">
                        {money(expense.amount)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        Payment Method
                      </p>

                      <p className="font-medium text-gray-700">
                        {expense.paymentMethod || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        Reference
                      </p>

                      <p className="break-all font-medium text-gray-700">
                        {expense.reference || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        Recorded By
                      </p>

                      <p className="font-medium text-gray-700">
                        {expense.recordedBy || "Unknown"}
                      </p>
                    </div>

                  </div>

                  <div className="flex gap-2 border-t border-gray-100 pt-3">

                    <button
                      onClick={() =>
                        setSelectedExpense(expense)
                      }
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-purple-100 py-2 text-sm font-semibold text-[#7135A0] hover:bg-purple-50"
                    >
                      <Eye size={16} />
                      View
                    </button>

                    <button
                      onClick={() =>
                        openEditModal(expense)
                      }
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-blue-100 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50"
                    >
                      <Pencil size={16} />
                      Edit
                    </button>

                    <button
                      onClick={() => handleDelete(expense)}
                      disabled={deleting === expense.id}
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-100 py-2 text-sm font-semibold text-red-500 hover:bg-red-50 disabled:opacity-50"
                    >
                      {deleting === expense.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                      Delete
                    </button>

                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* FOOTER */}
        <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
          Showing {filteredExpenses.length} of {expenses.length} expenses
        </div>

      </div>

      {/* ADD / EDIT EXPENSE MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4">

          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">

            {/* MODAL HEADER */}
            <div className="flex items-center justify-between bg-[#321047] px-5 py-4 text-white">

              <div>
                <h2 className="text-lg font-bold">
                  {editingExpense ? "Edit Expense" : "Add Expense"}
                </h2>

                <p className="text-xs text-purple-200">
                  {editingExpense
                    ? "Update expense information."
                    : "Record a new business expense."}
                </p>
              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-50"
              >
                <X size={21} />
              </button>

            </div>

            {/* FORM */}
            <form onSubmit={saveExpense}>

              <div className="max-h-[75vh] space-y-4 overflow-y-auto p-4 sm:p-6">

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />

                    <span className="flex-1">{error}</span>

                    <button
                      type="button"
                      onClick={() => setError("")}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}

                {/* EXPENSE TITLE */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Expense Title *
                  </label>

                  <input
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder="e.g. Monthly shop rent"
                    required
                    className="w-full rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>

                {/* CATEGORY AND AMOUNT */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Category *
                    </label>

                    <select
                      name="category"
                      value={form.category}
                      onChange={handleChange}
                      required
                      className="w-full rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    >
                      {expenseCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Amount (KSh) *
                    </label>

                    <input
                      type="number"
                      name="amount"
                      value={form.amount}
                      onChange={handleChange}
                      min="0.01"
                      step="0.01"
                      placeholder="0.00"
                      required
                      className="w-full rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    />
                  </div>

                </div>

                {/* DATE AND PAYMENT METHOD */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Expense Date *
                    </label>

                    <input
                      type="date"
                      name="incurredDate"
                      value={form.incurredDate}
                      onChange={handleChange}
                      required
                      className="w-full rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Payment Method *
                    </label>

                    <select
                      name="paymentMethod"
                      value={form.paymentMethod}
                      onChange={handleChange}
                      required
                      className="w-full rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    >
                      {paymentMethods.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </div>

                </div>

                {/* REFERENCE */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Payment Reference
                  </label>

                  <input
                    name="reference"
                    value={form.reference}
                    onChange={handleChange}
                    placeholder="M-Pesa code, receipt number, etc."
                    className="w-full rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>

                {/* NOTES */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Notes
                  </label>

                  <textarea
                    name="notes"
                    value={form.notes}
                    onChange={handleChange}
                    rows={3}
                    placeholder="Additional expense details..."
                    className="w-full resize-none rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>

              </div>

              {/* MODAL FOOTER */}
              <div className="flex flex-col-reverse gap-2 border-t border-gray-100 p-4 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#7135A0] px-6 py-3 text-sm font-semibold text-white hover:bg-[#5D2788] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={18} />
                      {editingExpense
                        ? "Update Expense"
                        : "Save Expense"}
                    </>
                  )}
                </button>

              </div>

            </form>

          </div>
        </div>
      )}

      {/* EXPENSE DETAILS MODAL */}
      {selectedExpense && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4">

          <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">

            <div className="flex items-center justify-between bg-[#321047] px-5 py-4 text-white">

              <div>
                <h2 className="font-bold">
                  Expense Details
                </h2>

                <p className="text-xs text-purple-200">
                  Recorded expense information
                </p>
              </div>

              <button
                onClick={() => setSelectedExpense(null)}
                className="rounded-lg p-2 hover:bg-white/10"
              >
                <X size={20} />
              </button>

            </div>

            <div className="space-y-4 p-5">

              <div className="rounded-xl bg-[#FAF7FC] p-4">
                <p className="text-xs text-gray-500">
                  Expense Amount
                </p>

                <h2 className="mt-1 text-2xl font-bold text-[#7135A0]">
                  {money(selectedExpense.amount)}
                </h2>
              </div>

              <div className="space-y-3">

                <div className="flex justify-between gap-3">
                  <span className="text-sm text-gray-500">
                    Title
                  </span>

                  <span className="text-right text-sm font-semibold text-[#321047]">
                    {selectedExpense.title || "—"}
                  </span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-sm text-gray-500">
                    Category
                  </span>

                  <span className="text-right text-sm font-semibold text-[#321047]">
                    {selectedExpense.category || "—"}
                  </span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-sm text-gray-500">
                    Expense Date
                  </span>

                  <span className="text-right text-sm font-semibold text-[#321047]">
                    {formatDate(selectedExpense.incurredDate)}
                  </span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-sm text-gray-500">
                    Payment Method
                  </span>

                  <span className="text-right text-sm font-semibold text-[#321047]">
                    {selectedExpense.paymentMethod || "—"}
                  </span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-sm text-gray-500">
                    Reference
                  </span>

                  <span className="break-all text-right text-sm font-semibold text-[#321047]">
                    {selectedExpense.reference || "—"}
                  </span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-sm text-gray-500">
                    Recorded By
                  </span>

                  <span className="text-right text-sm font-semibold text-[#321047]">
                    {selectedExpense.recordedBy || "Unknown"}
                  </span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-sm text-gray-500">
                    Created
                  </span>

                  <span className="text-right text-sm font-semibold text-[#321047]">
                    {formatDateTime(selectedExpense.createdAt)}
                  </span>
                </div>

                {selectedExpense.notes && (
                  <div className="border-t border-gray-100 pt-3">
                    <p className="mb-1 text-sm text-gray-500">
                      Notes
                    </p>

                    <p className="whitespace-pre-wrap text-sm text-gray-700">
                      {selectedExpense.notes}
                    </p>
                  </div>
                )}

              </div>

            </div>

            <div className="flex flex-col gap-2 border-t border-gray-100 p-4 sm:flex-row sm:justify-end">

              <button
                onClick={() => setSelectedExpense(null)}
                className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Close
              </button>

              <button
                onClick={() => {
                  const expense = selectedExpense;
                  setSelectedExpense(null);
                  openEditModal(expense);
                }}
                className="flex items-center justify-center gap-2 rounded-lg bg-[#7135A0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#5D2788]"
              >
                <Pencil size={16} />
                Edit Expense
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default Expenses;
