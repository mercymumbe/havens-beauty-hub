
import { useEffect, useMemo, useState } from "react";

import {
  addDoc,
  collection,
  deleteDoc,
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
  Truck,
  Users,
  Phone,
  Mail,
  MapPin,
  Pencil,
  Trash2,
  X,
  Loader2,
  AlertCircle,
  CheckCircle,
  Eye,
  Building2,
  UserRound,
} from "lucide-react";

const BUSINESS_ID = "havens-beauty-hub";

const emptyForm = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

function Suppliers() {
  const userId = auth.currentUser?.uid;

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [editingSupplier, setEditingSupplier] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // =====================================================
  // FIRESTORE LISTENER
  // =====================================================

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      setError("Please sign in again to access suppliers.");
      return;
    }

    const suppliersQuery = query(
      collection(db, "suppliers"),
      where("businessId", "==", BUSINESS_ID)
    );

    const unsubscribe = onSnapshot(
      suppliersQuery,
      (snapshot) => {
        const records = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        records.sort((a, b) =>
          (a.name || "").localeCompare(b.name || "")
        );

        setSuppliers(records);
        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Suppliers loading error:", err);
        setError(err.message || "Could not load suppliers.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [userId]);

  // =====================================================
  // FILTER SUPPLIERS
  // =====================================================

  const filteredSuppliers = useMemo(() => {
    const searchText = search.toLowerCase().trim();

    if (!searchText) return suppliers;

    return suppliers.filter((supplier) =>
      [
        supplier.name,
        supplier.contactPerson,
        supplier.phone,
        supplier.email,
        supplier.address,
      ]
        .join(" ")
        .toLowerCase()
        .includes(searchText)
    );
  }, [suppliers, search]);

  // =====================================================
  // FORM HANDLERS
  // =====================================================

  const resetForm = () => {
    setForm(emptyForm);
    setEditingSupplier(null);
  };

  const closeForm = () => {
    setShowForm(false);
    resetForm();
    setError("");
  };

  const openNewSupplier = () => {
    resetForm();
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const startEdit = (supplier) => {
    if (!userId) {
      setError("Please sign in again.");
      return;
    }

    setSelectedSupplier(null);
    setEditingSupplier(supplier);

    setForm({
      name: supplier.name || "",
      contactPerson: supplier.contactPerson || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      address: supplier.address || "",
      notes: supplier.notes || "",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!userId) {
      setError("Please sign in again.");
      return;
    }

    if (!form.name.trim()) {
      setError("Please enter the supplier's business name.");
      return;
    }

    if (!form.phone.trim() && !form.email.trim()) {
      setError("Enter at least a phone number or email address.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const supplierData = {
        name: form.name.trim(),
        contactPerson: form.contactPerson.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
        address: form.address.trim(),
        notes: form.notes.trim(),
        businessId: BUSINESS_ID,
        updatedAt: serverTimestamp(),
      };

      if (editingSupplier) {
        await updateDoc(
          doc(db, "suppliers", editingSupplier.id),
          supplierData
        );

        setSuccess("Supplier details updated successfully.");
      } else {
        await addDoc(collection(db, "suppliers"), {
          ...supplierData,
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser?.email || userId,
          createdByUid: userId,
        });

        setSuccess("Supplier registered successfully.");
      }

      closeForm();
    } catch (err) {
      console.error("Supplier save error:", err);
      setError(err.message || "Could not save supplier.");
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // DELETE SUPPLIER
  // =====================================================

  const deleteSupplier = async (supplier) => {
    if (!userId) {
      setError("Please sign in again.");
      return;
    }

    const confirmed = window.confirm(
      `Delete ${supplier.name}? This cannot be undone. Existing purchase records will not be deleted.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await deleteDoc(doc(db, "suppliers", supplier.id));

      if (selectedSupplier?.id === supplier.id) {
        setSelectedSupplier(null);
      }

      setSuccess("Supplier deleted successfully.");
    } catch (err) {
      console.error("Supplier deletion error:", err);
      setError(err.message || "Could not delete supplier.");
    }
  };

  // =====================================================
  // LOADING STATE
  // =====================================================

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#F5F3FC] px-4">
        <div className="text-center">
          <Loader2
            size={38}
            className="mx-auto animate-spin text-[#6D28A8]"
          />

          <p className="mt-3 text-sm text-gray-500">
            Loading suppliers...
          </p>
        </div>
      </div>
    );
  }

  // =====================================================
  // PAGE
  // =====================================================

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[#F5F3FC] p-4 md:p-6 lg:p-8">

      {/* HEADER */}

      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[#32104F] md:text-3xl">
            Suppliers
          </h1>
        </div>

        <button
          type="button"
          onClick={openNewSupplier}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6D28A8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#521C83] sm:w-auto"
        >
          <Plus size={18} />
          Add Supplier
        </button>
      </div>

      {/* ALERTS */}

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />

          <span className="min-w-0 flex-1 break-words">
            {error}
          </span>

          <button
            type="button"
            onClick={() => setError("")}
            className="shrink-0 rounded-lg p-1 hover:bg-red-100"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle size={18} className="mt-0.5 shrink-0" />

          <span className="min-w-0 flex-1">
            {success}
          </span>

          <button
            type="button"
            onClick={() => setSuccess("")}
            className="shrink-0 rounded-lg p-1 hover:bg-green-100"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <section className="mb-7">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#32104F]">
            Supplier Overview
          </h2>

        </div>

        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">

          <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-500 sm:text-sm">
                Total Suppliers
              </span>

              <div className="rounded-lg bg-purple-100 p-2 text-purple-700">
                <Truck size={21} />
              </div>
            </div>

            <h3 className="text-2xl font-bold text-[#32104F]">
              {suppliers.length.toLocaleString()}
            </h3>
          </div>

          <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-500 sm:text-sm">
                Contactable Suppliers
              </span>

              <div className="rounded-lg bg-green-100 p-2 text-green-700">
                <Users size={21} />
              </div>
            </div>

            <h3 className="text-2xl font-bold text-green-700">
              {suppliers.filter((s) => s.phone || s.email).length.toLocaleString()}
            </h3>

          </div>

        </div>
      </section>

      {/* SUPPLIER DIRECTORY */}

      <section className="min-w-0 overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">

        <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:p-5">

          <div>
            <h2 className="text-lg font-bold text-[#32104F]">
              Supplier Directory
            </h2>

          </div>

          {/* SEARCH */}

          <div className="flex w-full items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-3 focus-within:border-purple-400 focus-within:ring-2 focus-within:ring-purple-500/20 sm:w-72">
            <Search size={17} className="shrink-0 text-gray-400" />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search suppliers..."
              className="w-full min-w-0 bg-transparent text-sm outline-none"
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="shrink-0 text-gray-400 hover:text-gray-700"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* SUPPLIER LIST */}

        {filteredSuppliers.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="mb-4 rounded-full bg-purple-50 p-4 text-[#6D28A8]">
              <Truck size={30} />
            </div>

            <h3 className="font-bold text-[#32104F]">
              {search
                ? "No suppliers found"
                : "No suppliers registered yet"}
            </h3>

            <p className="mt-2 max-w-sm text-sm text-gray-400">
              {search
                ? "Try searching with a different name or contact detail."
                : "Add your first supplier to start building your supplier directory."}
            </p>

            {!search && (
              <button
                type="button"
                onClick={openNewSupplier}
                className="mt-5 flex items-center gap-2 rounded-xl bg-[#6D28A8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#521C83]"
              >
                <Plus size={16} />
                Add First Supplier
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">

              {filteredSuppliers.map((supplier) => (
                <div
                  key={supplier.id}
                  className="min-w-0 rounded-2xl border border-purple-100 bg-white p-4 transition hover:border-purple-300 hover:shadow-md sm:p-5"
                >

                  {/* CARD HEADER */}

                  <div className="mb-4 flex items-start justify-between gap-3">

                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-700">
                        <Building2 size={22} />
                      </div>

                      <div className="min-w-0">
                        <h3 className="break-words font-bold text-[#32104F]">
                          {supplier.name}
                        </h3>

                        <p className="mt-1 text-xs text-gray-400">
                          Registered Supplier
                        </p>
                      </div>
                    </div>

                    {/* ACTIONS */}

                    <div className="flex shrink-0 items-center gap-0.5">

                      <button
                        type="button"
                        onClick={() => setSelectedSupplier(supplier)}
                        title="View supplier"
                        className="rounded-lg p-2 text-[#6D28A8] hover:bg-purple-50"
                      >
                        <Eye size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(supplier)}
                        title="Edit supplier"
                        className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                      >
                        <Pencil size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteSupplier(supplier)}
                        title="Delete supplier"
                        className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={17} />
                      </button>

                    </div>
                  </div>

                  {/* CONTACT DETAILS */}

                  <div className="space-y-3 border-t border-gray-100 pt-4 text-sm">

                    {supplier.contactPerson && (
                      <div className="flex min-w-0 items-center gap-2 text-gray-600">
                        <UserRound size={16} className="shrink-0 text-gray-400" />
                        <span className="min-w-0 break-words">
                          {supplier.contactPerson}
                        </span>
                      </div>
                    )}

                    {supplier.phone && (
                      <div className="flex min-w-0 items-center gap-2 text-gray-600">
                        <Phone size={16} className="shrink-0 text-gray-400" />
                        <span className="min-w-0 break-all">
                          {supplier.phone}
                        </span>
                      </div>
                    )}

                    {supplier.email && (
                      <div className="flex min-w-0 items-center gap-2 text-gray-600">
                        <Mail size={16} className="shrink-0 text-gray-400" />
                        <span className="min-w-0 break-all">
                          {supplier.email}
                        </span>
                      </div>
                    )}

                    {supplier.address && (
                      <div className="flex min-w-0 items-start gap-2 text-gray-600">
                        <MapPin size={16} className="mt-0.5 shrink-0 text-gray-400" />
                        <span className="min-w-0 break-words">
                          {supplier.address}
                        </span>
                      </div>
                    )}

                    {!supplier.phone && !supplier.email && (
                      <p className="text-xs text-gray-400">
                        No contact details available.
                      </p>
                    )}

                  </div>

                  {/* CARD FOOTER */}

                  <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                    <span className="text-xs text-gray-400">
                      Supplier contact
                    </span>

                    <button
                      type="button"
                      onClick={() => setSelectedSupplier(supplier)}
                      className="text-xs font-semibold text-[#6D28A8] hover:underline"
                    >
                      View details
                    </button>
                  </div>

                </div>
              ))}

            </div>

            <div className="border-t border-gray-100 bg-[#FAF7FC] px-4 py-3 sm:px-5">
              <p className="text-xs text-gray-400">
                Showing {filteredSuppliers.length} of {suppliers.length} suppliers
              </p>
            </div>
          </>
        )}

      </section>

      {/* =================================================
          ADD / EDIT SUPPLIER MODAL
      ================================================= */}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-5">
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-100 p-4 sm:p-5">
              <div>
                <h2 className="text-lg font-bold text-[#32104F]">
                  {editingSupplier
                    ? "Edit Supplier"
                    : "Register Supplier"}
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  Enter your supplier's business and contact information.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            {/* FORM */}

            <form onSubmit={handleSubmit}>

              <div className="max-h-[70vh] space-y-4 overflow-y-auto p-4 sm:p-5">

                {/* BUSINESS NAME */}

                <div>
                  <label className="mb-2 block text-xs font-semibold text-[#32104F]">
                    Supplier / Business Name *
                  </label>

                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) =>
                      setForm((previous) => ({
                        ...previous,
                        name: e.target.value,
                      }))
                    }
                    placeholder="e.g. Beauty Wholesale Kenya"
                    className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20"
                  />
                </div>

                {/* CONTACT PERSON */}

                <div>
                  <label className="mb-2 block text-xs font-semibold text-[#32104F]">
                    Contact Person
                  </label>

                  <input
                    type="text"
                    value={form.contactPerson}
                    onChange={(e) =>
                      setForm((previous) => ({
                        ...previous,
                        contactPerson: e.target.value,
                      }))
                    }
                    placeholder="Name of contact person"
                    className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20"
                  />
                </div>

                {/* PHONE AND EMAIL */}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#32104F]">
                      Phone Number
                    </label>

                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) =>
                        setForm((previous) => ({
                          ...previous,
                          phone: e.target.value,
                        }))
                      }
                      placeholder="e.g. 07XX XXX XXX"
                      className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#32104F]">
                      Email Address
                    </label>

                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) =>
                        setForm((previous) => ({
                          ...previous,
                          email: e.target.value,
                        }))
                      }
                      placeholder="supplier@example.com"
                      className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20"
                    />
                  </div>

                </div>

                {/* ADDRESS */}

                <div>
                  <label className="mb-2 block text-xs font-semibold text-[#32104F]">
                    Physical Address
                  </label>

                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) =>
                      setForm((previous) => ({
                        ...previous,
                        address: e.target.value,
                      }))
                    }
                    placeholder="Supplier location or address"
                    className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20"
                  />
                </div>

                {/* NOTES */}

                <div>
                  <label className="mb-2 block text-xs font-semibold text-[#32104F]">
                    Additional Notes
                  </label>

                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) =>
                      setForm((previous) => ({
                        ...previous,
                        notes: e.target.value,
                      }))
                    }
                    placeholder="Payment terms, delivery arrangements, or other notes..."
                    className="w-full resize-none rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20"
                  />
                </div>

                <p className="rounded-xl bg-purple-50 p-3 text-xs leading-5 text-purple-800">
                  Enter at least one contact method: a phone number or email address.
                </p>

              </div>

              {/* FORM FOOTER */}

              <div className="flex flex-col-reverse justify-end gap-2 border-t border-gray-100 p-4 sm:flex-row sm:p-5">

                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#6D28A8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#521C83] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Plus size={17} />
                  )}

                  {saving
                    ? "Saving..."
                    : editingSupplier
                      ? "Save Changes"
                      : "Register Supplier"}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================
          SUPPLIER DETAILS MODAL
      ================================================= */}

      {selectedSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-5">
          <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">

            {/* HEADER */}

            <div className="flex items-center justify-between border-b border-gray-100 p-4 sm:p-5">
              <div>
                <h2 className="text-lg font-bold text-[#32104F]">
                  Supplier Details
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  {selectedSupplier.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSupplier(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            {/* DETAILS */}

            <div className="max-h-[65vh] space-y-5 overflow-y-auto p-4 sm:p-5">

              <div className="flex min-w-0 items-center gap-3 rounded-xl bg-purple-50 p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-[#6D28A8]">
                  <Building2 size={24} />
                </div>

                <div className="min-w-0">
                  <h3 className="break-words font-bold text-[#32104F]">
                    {selectedSupplier.name}
                  </h3>

                  <p className="mt-1 text-xs text-gray-400">
                    Registered Supplier
                  </p>
                </div>
              </div>

              {[
                ["Contact Person", selectedSupplier.contactPerson],
                ["Phone Number", selectedSupplier.phone],
                ["Email Address", selectedSupplier.email],
                ["Address", selectedSupplier.address],
                ["Additional Notes", selectedSupplier.notes],
              ].map(([label, value]) => (
                <div key={label} className="border-b border-gray-100 pb-3 last:border-0">
                  <p className="text-xs font-medium text-gray-400">
                    {label}
                  </p>

                  <p className="mt-1 break-words text-sm font-medium text-[#32104F]">
                    {value || "—"}
                  </p>
                </div>
              ))}

            </div>

            {/* FOOTER */}

            <div className="flex flex-col-reverse justify-end gap-2 border-t border-gray-100 p-4 sm:flex-row sm:p-5">

              <button
                type="button"
                onClick={() => setSelectedSupplier(null)}
                className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => startEdit(selectedSupplier)}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#6D28A8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#521C83]"
              >
                <Pencil size={15} />
                Edit Supplier
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default Suppliers;
