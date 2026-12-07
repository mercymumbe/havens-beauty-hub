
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

const emptyForm = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

function Suppliers() {
  const managerId = auth.currentUser?.uid;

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

  // Listen to suppliers belonging to the signed-in manager.
  useEffect(() => {
    if (!managerId) {
      setLoading(false);
      setError("Please sign in again to access suppliers.");
      return;
    }

    const suppliersQuery = query(
      collection(db, "suppliers"),
      where("managerId", "==", managerId)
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
      },
      (err) => {
        console.error("Suppliers loading error:", err);
        setError(err.message || "Could not load suppliers.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [managerId]);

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
    if (!managerId || supplier.managerId !== managerId) {
      setError("You do not have permission to edit this supplier.");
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

    if (!managerId) {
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
        updatedAt: serverTimestamp(),
      };

      if (editingSupplier) {
        if (editingSupplier.managerId !== managerId) {
          throw new Error("You do not have permission to edit this supplier.");
        }

        await updateDoc(
          doc(db, "suppliers", editingSupplier.id),
          supplierData
        );

        setSuccess("Supplier details updated successfully.");
      } else {
        await addDoc(collection(db, "suppliers"), {
          ...supplierData,
          managerId,
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser?.email || managerId,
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

  const deleteSupplier = async (supplier) => {
    if (!managerId || supplier.managerId !== managerId) {
      setError("You do not have permission to delete this supplier.");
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

  return (
    <div className="min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-5">

      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-1 text-sm font-medium text-[#8B65A5]">
            Managers Workspace
          </p>

          <h1 className="text-2xl font-bold text-[#321047] sm:text-3xl">
            Suppliers
          </h1>

        </div>

        <button
          type="button"
          onClick={openNewSupplier}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5D2788]"
        >
          <Plus size={18} />
          Add Supplier
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="ml-auto"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle size={18} className="mt-0.5 shrink-0" />
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess("")}
            className="ml-auto"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">Total Suppliers</span>
            <Truck size={22} className="text-[#7135A0]" />
          </div>

          <h2 className="text-2xl font-bold text-[#321047]">
            {suppliers.length}
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Registered suppliers
          </p>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">Contactable Suppliers</span>
            <Users size={22} className="text-green-600" />
          </div>

          <h2 className="text-2xl font-bold text-green-700">
            {suppliers.filter((s) => s.phone || s.email).length}
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Have a phone number or email
          </p>
        </div>
      </div>

      {/* Supplier list */}
      <section className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-bold text-[#321047]">
              Supplier Directory
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              View and manage your registered suppliers.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-purple-100 px-3 py-2">
            <Search size={17} className="text-gray-400" />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search suppliers..."
              className="w-full min-w-0 bg-transparent text-sm outline-none sm:w-56"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <Loader2 size={20} className="animate-spin" />
            Loading suppliers...
          </div>
        ) : filteredSuppliers.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="mb-3 rounded-full bg-purple-50 p-4 text-[#7135A0]">
              <Truck size={28} />
            </div>

            <h3 className="font-semibold text-[#321047]">
              {search ? "No suppliers found" : "No suppliers registered yet"}
            </h3>

            <p className="mt-1 max-w-sm text-sm text-gray-500">
              {search
                ? "Try searching with a different name or contact detail."
                : "Add your first supplier to start building your supplier directory."}
            </p>

            {!search && (
              <button
                type="button"
                onClick={openNewSupplier}
                className="mt-4 flex items-center gap-2 rounded-xl bg-[#7135A0] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5D2788]"
              >
                <Plus size={16} />
                Add First Supplier
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredSuppliers.map((supplier) => (
              <div
                key={supplier.id}
                className="rounded-xl border border-purple-100 p-4 transition hover:border-purple-300 hover:shadow-sm"
              >
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-[#7135A0]">
                      <Building2 size={22} />
                    </div>

                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-[#321047]">
                        {supplier.name}
                      </h3>

                      <p className="mt-1 text-xs text-gray-400">
                        Supplier
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedSupplier(supplier)}
                      title="View supplier"
                      className="rounded-lg p-2 text-[#7135A0] hover:bg-purple-50"
                    >
                      <Eye size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => startEdit(supplier)}
                      title="Edit supplier"
                      className="rounded-lg p-2 text-[#7135A0] hover:bg-purple-50"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteSupplier(supplier)}
                      title="Delete supplier"
                      className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-gray-100 pt-3 text-sm">
                  {supplier.contactPerson && (
                    <p className="flex items-center gap-2 text-gray-600">
                      <UserRound size={15} className="shrink-0 text-gray-400" />
                      <span className="truncate">{supplier.contactPerson}</span>
                    </p>
                  )}

                  {supplier.phone && (
                    <p className="flex items-center gap-2 text-gray-600">
                      <Phone size={15} className="shrink-0 text-gray-400" />
                      <span>{supplier.phone}</span>
                    </p>
                  )}

                  {supplier.email && (
                    <p className="flex items-center gap-2 text-gray-600">
                      <Mail size={15} className="shrink-0 text-gray-400" />
                      <span className="truncate">{supplier.email}</span>
                    </p>
                  )}

                  {supplier.address && (
                    <p className="flex items-start gap-2 text-gray-600">
                      <MapPin size={15} className="mt-0.5 shrink-0 text-gray-400" />
                      <span className="line-clamp-2">{supplier.address}</span>
                    </p>
                  )}

                  {!supplier.phone && !supplier.email && (
                    <p className="text-xs text-gray-400">
                      No contact details available.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit supplier modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-5">
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-4 sm:p-5">
              <div>
                <h2 className="text-lg font-bold text-[#321047]">
                  {editingSupplier ? "Edit Supplier" : "Register Supplier"}
                </h2>

                <p className="mt-1 text-xs text-gray-500">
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

            <form onSubmit={handleSubmit}>
              <div className="max-h-[70vh] space-y-4 overflow-y-auto p-4 sm:p-5">
                <div>
                  <label className="mb-2 block text-xs font-semibold text-[#321047]">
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
                    className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold text-[#321047]">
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
                    className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#321047]">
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
                      className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#321047]">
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
                      className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold text-[#321047]">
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
                    className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold text-[#321047]">
                    Additional Notes
                  </label>

                  <textarea
                    rows="3"
                    value={form.notes}
                    onChange={(e) =>
                      setForm((previous) => ({
                        ...previous,
                        notes: e.target.value,
                      }))
                    }
                    placeholder="Payment terms, delivery arrangements, or other notes..."
                    className="w-full resize-none rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>

                <p className="rounded-xl bg-purple-50 p-3 text-xs leading-5 text-purple-800">
                  Enter at least one contact method: a phone number or email address.
                </p>
              </div>

              <div className="flex flex-col-reverse justify-end gap-2 border-t border-gray-100 p-4 sm:flex-row">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#5D2788] disabled:opacity-50"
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

      {/* Supplier details modal */}
      {selectedSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3">
          <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-4">
              <div>
                <h2 className="font-bold text-[#321047]">
                  Supplier Details
                </h2>

                <p className="mt-1 text-xs text-gray-500">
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

            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3 rounded-xl bg-purple-50 p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#7135A0]">
                  <Building2 size={24} />
                </div>

                <div>
                  <h3 className="font-bold text-[#321047]">
                    {selectedSupplier.name}
                  </h3>
                  <p className="text-xs text-gray-500">
                    Registered supplier
                  </p>
                </div>
              </div>

              {[
                ["Contact Person", selectedSupplier.contactPerson],
                ["Phone Number", selectedSupplier.phone],
                ["Email Address", selectedSupplier.email],
                ["Address", selectedSupplier.address],
                ["Notes", selectedSupplier.notes],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-gray-400">{label}</p>
                  <p className="mt-1 break-words text-sm font-medium text-[#321047]">
                    {value || "—"}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 border-t border-gray-100 p-4">
              <button
                type="button"
                onClick={() => setSelectedSupplier(null)}
                className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => startEdit(selectedSupplier)}
                className="flex items-center gap-2 rounded-xl bg-[#7135A0] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5D2788]"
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
