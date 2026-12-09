
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";

import { auth, db } from "../firebase";

import {
  Package,
  Search,
  AlertTriangle,
  XCircle,
  CheckCircle,
  Pencil,
  Eye,
  X,
  Loader2,
  RefreshCw,
  ArrowDownCircle,
  ArrowUpCircle,
} from "lucide-react";

// =====================================================
// CONFIGURATION
// =====================================================

const BUSINESS_ID = "havens-beauty-hub";

const money = (amount) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
};

const getTimestampMillis = (value) => {
  if (!value) return 0;

  const date = value?.toDate
    ? value.toDate()
    : new Date(value);

  return Number.isNaN(date.getTime())
    ? 0
    : date.getTime();
};

const getQuantity = (product) =>
  Number(product.stockQuantity ?? product.quantity ?? 0);

const getStockStatus = (product) => {
  const quantity = getQuantity(product);
  const reorderLevel = Number(product.reorderLevel || 0);

  if (quantity <= 0) {
    return {
      label: "Out of Stock",
      color: "bg-red-50 text-red-700 ring-1 ring-red-200",
    };
  }

  if (quantity <= reorderLevel) {
    return {
      label: "Low Stock",
      color: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    };
  }

  return {
    label: "In Stock",
    color: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  };
};

const getFirebaseError = (err, fallback) => {
  console.error(fallback, err);

  if (
    err.code === "permission-denied" ||
    err.code === "firestore/permission-denied"
  ) {
    return "Permission denied. Check that your account is active and that the document belongs to Havens Beauty Hub.";
  }

  if (err.code === "unavailable") {
    return "Unable to connect to Firebase. Check your internet connection.";
  }

  return err.message || fallback;
};

const emptyEditForm = {
  companyName: "",
  name: "",
  sellingPrice: "",
  unit: "pieces",
  packSize: "",
  packUnit: "g",
  variant: "",
  reorderLevel: "5",
  imageUrl: "",
};

// =====================================================
// PRODUCTS COMPONENT
// =====================================================

const Products = () => {
  const [userRole, setUserRole] = useState("");
  const [userUid, setUserUid] = useState("");
  const [userEmail, setUserEmail] = useState("");

  const [products, setProducts] = useState([]);

  // Purchase records used to retrieve buying prices.
  const [purchases, setPurchases] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [adjusting, setAdjusting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showEdit, setShowEdit] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showAdjustment, setShowAdjustment] = useState(false);

  const [editingProduct, setEditingProduct] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [editForm, setEditForm] = useState(emptyEditForm);

  const [adjustment, setAdjustment] = useState({
    type: "Stock Out",
    quantity: "",
    reason: "",
    notes: "",
  });

  const canManageProducts = ["admin", "manager"].includes(userRole);

  // ===================================================
  // IDENTIFY SIGNED-IN USER AND VERIFY PROFILE
  // ===================================================

  useEffect(() => {
    let cancelled = false;

    const resolveUser = async () => {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        if (!cancelled) {
          setError("Please sign in again to access inventory.");
          setLoading(false);
        }

        return;
      }

      try {
        const userRef = doc(db, "users", currentUser.uid);
        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {
          throw new Error("Your user profile was not found.");
        }

        const userData = userSnapshot.data();
        const role = String(userData.role || "").toLowerCase();

        if (
          userData.status !== "active" ||
          userData.active !== true
        ) {
          throw new Error(
            "Your account is not active. Please contact the administrator."
          );
        }

        if (userData.businessId !== BUSINESS_ID) {
          throw new Error(
            "Your account does not belong to Havens Beauty Hub."
          );
        }

        if (!["admin", "manager", "staff"].includes(role)) {
          throw new Error(
            "Your account does not have inventory access."
          );
        }

        if (!cancelled) {
          setUserUid(currentUser.uid);
          setUserEmail(currentUser.email || "");
          setUserRole(role);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            getFirebaseError(err, "Unable to verify your account.")
          );

          setLoading(false);
        }
      }
    };

    resolveUser();

    return () => {
      cancelled = true;
    };
  }, []);

  // ===================================================
  // PRODUCTS FIRESTORE LISTENER
  // ===================================================

  useEffect(() => {
    if (!userUid || !userRole) return;

    setLoading(true);

    const productsQuery = query(
      collection(db, "products"),
      where("businessId", "==", BUSINESS_ID)
    );

    const unsubscribe = onSnapshot(
      productsQuery,
      (snapshot) => {
        const productList = snapshot.docs
          .map((item) => ({
            id: item.id,
            ...item.data(),
          }))
          .filter((item) => item.archived !== true)
          .sort((a, b) =>
            (a.name || "").localeCompare(b.name || "")
          );

        setProducts(productList);
        setLoading(false);
        setError("");
      },
      (err) => {
        setError(
          getFirebaseError(err, "Unable to load products.")
        );

        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [userUid, userRole]);

  // ===================================================
  // PURCHASES FIRESTORE LISTENER
  // ADMIN AND MANAGER ONLY
  // ===================================================

  useEffect(() => {
    if (!userUid || !canManageProducts) {
      setPurchases([]);
      return;
    }

    const purchasesQuery = query(
      collection(db, "purchases"),
      where("businessId", "==", BUSINESS_ID)
    );

    const unsubscribe = onSnapshot(
      purchasesQuery,
      (snapshot) => {
        const purchaseList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        setPurchases(purchaseList);
      },
      (err) => {
        setError(
          getFirebaseError(
            err,
            "Unable to retrieve product buying prices."
          )
        );

        setPurchases([]);
      }
    );

    return () => unsubscribe();
  }, [userUid, canManageProducts]);

  // ===================================================
  // LATEST BUYING PRICE PER PRODUCT
  // ===================================================

  const latestBuyingCosts = useMemo(() => {
    const lookup = {};

    const receivedPurchases = purchases
      .filter(
        (purchase) =>
          String(purchase.status || "").toLowerCase() === "received"
      )
      .sort(
        (a, b) =>
          getTimestampMillis(
            b.receivedAt || b.createdAt
          ) -
          getTimestampMillis(
            a.receivedAt || a.createdAt
          )
      );

    receivedPurchases.forEach((purchase) => {
      const items = Array.isArray(purchase.items)
        ? purchase.items
        : [];

      items.forEach((item) => {
        const productId = item.productId;
        const buyingPrice = numberOrNull(item.unitCost);

        if (
          productId &&
          buyingPrice !== null &&
          lookup[productId] === undefined
        ) {
          lookup[productId] = buyingPrice;
        }
      });
    });

    return lookup;
  }, [purchases]);

  const getProductBuyingPrice = (product) => {
    return (
      latestBuyingCosts[product.id] ??
      numberOrNull(product.buyingPrice)
    );
  };

  // ===================================================
  // SUMMARY STATISTICS
  // ===================================================

  const stats = useMemo(() => {
    const totalProducts = products.length;

    const lowStock = products.filter(
      (product) =>
        getStockStatus(product).label === "Low Stock"
    ).length;

    const outOfStock = products.filter(
      (product) =>
        getStockStatus(product).label === "Out of Stock"
    ).length;

    return {
      totalProducts,
      lowStock,
      outOfStock,
    };
  }, [products]);

  // ===================================================
  // FILTER PRODUCTS
  // ===================================================

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const searchText = search.toLowerCase().trim();

      const matchesSearch =
        !searchText ||
        (product.name || "").toLowerCase().includes(searchText) ||
        (product.companyName || "").toLowerCase().includes(searchText) ||
        (product.variant || "").toLowerCase().includes(searchText);

      const status = getStockStatus(product);

      const matchesStatus =
        statusFilter === "All" ||
        status.label === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [products, search, statusFilter]);

  // ===================================================
  // PRODUCT DESCRIPTION
  // ===================================================

  const productDescription = (product) => {
    return product.variant
      ? `Variant: ${product.variant}`
      : "";
  };

  // ===================================================
  // PRODUCT DETAILS
  // ===================================================

  const openDetails = (product) => {
    setSelectedProduct(product);
    setShowDetails(true);
  };

  // ===================================================
  // EDIT PRODUCT
  // ===================================================

  const openEdit = (product) => {
    if (!canManageProducts) return;

    setEditingProduct(product);

    setEditForm({
      companyName: product.companyName || "",
      name: product.name || "",
      sellingPrice: product.sellingPrice ?? "",
      unit: product.unit || "pieces",
      packSize: product.packSize ?? "",
      packUnit: product.packUnit || "g",
      variant: product.variant || "",
      reorderLevel: product.reorderLevel ?? "5",
      imageUrl: product.imageUrl || "",
    });

    setShowEdit(true);
    setShowDetails(false);
    setError("");
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;

    setEditForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const closeEdit = () => {
    setShowEdit(false);
    setEditingProduct(null);
    setEditForm(emptyEditForm);
  };

  const saveProductDetails = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!canManageProducts) {
      setError(
        "Only Admin and Manager accounts can edit products."
      );

      return;
    }

    if (!editingProduct || !userUid) return;

    const name = editForm.name.trim();
    const sellingPrice = Number(editForm.sellingPrice);
    const reorderLevel = Number(editForm.reorderLevel);

    const packSize =
      editForm.packSize === ""
        ? null
        : Number(editForm.packSize);

    if (!name) {
      setError("Product name is required.");
      return;
    }

    if (
      editForm.sellingPrice === "" ||
      !Number.isFinite(sellingPrice) ||
      sellingPrice < 0
    ) {
      setError("Enter a valid selling price.");
      return;
    }

    if (
      editForm.reorderLevel === "" ||
      !Number.isInteger(reorderLevel) ||
      reorderLevel < 0
    ) {
      setError("Enter a valid whole-number reorder level.");
      return;
    }

    if (
      packSize !== null &&
      (!Number.isFinite(packSize) || packSize <= 0)
    ) {
      setError("Pack size must be greater than zero.");
      return;
    }

    setSaving(true);

    try {
      const productRef = doc(
        db,
        "products",
        editingProduct.id
      );

      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(productRef);

        if (!snapshot.exists()) {
          throw new Error("Product no longer exists.");
        }

        const existingProduct = snapshot.data();

        if (existingProduct.businessId !== BUSINESS_ID) {
          throw new Error(
            "This product belongs to another business."
          );
        }

        transaction.update(productRef, {
          businessId: BUSINESS_ID,
          companyName: editForm.companyName.trim(),
          name,
          sellingPrice,
          unit: editForm.unit,
          packSize,
          packUnit: packSize !== null ? editForm.packUnit : "",
          variant: editForm.variant.trim(),
          reorderLevel,
          imageUrl: editForm.imageUrl.trim(),
          updatedAt: serverTimestamp(),
        });
      });

      setSuccess("Product details updated successfully.");
      closeEdit();
    } catch (err) {
      setError(
        getFirebaseError(err, "Unable to update product.")
      );
    } finally {
      setSaving(false);
    }
  };

  // ===================================================
  // STOCK ADJUSTMENTS
  // ===================================================

  const openAdjustment = (product, type = "Stock Out") => {
    if (!canManageProducts) return;

    setSelectedProduct(product);

    setAdjustment({
      type,
      quantity: "",
      reason: "",
      notes: "",
    });

    setShowAdjustment(true);
    setShowDetails(false);
    setError("");
  };

  const handleAdjustment = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!canManageProducts) {
      setError(
        "Only Admin and Manager accounts can adjust stock."
      );

      return;
    }

    if (!selectedProduct || !userUid) return;

    const quantity = Number(adjustment.quantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setError("Enter a valid whole-number quantity.");
      return;
    }

    if (!adjustment.reason.trim()) {
      setError("Please select a reason.");
      return;
    }

    setAdjusting(true);

    try {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error(
          "Your session has expired. Please sign in again."
        );
      }

      const productRef = doc(
        db,
        "products",
        selectedProduct.id
      );

      const movementRef = doc(
        collection(db, "stockMovements")
      );

      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(productRef);

        if (!snapshot.exists()) {
          throw new Error("Product not found.");
        }

        const product = snapshot.data();

        if (product.businessId !== BUSINESS_ID) {
          throw new Error(
            "This product belongs to another business."
          );
        }

        const previousQuantity = getQuantity(product);

        const isStockIn = adjustment.type === "Stock In";

        const newQuantity = isStockIn
          ? previousQuantity + quantity
          : previousQuantity - quantity;

        if (newQuantity < 0) {
          throw new Error(
            `Insufficient stock. Available: ${previousQuantity}.`
          );
        }

        transaction.update(productRef, {
          stockQuantity: newQuantity,
          quantity: newQuantity,
          updatedAt: serverTimestamp(),
        });

        transaction.set(movementRef, {
          businessId: BUSINESS_ID,

          productId: selectedProduct.id,
          productName: product.name || "",
          sku: product.sku || "",
          companyName: product.companyName || "",

          packSize: product.packSize || null,
          packUnit: product.packUnit || "",
          variant: product.variant || "",

          type: adjustment.type,
          quantity,
          previousQuantity,
          newQuantity,

          reason: adjustment.reason,
          notes: adjustment.notes.trim(),

          reference: "MANUAL-ADJUSTMENT",

          managerId: userUid,
          recordedBy: currentUser.email || "",
          recordedByUid: userUid,
          recordedByRole: userRole,

          createdAt: serverTimestamp(),
        });
      });

      setSuccess(
        "Stock adjustment recorded successfully."
      );

      setShowAdjustment(false);
      setSelectedProduct(null);
    } catch (err) {
      setError(
        getFirebaseError(err, "Unable to adjust stock.")
      );
    } finally {
      setAdjusting(false);
    }
  };

  // ===================================================
  // LOADING
  // ===================================================

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#F5F3FC]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-[#6D28A8]" />

          <p className="text-sm font-medium text-gray-500">
            Loading inventory...
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // PAGE UI
  // ===================================================

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[#F5F3FC] p-4 md:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-[1600px] space-y-6">

        {/* HEADER */}

        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-[#32104F] md:text-3xl">
            Products & Inventory
          </h1>

          <p className="text-sm text-gray-500">
            Monitor your products, available stock and inventory levels.
          </p>
        </div>

        {/* ALERTS */}

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertTriangle
              size={19}
              className="mt-0.5 shrink-0"
            />

            <p className="flex-1">{error}</p>

            <button
              onClick={() => setError("")}
              className="rounded-lg p-1 transition hover:bg-red-100"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <CheckCircle
              size={19}
              className="mt-0.5 shrink-0"
            />

            <p className="flex-1">{success}</p>

            <button
              onClick={() => setSuccess("")}
              className="rounded-lg p-1 transition hover:bg-green-100"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* ROLE INFORMATION */}

        {!canManageProducts && (
          <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
            You have read-only inventory access. Contact an Admin or Manager if product details or stock need to be changed.
          </div>
        )}

        {/* SUMMARY CARDS */}

        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-3">

          <SummaryCard
            title="Total Products"
            value={stats.totalProducts}
            icon={<Package size={23} />}
            color="purple"
            description="Registered products"
          />

          <SummaryCard
            title="Low Stock"
            value={stats.lowStock}
            icon={<AlertTriangle size={23} />}
            color="yellow"
            description="Products needing attention"
          />

          <SummaryCard
            title="Out of Stock"
            value={stats.outOfStock}
            icon={<XCircle size={23} />}
            color="red"
            description="Products unavailable"
          />

        </div>

        {/* STOCK ALERTS */}

        {(stats.lowStock > 0 || stats.outOfStock > 0) && (
          <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
            <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">

              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle size={22} />
                </div>

                <div className="min-w-0">
                  <h3 className="font-bold text-[#32104F]">
                    Inventory Alerts
                  </h3>

                  <p className="mt-1 text-sm text-gray-500">
                    {stats.lowStock} product(s) have low stock and{" "}
                    {stats.outOfStock} product(s) are out of stock.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setStatusFilter("Low Stock")}
                  className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 transition hover:bg-amber-100"
                >
                  View low stock
                </button>

                <button
                  onClick={() => setStatusFilter("Out of Stock")}
                  className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100"
                >
                  View out of stock
                </button>
              </div>
            </div>
          </div>
        )}

        {/* INVENTORY TABLE */}

        <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">

          <div className="border-b border-purple-100 p-4 sm:p-5 lg:p-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">

              <div>
                <h2 className="text-lg font-bold text-[#32104F]">
                  Product Inventory
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  View available products and their stock levels.
                </p>
              </div>

              <div className="flex w-full flex-col gap-3 sm:flex-row xl:w-auto">

                <div className="relative min-w-0 flex-1 xl:w-72">
                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search products..."
                    className="w-full rounded-xl border border-purple-100 bg-gray-50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#6D28A8] focus:bg-white focus:ring-4 focus:ring-purple-100"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-[#6D28A8] focus:bg-white focus:ring-4 focus:ring-purple-100 sm:w-auto"
                >
                  <option value="All">All Stock Status</option>
                  <option value="In Stock">In Stock</option>
                  <option value="Low Stock">Low Stock</option>
                  <option value="Out of Stock">Out of Stock</option>
                </select>

              </div>
            </div>
          </div>

          {/* TABLE */}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left">

              <thead className="bg-[#FAF7FC] text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-4 font-bold">Product</th>

                  <th className="px-5 py-4 font-bold">Size</th>

                  {canManageProducts && (
                    <th className="whitespace-nowrap px-5 py-4 font-bold">
                      Buying Price
                    </th>
                  )}

                  <th className="whitespace-nowrap px-5 py-4 font-bold">
                    Selling Price
                  </th>

                  <th className="whitespace-nowrap px-5 py-4 font-bold">
                    Available Stock
                  </th>

                  <th className="whitespace-nowrap px-5 py-4 font-bold">
                    Reorder Level
                  </th>

                  <th className="px-5 py-4 font-bold">Status</th>

                  <th className="px-5 py-4 font-bold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">

                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canManageProducts ? 8 : 7}
                      className="px-5 py-16 text-center"
                    >
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-50 text-purple-300">
                        <Package size={35} />
                      </div>

                      <p className="mt-4 font-bold text-gray-700">
                        No products found
                      </p>

                      <p className="mt-1 text-sm text-gray-400">
                        Products registered through Purchases will appear here.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => {
                    const status = getStockStatus(product);

                    const buyingPrice = canManageProducts
                      ? getProductBuyingPrice(product)
                      : null;

                    return (
                      <tr
                        key={product.id}
                        className="bg-white transition hover:bg-purple-50/50"
                      >

                        {/* PRODUCT */}

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">

                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                className="h-12 w-12 shrink-0 rounded-xl border border-gray-100 bg-gray-50 object-cover"
                              />
                            ) : (
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-700">
                                <Package size={22} />
                              </div>
                            )}

                            <div className="min-w-0">
                              <p className="font-bold text-gray-900">
                                {product.name}
                              </p>

                              <p className="mt-0.5 text-xs text-gray-500">
                                {product.companyName || "—"}
                              </p>

                              {productDescription(product) && (
                                <p className="mt-1 text-xs text-gray-400">
                                  {productDescription(product)}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* SIZE */}

                        <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-gray-600">
                          {product.packSize !== null &&
                          product.packSize !== undefined &&
                          product.packSize !== ""
                            ? `${product.packSize} ${product.packUnit || ""}`
                            : "—"}
                        </td>

                        {/* BUYING PRICE: ADMIN AND MANAGER ONLY */}

                        {canManageProducts && (
                          <td className="whitespace-nowrap px-5 py-4">
                            {buyingPrice !== null ? (
                              <span className="font-bold text-gray-800">
                                {money(buyingPrice)}
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-gray-400">
                                Not recorded
                              </span>
                            )}
                          </td>
                        )}

                        {/* SELLING PRICE */}

                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="font-bold text-gray-800">
                            {money(product.sellingPrice)}
                          </span>
                        </td>

                        {/* AVAILABLE STOCK */}

                        <td className="px-5 py-4">
                          <div className="flex flex-col">
                            <span className="text-base font-extrabold text-[#32104F]">
                              {getQuantity(product)}
                            </span>

                            <span className="text-xs text-gray-400">
                              {product.unit || "pieces"}
                            </span>
                          </div>
                        </td>

                        {/* REORDER LEVEL */}

                        <td className="px-5 py-4 text-sm font-medium text-gray-600">
                          {Number(product.reorderLevel || 0)}
                        </td>

                        {/* STATUS */}

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${status.color}`}
                          >
                            {status.label}
                          </span>
                        </td>

                        {/* ACTIONS */}

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">

                            <button
                              onClick={() => openDetails(product)}
                              title="View details"
                              className="rounded-lg border border-blue-100 bg-blue-50 p-2.5 text-blue-700 transition hover:bg-blue-100"
                            >
                              <Eye size={16} />
                            </button>

                            {canManageProducts && (
                              <>
                                <button
                                  onClick={() => openEdit(product)}
                                  title="Edit product"
                                  className="rounded-lg border border-purple-100 bg-purple-50 p-2.5 text-purple-700 transition hover:bg-purple-100"
                                >
                                  <Pencil size={16} />
                                </button>

                                <button
                                  onClick={() =>
                                    openAdjustment(product, "Stock In")
                                  }
                                  title="Record stock correction in"
                                  className="rounded-lg border border-green-100 bg-green-50 p-2.5 text-green-700 transition hover:bg-green-100"
                                >
                                  <ArrowDownCircle size={16} />
                                </button>

                                <button
                                  onClick={() =>
                                    openAdjustment(product, "Stock Out")
                                  }
                                  title="Record stock loss"
                                  className="rounded-lg border border-orange-100 bg-orange-50 p-2.5 text-orange-700 transition hover:bg-orange-100"
                                >
                                  <ArrowUpCircle size={16} />
                                </button>
                              </>
                            )}

                          </div>
                        </td>

                      </tr>
                    );
                  })
                )}

              </tbody>
            </table>
          </div>

          <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500 sm:px-6">
            Showing {filteredProducts.length} of {products.length} products
          </div>
        </div>

        {/* EDIT PRODUCT MODAL */}

        {showEdit && editingProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-3 backdrop-blur-sm sm:p-5">

            <div className="max-h-[95vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-purple-100 bg-white shadow-2xl">

              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-purple-100 bg-white px-5 py-5 sm:px-7">

                <div>
                  <h2 className="text-xl font-bold text-[#32104F]">
                    Edit Product
                  </h2>

                  <p className="mt-1 text-xs text-gray-500">
                    Update product information and selling price.
                  </p>
                </div>

                <button
                  onClick={closeEdit}
                  className="rounded-xl bg-gray-100 p-2.5 text-gray-500 transition hover:bg-red-50 hover:text-red-600"
                >
                  <X size={21} />
                </button>

              </div>

              <form
                onSubmit={saveProductDetails}
                noValidate
                className="space-y-5 p-5 sm:p-7"
              >

                <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                  <p className="font-semibold">Current stock</p>

                  <p className="mt-1 text-lg font-extrabold">
                    {getQuantity(editingProduct)}{" "}
                    {editingProduct.unit || "pieces"}
                  </p>

                  <p className="mt-1 text-xs text-blue-600">
                    Editing product details will not change stock.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                  <FormField
                    label="Company / Brand"
                    name="companyName"
                    value={editForm.companyName}
                    onChange={handleEditChange}
                  />

                  <FormField
                    label="Product Name *"
                    name="name"
                    value={editForm.name}
                    onChange={handleEditChange}
                    required
                  />

                  <FormField
                    label="Selling Price (KES) *"
                    name="sellingPrice"
                    type="number"
                    value={editForm.sellingPrice}
                    onChange={handleEditChange}
                    required
                  />

                  <FormField
                    label="Pack Size"
                    name="packSize"
                    type="number"
                    value={editForm.packSize}
                    onChange={handleEditChange}
                  />

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Pack Unit
                    </label>

                    <select
                      name="packUnit"
                      value={editForm.packUnit}
                      onChange={handleEditChange}
                      className="w-full rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-[#6D28A8] focus:bg-white focus:ring-4 focus:ring-purple-100"
                    >
                      <option value="g">Grams (g)</option>
                      <option value="kg">Kilograms (kg)</option>
                      <option value="ml">Millilitres (ml)</option>
                      <option value="L">Litres (L)</option>
                    </select>
                  </div>

                  <FormField
                    label="Variant / Colour"
                    name="variant"
                    value={editForm.variant}
                    onChange={handleEditChange}
                  />

                  <FormField
                    label="Reorder Level"
                    name="reorderLevel"
                    type="number"
                    value={editForm.reorderLevel}
                    onChange={handleEditChange}
                  />

                  <FormField
                    label="Image URL"
                    name="imageUrl"
                    value={editForm.imageUrl}
                    onChange={handleEditChange}
                  />

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Stock Unit
                    </label>

                    <select
                      name="unit"
                      value={editForm.unit}
                      onChange={handleEditChange}
                      className="w-full rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-[#6D28A8] focus:bg-white focus:ring-4 focus:ring-purple-100"
                    >
                      <option value="pieces">Pieces</option>
                      <option value="bottles">Bottles</option>
                      <option value="packs">Packs</option>
                      <option value="boxes">Boxes</option>
                      <option value="litres">Litres</option>
                      <option value="ml">Millilitres</option>
                      <option value="kg">Kilograms</option>
                      <option value="g">Grams</option>
                    </select>
                  </div>

                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">

                  <button
                    type="button"
                    onClick={closeEdit}
                    className="rounded-xl border border-gray-200 px-6 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#6D28A8] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#521C83] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {saving ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <CheckCircle size={18} />
                    )}

                    {saving ? "Saving..." : "Save Changes"}
                  </button>

                </div>
              </form>
            </div>
          </div>
        )}

        {/* STOCK ADJUSTMENT MODAL */}

        {showAdjustment && selectedProduct && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-950/60 p-3 backdrop-blur-sm">

            <div className="max-h-[95vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-purple-100 bg-white shadow-2xl">

              <div className="flex items-center justify-between border-b border-purple-100 p-5 sm:p-6">

                <div>
                  <h2 className="text-xl font-bold text-[#32104F]">
                    Stock Correction
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    {selectedProduct.name}
                  </p>
                </div>

                <button
                  onClick={() => setShowAdjustment(false)}
                  className="rounded-xl bg-gray-100 p-2.5 text-gray-500 transition hover:bg-red-50 hover:text-red-600"
                >
                  <X size={20} />
                </button>

              </div>

              <form
                onSubmit={handleAdjustment}
                className="space-y-5 p-5 sm:p-6"
              >

                <div className="rounded-2xl bg-[#F0EAF8] p-4">
                  <p className="text-sm font-medium text-[#6D28A8]">
                    Current available stock
                  </p>

                  <p className="mt-1 text-3xl font-extrabold text-[#32104F]">
                    {getQuantity(selectedProduct)}{" "}
                    <span className="text-base font-medium text-gray-500">
                      {selectedProduct.unit || "pieces"}
                    </span>
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Adjustment Type
                  </label>

                  <select
                    value={adjustment.type}
                    onChange={(e) =>
                      setAdjustment((prev) => ({
                        ...prev,
                        type: e.target.value,
                        reason: "",
                      }))
                    }
                    className="w-full rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-[#6D28A8] focus:bg-white focus:ring-4 focus:ring-purple-100"
                  >
                    <option value="Stock Out">Stock Out</option>
                    <option value="Stock In">Stock In</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Quantity *
                  </label>

                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={adjustment.quantity}
                    onChange={(e) =>
                      setAdjustment((prev) => ({
                        ...prev,
                        quantity: e.target.value,
                      }))
                    }
                    required
                    placeholder="Enter quantity"
                    className="w-full rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-[#6D28A8] focus:bg-white focus:ring-4 focus:ring-purple-100"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Reason *
                  </label>

                  <select
                    value={adjustment.reason}
                    onChange={(e) =>
                      setAdjustment((prev) => ({
                        ...prev,
                        reason: e.target.value,
                      }))
                    }
                    required
                    className="w-full rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-[#6D28A8] focus:bg-white focus:ring-4 focus:ring-purple-100"
                  >
                    <option value="">Select reason</option>

                    {adjustment.type === "Stock In" ? (
                      <>
                        <option value="Stock Correction">
                          Stock Correction
                        </option>
                        <option value="Found Stock">Found Stock</option>
                        <option value="Customer Return">
                          Customer Return
                        </option>
                        <option value="Other">Other</option>
                      </>
                    ) : (
                      <>
                        <option value="Damaged">Damaged</option>
                        <option value="Expired">Expired</option>
                        <option value="Missing Stock">Missing Stock</option>
                        <option value="Internal Use">Internal Use</option>
                        <option value="Stock Correction">
                          Stock Correction
                        </option>
                        <option value="Other">Other</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Notes
                  </label>

                  <textarea
                    rows="3"
                    value={adjustment.notes}
                    onChange={(e) =>
                      setAdjustment((prev) => ({
                        ...prev,
                        notes: e.target.value,
                      }))
                    }
                    placeholder="Explain this stock correction..."
                    className="w-full resize-y rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-[#6D28A8] focus:bg-white focus:ring-4 focus:ring-purple-100"
                  />
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-800">
                  Use this feature for corrections, returns, damage or missing stock. Record normal supplier deliveries through Purchases.
                </div>

                <button
                  type="submit"
                  disabled={adjusting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6D28A8] px-5 py-3.5 font-bold text-white transition hover:bg-[#521C83] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {adjusting && (
                    <Loader2 size={18} className="animate-spin" />
                  )}

                  {adjusting
                    ? "Saving..."
                    : "Save Stock Correction"}
                </button>

              </form>
            </div>
          </div>
        )}

        {/* PRODUCT DETAILS MODAL */}

        {showDetails && selectedProduct && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-950/60 p-3 backdrop-blur-sm">

            <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-purple-100 bg-white shadow-2xl">

              <div className="flex items-center justify-between border-b border-purple-100 p-5 sm:p-6">

                <div>
                  <h2 className="text-xl font-bold text-[#32104F]">
                    Product Details
                  </h2>

                  <p className="mt-1 text-xs text-gray-500">
                    Product information and stock availability
                  </p>
                </div>

                <button
                  onClick={() => setShowDetails(false)}
                  className="rounded-xl bg-gray-100 p-2.5 text-gray-500 transition hover:bg-red-50 hover:text-red-600"
                >
                  <X size={20} />
                </button>

              </div>

              <div className="space-y-6 p-5 sm:p-6">

                <div className="flex items-center gap-4">

                  {selectedProduct.imageUrl ? (
                    <img
                      src={selectedProduct.imageUrl}
                      alt={selectedProduct.name}
                      className="h-20 w-20 shrink-0 rounded-2xl border border-gray-100 object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-purple-100 text-purple-700">
                      <Package size={35} />
                    </div>
                  )}

                  <div className="min-w-0">
                    <h3 className="break-words text-xl font-bold text-gray-900">
                      {selectedProduct.name}
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                      {selectedProduct.companyName || "No company specified"}
                    </p>

                    <span
                      className={`mt-3 inline-flex rounded-full px-3 py-1.5 text-xs font-bold ${getStockStatus(selectedProduct).color}`}
                    >
                      {getStockStatus(selectedProduct).label}
                    </span>
                  </div>

                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                  {[
                    ["Variant", selectedProduct.variant || "—"],

                    [
                      "Size",
                      selectedProduct.packSize !== null &&
                      selectedProduct.packSize !== undefined &&
                      selectedProduct.packSize !== ""
                        ? `${selectedProduct.packSize} ${selectedProduct.packUnit || ""}`
                        : "—",
                    ],

                    ...(canManageProducts
                      ? [
                          [
                            "Buying Price",
                            getProductBuyingPrice(selectedProduct) !== null
                              ? money(getProductBuyingPrice(selectedProduct))
                              : "Not recorded",
                          ],
                        ]
                      : []),

                    [
                      "Selling Price",
                      money(selectedProduct.sellingPrice),
                    ],

                    [
                      "Available Stock",
                      `${getQuantity(selectedProduct)} ${selectedProduct.unit || "pieces"}`,
                    ],

                    [
                      "Reorder Level",
                      selectedProduct.reorderLevel ?? 0,
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-purple-100 bg-[#FAF7FC] p-4"
                    >
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                        {label}
                      </p>

                      <p className="mt-2 break-words text-base font-bold text-[#32104F]">
                        {value}
                      </p>
                    </div>
                  ))}

                </div>

                {canManageProducts && (
                  <div className="flex flex-col gap-3 border-t border-gray-100 pt-5 sm:flex-row">

                    <button
                      onClick={() => openEdit(selectedProduct)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#6D28A8] px-4 py-3 font-bold text-white transition hover:bg-[#521C83]"
                    >
                      <Pencil size={17} />
                      Edit Details
                    </button>

                    <button
                      onClick={() =>
                        openAdjustment(selectedProduct, "Stock Out")
                      }
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-purple-200 bg-[#F0EAF8] px-4 py-3 font-bold text-[#6D28A8] transition hover:bg-[#E4D6F2]"
                    >
                      <RefreshCw size={17} />
                      Stock Correction
                    </button>

                  </div>
                )}

              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

// =====================================================
// REUSABLE SUMMARY CARD
// =====================================================

const SummaryCard = ({
  title,
  value,
  icon,
  color,
  description,
}) => {
  const colors = {
    purple: "bg-purple-100 text-purple-700",
    yellow: "bg-yellow-100 text-yellow-700",
    red: "bg-red-100 text-red-700",
  };

  return (
    <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5">

      <div className="flex items-center justify-between gap-3">

        <div className="min-w-0">
          <p className="text-xs font-semibold text-gray-500 sm:text-sm">
            {title}
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#32104F] sm:text-3xl">
            {value}
          </h2>

          <p className="mt-2 text-xs text-gray-400">
            {description}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl sm:h-14 sm:w-14 sm:rounded-2xl ${colors[color]}`}
        >
          {icon}
        </div>

      </div>
    </div>
  );
};

// =====================================================
// REUSABLE EDIT INPUT
// =====================================================

const FormField = ({
  label,
  name,
  value,
  onChange,
  type = "text",
  required = false,
}) => (
  <div className="min-w-0">
    <label className="mb-2 block text-sm font-semibold text-gray-700">
      {label}
    </label>

    <input
      type={type}
      name={name}
      value={value}
      onChange={onChange}
      required={required}
      step={type === "number" ? "any" : undefined}
      className="w-full min-w-0 rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-[#6D28A8] focus:bg-white focus:ring-4 focus:ring-purple-100"
    />
  </div>
);

export default Products;
