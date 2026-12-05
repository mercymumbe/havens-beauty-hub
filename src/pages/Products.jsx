
import { useEffect, useMemo, useState } from "react";
import { auth, db } from "../firebase";
import {
  addDoc,
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

function Products() {
  const [products, setProducts] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    name: "",
    category: "",
    buyingPrice: "",
    sellingPrice: "",
    quantity: "",
    reorderLevel: "5",
  });

  // Fetch products belonging to the signed-in manager
  useEffect(() => {
    const managerId = auth.currentUser?.uid;

    if (!managerId) {
      setError("Please log in to view products.");
      setLoading(false);
      return;
    }

    const productsQuery = query(
      collection(db, "products"),
      where("managerId", "==", managerId)
    );

    const unsubscribe = onSnapshot(
      productsQuery,
      (snapshot) => {
        const productList = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        setProducts(productList);
        setLoading(false);
      },
      (err) => {
        console.error("Products error:", err);
        setError("Unable to load products. Check your Firestore permissions.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const lowStock = useMemo(
    () =>
      products.filter(
        (product) =>
          Number(product.quantity) > 0 &&
          Number(product.quantity) <= Number(product.reorderLevel)
      ).length,
    [products]
  );

  const outOfStock = useMemo(
    () =>
      products.filter(
        (product) => Number(product.quantity) === 0
      ).length,
    [products]
  );

  const totalProducts = products.length;

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();

    const managerId = auth.currentUser?.uid;

    if (!managerId) {
      setError("You must be logged in to add products.");
      return;
    }

    const buyingPrice = Number(form.buyingPrice);
    const sellingPrice = Number(form.sellingPrice);
    const quantity = Number(form.quantity);
    const reorderLevel = Number(form.reorderLevel);

    if (
      !form.name.trim() ||
      !form.category.trim() ||
      form.buyingPrice === "" ||
      form.sellingPrice === "" ||
      form.quantity === "" ||
      form.reorderLevel === ""
    ) {
      setError("Please fill in all product fields.");
      return;
    }

    if (
      !Number.isFinite(buyingPrice) ||
      !Number.isFinite(sellingPrice) ||
      !Number.isInteger(quantity) ||
      !Number.isInteger(reorderLevel) ||
      buyingPrice < 0 ||
      sellingPrice < 0 ||
      quantity < 0 ||
      reorderLevel < 0
    ) {
      setError("Enter valid prices and non-negative whole-number quantities.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await addDoc(collection(db, "products"), {
        name: form.name.trim(),
        category: form.category.trim(),
        buyingPrice,
        sellingPrice,
        quantity,
        reorderLevel,
        managerId,
        createdAt: new Date(),
      });

      setForm({
        name: "",
        category: "",
        buyingPrice: "",
        sellingPrice: "",
        quantity: "",
        reorderLevel: "5",
      });

      setShowForm(false);
      setSuccess("Product added successfully.");
    } catch (err) {
      console.error("Add product error:", err);
      setError("Unable to add product. Check your Firestore permissions.");
    } finally {
      setSaving(false);
    }
  };

  const getStockStatus = (product) => {
    const quantity = Number(product.quantity);
    const reorderLevel = Number(product.reorderLevel);

    if (quantity === 0) {
      return {
        label: "Out of stock",
        style: "bg-red-100 text-red-700",
      };
    }

    if (quantity <= reorderLevel) {
      return {
        label: "Low stock",
        style: "bg-amber-100 text-amber-700",
      };
    }

    return {
      label: "In stock",
      style: "bg-green-100 text-green-700",
    };
  };

  const formatMoney = (amount) =>
    `KSh ${Number(amount || 0).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="min-h-screen bg-gray-50 p-5 md:p-8">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Products
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage your store products and monitor stock levels.
            </p>
          </div>

          <button
            onClick={() => {
              setShowForm(!showForm);
              setError("");
              setSuccess("");
            }}
            className="rounded-lg bg-gray-900 px-5 py-3 text-sm font-semibold text-white hover:bg-gray-700"
          >
            {showForm ? "Close Form" : "+ Add Product"}
          </button>
        </div>

        {/* Notifications */}
        {error && (
          <div className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-lg bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        {/* Product Registration Form */}
        {showForm && (
          <form
            onSubmit={handleAddProduct}
            className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
          >
            <h2 className="mb-5 text-lg font-bold text-gray-900">
              Register New Product
            </h2>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Product Name
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Hair Shampoo"
                  className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-gray-900"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Category
                </label>
                <input
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  placeholder="e.g. Hair Care"
                  className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-gray-900"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Buying Price (KSh)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  name="buyingPrice"
                  value={form.buyingPrice}
                  onChange={handleChange}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-gray-900"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Selling Price (KSh)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  name="sellingPrice"
                  value={form.sellingPrice}
                  onChange={handleChange}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-gray-900"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Opening Stock Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  name="quantity"
                  value={form.quantity}
                  onChange={handleChange}
                  placeholder="Enter available units"
                  className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-gray-900"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Minimum Stock Level
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  name="reorderLevel"
                  value={form.reorderLevel}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-gray-900"
                  required
                />
              </div>

            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-gray-900 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Product"}
              </button>
            </div>
          </form>
        )}

        {/* Summary Cards */}
        <div className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Products</p>
            <h3 className="mt-2 text-3xl font-bold text-gray-900">
              {totalProducts}
            </h3>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Low Stock</p>
            <h3 className="mt-2 text-3xl font-bold text-amber-600">
              {lowStock}
            </h3>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Out of Stock</p>
            <h3 className="mt-2 text-3xl font-bold text-red-600">
              {outOfStock}
            </h3>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Stock Units</p>
            <h3 className="mt-2 text-3xl font-bold text-gray-900">
              {products.reduce(
                (total, product) => total + Number(product.quantity || 0),
                0
              )}
            </h3>
          </div>

        </div>

        {/* Products Table */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 p-5">
            <h2 className="font-bold text-gray-900">
              Store Products
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              All products registered in your store.
            </p>
          </div>

          {loading ? (
            <div className="p-10 text-center text-gray-500">
              Loading products...
            </div>
          ) : products.length === 0 ? (
            <div className="p-12 text-center">
              <h3 className="font-semibold text-gray-800">
                No products recorded yet
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                Start by adding the products available in your store.
              </p>
              <button
                onClick={() => setShowForm(true)}
                className="mt-5 rounded-lg bg-gray-900 px-5 py-3 text-sm font-semibold text-white"
              >
                + Add Your First Product
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-gray-50 text-gray-500">
                  <tr>
                    <th className="p-4">Product</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Buying Price</th>
                    <th className="p-4">Selling Price</th>
                    <th className="p-4">Quantity</th>
                    <th className="p-4">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {products.map((product) => {
                    const status = getStockStatus(product);

                    return (
                      <tr key={product.id} className="hover:bg-gray-50">
                        <td className="p-4 font-semibold text-gray-900">
                          {product.name}
                        </td>
                        <td className="p-4 text-gray-600">
                          {product.category}
                        </td>
                        <td className="p-4 text-gray-600">
                          {formatMoney(product.buyingPrice)}
                        </td>
                        <td className="p-4 text-gray-600">
                          {formatMoney(product.sellingPrice)}
                        </td>
                        <td className="p-4 font-semibold text-gray-900">
                          {product.quantity}
                        </td>
                        <td className="p-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.style}`}>
                            {status.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default Products;
