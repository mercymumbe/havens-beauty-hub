
import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";

import { auth, db } from "../firebase";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  Search,
  Package,
  History,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Plus,
  X,
  Loader2,
  Boxes,
} from "lucide-react";

const initialForm = {
  productId: "",
  type: "Stock In",
  quantity: "",
  reason: "",
  reference: "",
};

const movementTypes = [
  "Stock In",
  "Sale",
  "Stock Out",
  "Adjustment",
];

const money = (value) =>
  `KSh ${Number(value || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (timestamp) => {
  if (!timestamp) return "Just now";

  const date = timestamp.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return date.toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

function StockMovements() {
  const managerId = auth.currentUser?.uid;

  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");

  // Listen to this manager's products and movement history.
  useEffect(() => {
    if (!managerId) {
      setError("Please log in before recording stock movements.");
      setLoading(false);
      return;
    }

    const productsQuery = query(
      collection(db, "products"),
      where("managerId", "==", managerId)
    );

    const movementsQuery = query(
      collection(db, "stockMovements"),
      where("managerId", "==", managerId)
    );

    const unsubscribeProducts = onSnapshot(
      productsQuery,
      (snapshot) => {
        setProducts(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }))
        );
        setLoading(false);
      },
      (err) => {
        console.error("Products error:", err);
        setError("Unable to load products. Check your Firestore permissions.");
        setLoading(false);
      }
    );

    const unsubscribeMovements = onSnapshot(
      movementsQuery,
      (snapshot) => {
        const records = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        records.sort((a, b) => {
          const dateA = a.createdAt?.toMillis?.() || 0;
          const dateB = b.createdAt?.toMillis?.() || 0;
          return dateB - dateA;
        });

        setMovements(records);
      },
      (err) => {
        console.error("Movements error:", err);
        setError("Unable to load movement history. Check your Firestore permissions.");
      }
    );

    return () => {
      unsubscribeProducts();
      unsubscribeMovements();
    };
  }, [managerId]);

  const selectedProduct = products.find(
    (product) => product.id === form.productId
  );

  const setField = (name, value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const openForm = () => {
    setError("");
    setSuccess("");
    setForm(initialForm);
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;
    setShowForm(false);
    setForm(initialForm);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!managerId) {
      setError("You must be logged in to record a movement.");
      return;
    }

    if (!form.productId) {
      setError("Please select a product.");
      return;
    }

    const quantity = Number(form.quantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setError("Enter a whole number of pieces greater than zero.");
      return;
    }

    if (!form.reason.trim()) {
      setError("Please provide a reason for this movement.");
      return;
    }

    if (!movementTypes.includes(form.type)) {
      setError("Select a valid movement type.");
      return;
    }

    setSaving(true);

    try {
      const productRef = doc(db, "products", form.productId);
      const movementRef = doc(collection(db, "stockMovements"));

      await runTransaction(db, async (transaction) => {
        const productSnapshot = await transaction.get(productRef);

        if (!productSnapshot.exists()) {
          throw new Error("This product no longer exists.");
        }

        const product = productSnapshot.data();

        if (product.managerId !== managerId) {
          throw new Error("You are not allowed to update this product.");
        }

        const previousQuantity = Number(product.quantity || 0);

        let newQuantity = previousQuantity;

        if (form.type === "Stock In") {
          newQuantity = previousQuantity + quantity;
        }

        if (form.type === "Sale" || form.type === "Stock Out") {
          newQuantity = previousQuantity - quantity;
        }

        if (form.type === "Adjustment") {
          // For adjustments, quantity is the actual physical count.
          newQuantity = quantity;
        }

        if (newQuantity < 0) {
          throw new Error(
            `Insufficient stock. Available quantity: ${previousQuantity} pieces.`
          );
        }

        const quantityChanged =
          newQuantity !== previousQuantity;

        if (!quantityChanged) {
          throw new Error(
            "The entered adjustment matches the current stock. No change is needed."
          );
        }

        const movementQuantity = Math.abs(
          newQuantity - previousQuantity
        );

        transaction.update(productRef, {
          quantity: newQuantity,
          updatedAt: serverTimestamp(),
        });

        transaction.set(movementRef, {
          productId: form.productId,
          productName: product.name || "Unnamed product",
          sku: product.sku || "",
          companyName: product.companyName || "",
          type: form.type,
          quantity: movementQuantity,
          previousQuantity,
          newQuantity,
          reason: form.reason.trim(),
          reference: form.reference.trim(),
          managerId,
          recordedBy: auth.currentUser?.email || managerId,
          createdAt: serverTimestamp(),
        });
      });

      setSuccess("Stock movement recorded and product quantity updated.");
      setShowForm(false);
      setForm(initialForm);
    } catch (err) {
      console.error("Stock movement error:", err);
      setError(err.message || "Could not save the stock movement.");
    } finally {
      setSaving(false);
    }
  };

  const filteredMovements = useMemo(() => {
    return movements.filter((movement) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        (movement.productName || "").toLowerCase().includes(searchText) ||
        (movement.sku || "").toLowerCase().includes(searchText) ||
        (movement.reason || "").toLowerCase().includes(searchText) ||
        (movement.reference || "").toLowerCase().includes(searchText);

      const matchesType =
        typeFilter === "All" || movement.type === typeFilter;

      return matchesSearch && matchesType;
    });
  }, [movements, search, typeFilter]);

  const totalStockIn = movements
    .filter((item) => item.type === "Stock In")
    .reduce((total, item) => total + Number(item.quantity || 0), 0);

  const totalSales = movements
    .filter((item) => item.type === "Sale")
    .reduce((total, item) => total + Number(item.quantity || 0), 0);

  const totalStockOut = movements
    .filter((item) => item.type === "Stock Out")
    .reduce((total, item) => total + Number(item.quantity || 0), 0);

  const totalPieces = products.reduce(
    (total, product) => total + Number(product.quantity || 0),
    0
  );

  const typeStyle = (type) => {
    switch (type) {
      case "Stock In":
        return "bg-green-100 text-green-700";
      case "Sale":
        return "bg-blue-100 text-blue-700";
      case "Stock Out":
        return "bg-red-100 text-red-700";
      case "Adjustment":
        return "bg-amber-100 text-amber-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  const movementIcon = (type) => {
    if (type === "Stock In") return <ArrowDownToLine size={17} />;
    if (type === "Sale") return <ArrowUpFromLine size={17} />;
    if (type === "Stock Out") return <XCircle size={17} />;
    return <RefreshCw size={17} />;
  };

  return (
    <div className="min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-4">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#7135A0]">
            Inventory Management
          </p>

          <h1 className="text-xl font-bold text-[#321047] sm:text-2xl">
            Stock Movements
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Track stock received, sold, removed and adjusted.
          </p>
        </div>

        <button
          onClick={openForm}
          disabled={products.length === 0}
          className="flex items-center gap-2 rounded-lg bg-[#7135A0] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#321047] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={18} />
          Record Movement
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle size={18} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle size={18} />
          <span className="flex-1">{success}</span>
          <button onClick={() => setSuccess("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {/* Summary cards */}
      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <SummaryCard
          title="Current Stock"
          value={`${totalPieces.toLocaleString("en-KE")} pcs`}
          icon={<Boxes size={19} />}
          color="purple"
        />

        <SummaryCard
          title="Stock Received"
          value={`${totalStockIn.toLocaleString("en-KE")} pcs`}
          icon={<ArrowDownToLine size={19} />}
          color="green"
        />

        <SummaryCard
          title="Items Sold"
          value={`${totalSales.toLocaleString("en-KE")} pcs`}
          icon={<ArrowUpFromLine size={19} />}
          color="blue"
        />

        <SummaryCard
          title="Stock Removed"
          value={`${totalStockOut.toLocaleString("en-KE")} pcs`}
          icon={<XCircle size={19} />}
          color="red"
        />
      </div>

      {/* Empty products warning */}
      {!loading && products.length === 0 && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 text-amber-600" size={21} />

            <div>
              <h3 className="font-semibold text-amber-900">
                No products registered yet
              </h3>

              <p className="mt-1 text-sm text-amber-800">
                Register your products on the Products page before recording
                stock movements.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Movement history */}
      <div className="min-w-0 overflow-hidden rounded-xl border border-purple-100 bg-white shadow-sm">
        <div className="border-b border-gray-100 p-3 sm:p-4">
          <div className="mb-4 flex items-center gap-2">
            <History className="text-[#7135A0]" size={20} />
            <h2 className="font-bold text-[#321047]">
              Movement History
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search product, SKU or reason..."
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#7135A0]"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#7135A0]"
            >
              <option value="All">All movement types</option>
              {movementTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500">
            <Loader2 className="animate-spin" size={20} />
            Loading stock movements...
          </div>
        ) : filteredMovements.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="mb-3 rounded-full bg-purple-50 p-4">
              <Package size={30} className="text-[#7135A0]" />
            </div>

            <h3 className="font-semibold text-[#321047]">
              No stock movements found
            </h3>

            <p className="mt-1 max-w-sm text-sm text-gray-500">
              Your stock movement records will appear here after you record
              your first transaction.
            </p>
          </div>
        ) : (
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Movement</th>
                  <th className="px-4 py-3">Quantity</th>
                  <th className="px-4 py-3">Previous</th>
                  <th className="px-4 py-3">New Stock</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Recorded By</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredMovements.map((movement) => (
                  <tr key={movement.id} className="hover:bg-purple-50/40">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">
                      {formatDate(movement.createdAt)}
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#321047]">
                        {movement.productName}
                      </p>

                      <p className="text-xs text-gray-500">
                        {movement.sku || "No SKU"}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${typeStyle(movement.type)}`}
                      >
                        {movementIcon(movement.type)}
                        {movement.type}
                      </span>
                    </td>

                    <td className="px-4 py-3 font-semibold text-gray-800">
                      {Number(movement.quantity || 0).toLocaleString("en-KE")} pcs
                    </td>

                    <td className="px-4 py-3 text-gray-600">
                      {movement.previousQuantity}
                    </td>

                    <td className="px-4 py-3 font-semibold text-[#321047]">
                      {movement.newQuantity}
                    </td>

                    <td className="max-w-[200px] px-4 py-3 text-gray-600">
                      <p>{movement.reason}</p>
                      {movement.reference && (
                        <p className="mt-1 text-xs text-gray-400">
                          Ref: {movement.reference}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3 text-xs text-gray-500">
                      {movement.recordedBy || "Manager"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
          Showing {filteredMovements.length} of {movements.length} movement records
        </div>
      </div>

      {/* Record movement modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3">
          <div className="my-auto w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-4">
              <div>
                <h2 className="text-lg font-bold text-[#321047]">
                  Record Stock Movement
                </h2>

                <p className="text-xs text-gray-500">
                  Update an existing product's stock.
                </p>
              </div>

              <button
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-4">
              <FormField label="Select Product">
                <select
                  required
                  value={form.productId}
                  onChange={(event) =>
                    setField("productId", event.target.value)
                  }
                  className="stock-input"
                >
                  <option value="">Choose a product</option>

                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} — {product.quantity || 0} pieces
                    </option>
                  ))}
                </select>
              </FormField>

              {selectedProduct && (
                <div className="rounded-lg bg-purple-50 p-3 text-sm">
                  <p className="font-semibold text-[#321047]">
                    {selectedProduct.name}
                  </p>

                  <p className="mt-1 text-gray-600">
                    Current stock:{" "}
                    <strong>
                      {Number(selectedProduct.quantity || 0)} pieces
                    </strong>
                  </p>

                  {selectedProduct.sku && (
                    <p className="text-xs text-gray-500">
                      SKU: {selectedProduct.sku}
                    </p>
                  )}
                </div>
              )}

              <FormField label="Movement Type">
                <select
                  required
                  value={form.type}
                  onChange={(event) => setField("type", event.target.value)}
                  className="stock-input"
                >
                  {movementTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                label={
                  form.type === "Adjustment"
                    ? "Actual Physical Stock Count (pieces)"
                    : "Number of Pieces"
                }
              >
                <input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={form.quantity}
                  onChange={(event) =>
                    setField("quantity", event.target.value)
                  }
                  placeholder={
                    form.type === "Adjustment"
                      ? "Enter the actual stock count"
                      : "Enter number of pieces"
                  }
                  className="stock-input"
                />
              </FormField>

              {selectedProduct && form.quantity && (
                <div className="rounded-lg border border-purple-100 p-3 text-sm">
                  <p className="mb-1 text-gray-500">Stock preview</p>

                  <div className="flex justify-between">
                    <span>Current stock</span>
                    <strong>{Number(selectedProduct.quantity || 0)}</strong>
                  </div>

                  <div className="flex justify-between">
                    <span>
                      {form.type === "Stock In"
                        ? "Stock received"
                        : form.type === "Adjustment"
                        ? "Physical count"
                        : "Stock removed"}
                    </span>
                    <strong>{Number(form.quantity || 0)}</strong>
                  </div>

                  <div className="mt-2 flex justify-between border-t pt-2 text-[#7135A0]">
                    <span className="font-semibold">New stock</span>
                    <strong>
                      {form.type === "Stock In"
                        ? Number(selectedProduct.quantity || 0) +
                          Number(form.quantity || 0)
                        : form.type === "Adjustment"
                        ? Number(form.quantity || 0)
                        : Number(selectedProduct.quantity || 0) -
                          Number(form.quantity || 0)}
                    </strong>
                  </div>
                </div>
              )}

              <FormField label="Reason / Description">
                <textarea
                  required
                  rows="3"
                  value={form.reason}
                  onChange={(event) => setField("reason", event.target.value)}
                  placeholder={
                    form.type === "Stock In"
                      ? "e.g. New supplier delivery"
                      : form.type === "Sale"
                      ? "e.g. Customer purchase"
                      : form.type === "Stock Out"
                      ? "e.g. Damaged or expired products"
                      : "e.g. Physical stock count correction"
                  }
                  className="stock-input resize-none"
                />
              </FormField>

              <FormField label="Reference Number (Optional)">
                <input
                  type="text"
                  value={form.reference}
                  onChange={(event) =>
                    setField("reference", event.target.value)
                  }
                  placeholder="e.g. Receipt or invoice number"
                  className="stock-input"
                />
              </FormField>

              <div className="flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || products.length === 0}
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#7135A0] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#321047] disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={17} />
                      Save Movement
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        .stock-input {
          width: 100%;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 10px 12px;
          font-size: 14px;
          outline: none;
          background: white;
        }

        .stock-input:focus {
          border-color: #7135A0;
          box-shadow: 0 0 0 2px rgba(113, 53, 160, 0.08);
        }
      `}</style>
    </div>
  );
}

function SummaryCard({ title, value, icon, color }) {
  const colors = {
    purple: "bg-purple-100 text-purple-700",
    green: "bg-green-100 text-green-700",
    blue: "bg-blue-100 text-blue-700",
    red: "bg-red-100 text-red-700",
  };

  return (
    <div className="min-w-0 rounded-xl border border-purple-100 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-medium text-gray-500">
          {title}
        </p>

        <div className={`rounded-lg p-2 ${colors[color]}`}>
          {icon}
        </div>
      </div>

      <p className="mt-2 break-words text-lg font-bold text-[#321047] sm:text-xl">
        {value}
      </p>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-gray-700">
        {label}
      </label>
      {children}
    </div>
  );
}

export default StockMovements;
