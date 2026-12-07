
import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from "firebase/firestore";

import { auth, db } from "../firebase";

import {
  Package,
  Plus,
  Search,
  Pencil,
  Trash2,
  AlertTriangle,
  CheckCircle,
  XCircle,
  X,
  Image as ImageIcon,
  Download,
  Boxes,
  DollarSign,
  RefreshCw,
  Save,
  Building2,
  Truck,
} from "lucide-react";

const initialForm = {
  companyName: "",
  name: "",
  sku: "",
  category: "",
  quantity: "",
  productSize: "",
  productSizeUnit: "ml",
  supplier: "",
  buyingPrice: "",
  sellingPrice: "",
  reorderLevel: "5",
  imageUrl: "",
};

const sizeUnits = ["ml", "litres", "grams", "kg"];

function money(value) {
  return `KSh ${Number(value || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function numberFormat(value) {
  return Number(value || 0).toLocaleString("en-KE", {
    maximumFractionDigits: 2,
  });
}

function getStockStatus(product) {
  const quantity = Number(product.quantity || 0);
  const reorderLevel = Number(product.reorderLevel || 0);

  if (quantity <= 0) return "Out of Stock";
  if (quantity <= reorderLevel) return "Low Stock";
  return "In Stock";
}

function csvValue(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function Products() {
  const managerId = auth.currentUser?.uid;

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(initialForm);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  // -----------------------------------------
  // LOAD MANAGER'S PRODUCTS
  // -----------------------------------------

  useEffect(() => {
    if (!managerId) {
      setLoading(false);
      setError("Please sign in again to manage your products.");
      return;
    }

    setLoading(true);

    const productsQuery = query(
      collection(db, "products"),
      where("managerId", "==", managerId)
    );

    const unsubscribe = onSnapshot(
      productsQuery,
      (snapshot) => {
        const list = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        setProducts(list);
        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Products loading error:", err);
        setError(
          "Unable to load products. Check your internet connection and Firestore rules."
        );
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [managerId]);

  // -----------------------------------------
  // FORM HANDLING
  // -----------------------------------------

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function openAddForm() {
    setEditingProduct(null);
    setForm(initialForm);
    setError("");
    setShowForm(true);
  }

  function openEditForm(product) {
    setEditingProduct(product);

    setForm({
      companyName: product.companyName || "",
      name: product.name || "",
      sku: product.sku || "",
      category: product.category || "",
      quantity: String(product.quantity ?? ""),
      productSize: String(product.productSize ?? ""),
      productSizeUnit: product.productSizeUnit || "ml",
      supplier: product.supplier || "",
      buyingPrice: String(product.buyingPrice ?? ""),
      sellingPrice: String(product.sellingPrice ?? ""),
      reorderLevel: String(product.reorderLevel ?? "5"),
      imageUrl: product.imageUrl || "",
    });

    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingProduct(null);
    setForm(initialForm);
  }

  // -----------------------------------------
  // ADD AND EDIT PRODUCTS
  // -----------------------------------------

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!managerId) {
      setError("Please sign in again.");
      return;
    }

    const quantity = Number(form.quantity);
    const buyingPrice = Number(form.buyingPrice);
    const sellingPrice = Number(form.sellingPrice);
    const reorderLevel = Number(form.reorderLevel);
    const productSize = form.productSize.trim() === ""
      ? null
      : Number(form.productSize);

    if (
      !form.companyName.trim() ||
      !form.name.trim() ||
      !form.category.trim() ||
      !form.supplier.trim()
    ) {
      setError(
        "Company name, product name, category and supplier are required."
      );
      return;
    }

    if (
      !Number.isFinite(quantity) ||
      !Number.isFinite(buyingPrice) ||
      !Number.isFinite(sellingPrice) ||
      !Number.isFinite(reorderLevel) ||
      (productSize !== null && !Number.isFinite(productSize))
    ) {
      setError("Please enter valid numbers in the quantity and price fields.");
      return;
    }

    if (
      quantity < 0 ||
      buyingPrice < 0 ||
      sellingPrice < 0 ||
      reorderLevel < 0 ||
      (productSize !== null && productSize <= 0)
    ) {
      setError("Quantities and prices cannot be negative. Product size must be positive.");
      return;
    }

    if (form.sku.trim()) {
      const duplicate = products.find(
        (product) =>
          product.sku?.trim().toLowerCase() ===
            form.sku.trim().toLowerCase() &&
          product.id !== editingProduct?.id
      );

      if (duplicate) {
        setError("This product code is already registered.");
        return;
      }
    }

    const productData = {
      companyName: form.companyName.trim(),
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category.trim(),

      // Stock is always tracked as individual pieces.
      quantity,
      stockUnit: "pieces",

      // Size of one individual product/container.
      productSize,
      productSizeUnit: form.productSizeUnit,

      supplier: form.supplier.trim(),
      buyingPrice,
      sellingPrice,
      reorderLevel,

      imageUrl: form.imageUrl.trim(),
      managerId,
      updatedAt: new Date(),
    };

    setSaving(true);

    try {
      if (editingProduct) {
        await updateDoc(
          doc(db, "products", editingProduct.id),
          productData
        );

        setSuccess("Product updated successfully.");
      } else {
        await addDoc(collection(db, "products"), {
          ...productData,
          createdAt: new Date(),
        });

        setSuccess("Product registered successfully.");
      }

      closeForm();
    } catch (err) {
      console.error("Product saving error:", err);
      setError("Unable to save product. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // -----------------------------------------
  // DELETE PRODUCT
  // -----------------------------------------

  async function handleDelete(product) {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete ${product.name}?\n\nOnly delete products entered by mistake or products that have no related sales or stock movement records.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await deleteDoc(doc(db, "products", product.id));
      setSuccess(`${product.name} deleted successfully.`);
    } catch (err) {
      console.error("Product deletion error:", err);
      setError("Unable to delete product. Please try again.");
    }
  }

  // -----------------------------------------
  // CATEGORIES
  // -----------------------------------------

  const categories = useMemo(() => {
    return [
      ...new Set(
        products
          .map((product) => product.category)
          .filter(Boolean)
      ),
    ].sort();
  }, [products]);

  // -----------------------------------------
  // SEARCH AND FILTERS
  // -----------------------------------------

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const searchText = [
        product.companyName,
        product.name,
        product.sku,
        product.category,
        product.supplier,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchText.includes(
        search.toLowerCase()
      );

      const matchesCategory =
        categoryFilter === "All" ||
        product.category === categoryFilter;

      const matchesStatus =
        statusFilter === "All" ||
        getStockStatus(product) === statusFilter;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStatus
      );
    });
  }, [products, search, categoryFilter, statusFilter]);

  // -----------------------------------------
  // SUMMARY FIGURES
  // -----------------------------------------

  const totalProducts = products.length;

  const inStock = products.filter(
    (product) => getStockStatus(product) === "In Stock"
  ).length;

  const lowStock = products.filter(
    (product) => getStockStatus(product) === "Low Stock"
  ).length;

  const outOfStock = products.filter(
    (product) => getStockStatus(product) === "Out of Stock"
  ).length;

  const totalPieces = products.reduce(
    (total, product) =>
      total + Number(product.quantity || 0),
    0
  );

  const inventoryValue = products.reduce(
    (total, product) =>
      total +
      Number(product.buyingPrice || 0) *
        Number(product.quantity || 0),
    0
  );

  // -----------------------------------------
  // EXPORT CSV
  // -----------------------------------------

  function exportCSV() {
    if (!filteredProducts.length) {
      setError("There are no products to export.");
      return;
    }

    const headers = [
      "Company Name",
      "Product Name",
      "Product Code",
      "Category",
      "Quantity (Pieces)",
      "Size Per Piece",
      "Supplier",
      "Buying Price Per Piece",
      "Selling Price Per Piece",
      "Expected Profit Per Piece",
      "Reorder Level (Pieces)",
      "Stock Status",
    ];

    const rows = filteredProducts.map((product) => [
      product.companyName,
      product.name,
      product.sku,
      product.category,
      product.quantity,
      product.productSize
        ? `${product.productSize} ${product.productSizeUnit}`
        : "",
      product.supplier,
      product.buyingPrice,
      product.sellingPrice,
      Number(product.sellingPrice || 0) -
        Number(product.buyingPrice || 0),
      product.reorderLevel,
      getStockStatus(product),
    ]);

    const csv = [
      headers.map(csvValue).join(","),
      ...rows.map((row) => row.map(csvValue).join(",")),
    ].join("\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "havens-beauty-hub-products.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  // -----------------------------------------
  // STOCK STATUS
  // -----------------------------------------

  function StockBadge({ product }) {
    const status = getStockStatus(product);

    const styles = {
      "In Stock": "bg-purple-100 text-purple-800",
      "Low Stock": "bg-amber-100 text-amber-800",
      "Out of Stock": "bg-red-100 text-red-700",
    };

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}
      >
        {status === "In Stock" && <CheckCircle size={13} />}
        {status === "Low Stock" && <AlertTriangle size={13} />}
        {status === "Out of Stock" && <XCircle size={13} />}
        {status}
      </span>
    );
  }

  // -----------------------------------------
  // PAGE CONTENT
  // -----------------------------------------

  return (
    <div className="min-h-screen bg-[#F5F3FC] p-4 md:p-6 lg:p-8">

      {/* HEADER */}

      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        
        <div>
  <p className="mb-1 text-sm font-medium text-[#8B65A5]">
            Managers Workspace
          </p>
          <h1 className="text-2xl font-bold text-[#321047] sm:text-3xl">
            Products
          </h1>

        </div>

        <button
          onClick={openAddForm}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#321047] px-5 py-3 font-semibold text-white transition hover:bg-[#7135A0]"
        >
          <Plus size={19} />
          Add New Product
        </button>
      </div>

      {/* NOTIFICATIONS */}

      {error && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-purple-200 bg-purple-50 p-4 text-sm text-purple-800">
          <span>{success}</span>
          <button onClick={() => setSuccess("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <SummaryCard
          title="Total Products"
          value={totalProducts}
          subtitle="Registered product types"
          icon={<Package size={23} />}
        />

        <SummaryCard
          title="Total Pieces"
          value={numberFormat(totalPieces)}
          subtitle="Individual items in stock"
          icon={<Boxes size={23} />}
        />

        <SummaryCard
          title="Low Stock"
          value={lowStock}
          subtitle="Products needing replenishment"
          icon={<AlertTriangle size={23} />}
        />

        <SummaryCard
          title="Out of Stock"
          value={outOfStock}
          subtitle="Products with zero quantity"
          icon={<XCircle size={23} />}
        />

      </div>

      {/* FINANCIAL SUMMARY */}

      <div className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-2">

        <div className="rounded-2xl border border-purple-100 bg-white p-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-purple-100 p-3 text-[#7135A0]">
              <DollarSign size={23} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Inventory Cost Value
              </p>
              <h2 className="text-xl font-bold text-[#321047]">
                {money(inventoryValue)}
              </h2>
            </div>
          </div>

          <p className="mt-3 text-xs text-gray-400">
            Buying price multiplied by the number of pieces currently in stock.
          </p>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-100 p-3 text-amber-700">
              <CheckCircle size={23} />
            </div>

            <div>
              <p className="text-sm text-gray-500">
                Products In Stock
              </p>
              <h2 className="text-xl font-bold text-[#321047]">
                {inStock}
              </h2>
            </div>
          </div>

          <p className="mt-3 text-xs text-gray-400">
            Products with quantities above their reorder levels.
          </p>
        </div>

      </div>

      {/* STOCK ALERTS */}

      {(lowStock > 0 || outOfStock > 0) && (
        <div className="mb-8 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="mb-3 flex items-center gap-2 font-bold text-amber-800">
            <AlertTriangle size={20} />
            Stock Alerts
          </div>

          <div className="flex flex-wrap gap-3 text-sm">
            {lowStock > 0 && (
              <span className="rounded-lg bg-white px-3 py-2 text-amber-800">
                {lowStock} product(s) running low
              </span>
            )}

            {outOfStock > 0 && (
              <span className="rounded-lg bg-white px-3 py-2 text-red-700">
                {outOfStock} product(s) out of stock
              </span>
            )}
          </div>
        </div>
      )}

      {/* PRODUCT TABLE */}

      <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">

        <div className="border-b border-purple-100 p-5">

          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#321047]">
                Product Register
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                All your registered products appear here.
              </p>
            </div>

            <button
              onClick={exportCSV}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#7135A0] px-4 py-2.5 text-sm font-semibold text-[#7135A0] hover:bg-purple-50"
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>

          {/* SEARCH AND FILTERS */}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">

            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product, code or supplier..."
                className="product-input pl-10"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="product-input"
            >
              <option value="All">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="product-input"
            >
              <option value="All">All Stock Status</option>
              <option value="In Stock">In Stock</option>
              <option value="Low Stock">Low Stock</option>
              <option value="Out of Stock">Out of Stock</option>
            </select>

          </div>

          <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
            <span>
              Showing {filteredProducts.length} product(s)
            </span>

            <button
              onClick={() => {
                setSearch("");
                setCategoryFilter("All");
                setStatusFilter("All");
              }}
              className="flex items-center gap-1 text-[#7135A0] hover:underline"
            >
              <RefreshCw size={13} />
              Reset filters
            </button>
          </div>

        </div>

        {/* TABLE CONTENT */}

        {loading ? (
          <div className="flex items-center justify-center gap-3 p-12 text-[#7135A0]">
            <RefreshCw size={20} className="animate-spin" />
            Loading products...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-purple-50 text-[#7135A0]">
              <Package size={30} />
            </div>

            <h3 className="font-semibold text-[#321047]">
              No products found
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              {products.length === 0
                ? "Start by registering your first product."
                : "Try changing your search or filters."}
            </p>

            {products.length === 0 && (
              <button
                onClick={openAddForm}
                className="mt-5 rounded-xl bg-[#321047] px-5 py-3 text-sm font-semibold text-white hover:bg-[#7135A0]"
              >
                Add Your First Product
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">

            <table className="w-full min-w-[1250px] text-left text-sm">

              <thead className="bg-[#F5EFF9] text-xs uppercase tracking-wide text-[#321047]">
                <tr>
                  <th className="px-5 py-4">Product</th>
                  <th className="px-5 py-4">Product Code</th>
                  <th className="px-5 py-4">Category</th>
                  <th className="px-5 py-4">Quantity</th>
                  <th className="px-5 py-4">Supplier</th>
                  <th className="px-5 py-4">Buying Price</th>
                  <th className="px-5 py-4">Selling Price</th>
                  <th className="px-5 py-4">Profit / Piece</th>
                  <th className="px-5 py-4">Stock Status</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-purple-50">

                {filteredProducts.map((product) => {
                  const profit =
                    Number(product.sellingPrice || 0) -
                    Number(product.buyingPrice || 0);

                  return (
                    <tr
                      key={product.id}
                      className="transition hover:bg-[#FAF7FC]"
                    >

                      {/* PRODUCT NAME AND COMPANY */}

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">

                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-purple-50 text-[#7135A0]">
                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <Package size={21} />
                            )}
                          </div>

                          <div>
                            <p className="font-semibold text-[#321047]">
                              {product.name}
                            </p>

                            <p className="text-xs text-gray-500">
                              {product.companyName}
                            </p>
                          </div>

                        </div>
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {product.sku || "-"}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {product.category}
                      </td>

                      {/* QUANTITY IS COUNTED IN PIECES */}

                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#321047]">
                          {numberFormat(product.quantity)} pcs
                        </p>

                        {product.productSize && (
                          <p className="mt-1 text-xs text-gray-500">
                            {numberFormat(product.productSize)}{" "}
                            {product.productSizeUnit} each
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {product.supplier || "-"}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {money(product.buyingPrice)}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {money(product.sellingPrice)}
                      </td>

                      <td className={`px-5 py-4 font-semibold ${
                        profit >= 0 ? "text-green-700" : "text-red-600"
                      }`}>
                        {money(profit)}
                      </td>

                      <td className="px-5 py-4">
                        <StockBadge product={product} />
                      </td>

                      {/* EDIT AND DELETE */}

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">

                          <button
                            onClick={() => openEditForm(product)}
                            title="Edit product"
                            className="rounded-lg bg-purple-50 p-2 text-[#7135A0] hover:bg-purple-100"
                          >
                            <Pencil size={15} /> 
                          </button>

                          <button
                            onClick={() => handleDelete(product)}
                            title="Delete product"
                            className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100"
                          >
                            <Trash2 size={16} />
                          </button>

                        </div>
                      </td>

                    </tr>
                  );
                })}

              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* ADD / EDIT PRODUCT MODAL */}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">

          <div className="my-auto w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">

            <div className="flex items-center justify-between bg-[#321047] px-6 py-5 text-white">
              <div>
                <h2 className="text-xl font-bold">
                  {editingProduct ? "Edit Product" : "Register New Product"}
                </h2>

                <p className="mt-1 text-xs text-purple-200">
                  Enter the details of your product.
                </p>
              </div>

              <button
                onClick={closeForm}
                className="rounded-lg p-2 hover:bg-white/10"
              >
                <X size={21} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="max-h-[75vh] space-y-6 overflow-y-auto p-6"
            >

              {error && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              {/* PRODUCT DETAILS */}

              <section>
                <h3 className="mb-4 flex items-center gap-2 font-bold text-[#321047]">
                  <Building2 size={18} />
                  Product Details
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <FormField
                    label="Company Name"
                    name="companyName"
                    value={form.companyName}
                    onChange={handleChange}
                    placeholder="e.g. Bamsi"
                    required
                  />

                  <FormField
                    label="Product Name"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="e.g. Shampoo"
                    required
                  />

                  <FormField
                    label="Product Code / SKU"
                    name="sku"
                    value={form.sku}
                    onChange={handleChange}
                    placeholder="e.g. BAM-001"
                  />

                  <FormField
                    label="Category"
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    placeholder="e.g. Haircare"
                    required
                  />

                  <FormField
                    label="Supplier Name"
                    name="supplier"
                    value={form.supplier}
                    onChange={handleChange}
                    placeholder="e.g. ABC Suppliers"
                    required
                  />

                </div>
              </section>

              <div className="border-t border-purple-100" />

              {/* QUANTITY AND SIZE */}

              <section>
                <h3 className="mb-4 flex items-center gap-2 font-bold text-[#321047]">
                  <Boxes size={18} />
                  Stock Quantity and Product Size
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <FormField
                    label="Number of Pieces"
                    name="quantity"
                    type="number"
                    min="0"
                    step="1"
                    value={form.quantity}
                    onChange={handleChange}
                    placeholder="e.g. 10"
                    required
                  />

                  <FormField
                    label="Size of Each Product"
                    name="productSize"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.productSize}
                    onChange={handleChange}
                    placeholder="e.g. 250"
                  />

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Product Size Unit
                    </label>

                    <select
                      name="productSizeUnit"
                      value={form.productSizeUnit}
                      onChange={handleChange}
                      className="product-input"
                    >
                      {sizeUnits.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </div>

                  <FormField
                    label="Minimum Stock Alert (Pieces)"
                    name="reorderLevel"
                    type="number"
                    min="0"
                    step="1"
                    value={form.reorderLevel}
                    onChange={handleChange}
                    placeholder="e.g. 5"
                    required
                  />

                </div>

                <div className="mt-3 rounded-xl bg-purple-50 p-3 text-xs text-[#7135A0]">
                  Stock is always counted in individual pieces. For example,
                  10 bottles of 250 ml shampoo are recorded as 10 pieces,
                  with each piece containing 250 ml.
                </div>
              </section>

              <div className="border-t border-purple-100" />

              {/* PRICES */}

              <section>
                <h3 className="mb-4 flex items-center gap-2 font-bold text-[#321047]">
                  <DollarSign size={18} />
                  Product Prices
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <FormField
                    label="Buying Price Per Piece (KSh)"
                    name="buyingPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.buyingPrice}
                    onChange={handleChange}
                    placeholder="e.g. 300"
                    required
                  />

                  <FormField
                    label="Selling Price Per Piece (KSh)"
                    name="sellingPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.sellingPrice}
                    onChange={handleChange}
                    placeholder="e.g. 450"
                    required
                  />

                </div>

                <div className="mt-4 rounded-xl bg-purple-50 p-4">
                  <p className="text-sm text-[#7135A0]">
                    Expected Profit Per Piece
                  </p>

                  <h3 className="mt-1 text-2xl font-bold text-[#321047]">
                    {money(
                      Number(form.sellingPrice || 0) -
                      Number(form.buyingPrice || 0)
                    )}
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Selling price minus buying price.
                  </p>
                </div>
              </section>

              <div className="border-t border-purple-100" />

              {/* IMAGE */}

              <section>
                <h3 className="mb-4 flex items-center gap-2 font-bold text-[#321047]">
                  <ImageIcon size={18} />
                  Product Image
                </h3>

                <FormField
                  label="Image URL (Optional)"
                  name="imageUrl"
                  type="url"
                  value={form.imageUrl}
                  onChange={handleChange}
                  placeholder="https://example.com/product.jpg"
                />

                <p className="mt-2 text-xs text-gray-500">
                  Paste a publicly accessible image URL. This form does not
                  upload files to Firebase Storage.
                </p>

                {form.imageUrl && (
                  <div className="mt-3 h-28 w-28 overflow-hidden rounded-xl border border-purple-100 bg-purple-50">
                    <img
                      src={form.imageUrl}
                      alt="Product preview"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  </div>
                )}
              </section>

              {/* FORM ACTIONS */}

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-purple-100 pt-5 sm:flex-row">

                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-xl border border-gray-200 px-5 py-3 font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#321047] px-6 py-3 font-semibold text-white hover:bg-[#7135A0] disabled:opacity-60"
                >
                  <Save size={18} />

                  {saving
                    ? "Saving..."
                    : editingProduct
                    ? "Save Changes"
                    : "Register Product"}
                </button>

              </div>

            </form>
          </div>
        </div>
      )}

      {/* INPUT STYLING */}

      <style>{`
        .product-input {
          width: 100%;
          padding: 12px;
          border: 1px solid #e9dff0;
          border-radius: 10px;
          outline: none;
          background: white;
          font-size: 14px;
          color: #321047;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .product-input:focus {
          border-color: #7135A0;
          box-shadow: 0 0 0 3px rgba(113, 53, 160, 0.1);
        }
      `}</style>

    </div>
  );
}

// -----------------------------------------
// SUMMARY CARD
// -----------------------------------------

function SummaryCard({ title, value, subtitle, icon }) {
  return (
    <div className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">
            {title}
          </p>

          <h2 className="mt-2 text-3xl font-bold text-[#321047]">
            {value}
          </h2>
        </div>

        <div className="rounded-xl bg-purple-100 p-3 text-[#7135A0]">
          {icon}
        </div>
      </div>

      <p className="mt-3 text-xs text-gray-400">
        {subtitle}
      </p>

    </div>
  );
}

// -----------------------------------------
// REUSABLE FORM FIELD
// -----------------------------------------

function FormField({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder,
  required = false,
  min,
  step,
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      <input
        className="product-input"
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        min={min}
        step={step}
      />
    </div>
  );
}

export default Products;
