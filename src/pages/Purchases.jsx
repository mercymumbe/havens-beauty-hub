
import { useEffect, useMemo, useState } from "react";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { auth, db } from "../firebase";

import {
  Plus,
  Search,
  ShoppingBag,
  Package,
  Truck,
  CheckCircle,
  Clock,
  X,
  Loader2,
  AlertCircle,
  Eye,
  ClipboardList,
  Pencil,
  Trash2,
  PackagePlus,
} from "lucide-react";

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "—";

  const date = value.toDate ? value.toDate() : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const emptyForm = {
  supplier: "",
  invoiceNumber: "",
  orderDate: new Date().toISOString().split("T")[0],
  notes: "",
};

const emptyNewProduct = {
  companyName: "",
  name: "",
  sku: "",
  category: "",
  supplier: "",
  buyingPrice: "",
  sellingPrice: "",
  unit: "pieces",
  reorderLevel: "5",
  imageUrl: "",
};

function Purchases() {
  const managerId = auth.currentUser?.uid;

  const [products, setProducts] = useState([]);
  const [purchases, setPurchases] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [receivingId, setReceivingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [editingPurchase, setEditingPurchase] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [cart, setCart] = useState([]);

  const [productMode, setProductMode] = useState("existing");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [itemQuantity, setItemQuantity] = useState(1);
  const [itemCost, setItemCost] = useState("");
  const [newProduct, setNewProduct] = useState(emptyNewProduct);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Listen to products and purchases belonging to this manager.
  useEffect(() => {
    if (!managerId) {
      setLoading(false);
      setError("Please sign in again to access purchases.");
      return;
    }

    const productsQuery = query(
      collection(db, "products"),
      where("managerId", "==", managerId)
    );

    const purchasesQuery = query(
      collection(db, "purchases"),
      where("managerId", "==", managerId)
    );

    let productsLoaded = false;
    let purchasesLoaded = false;

    const finishLoading = () => {
      if (productsLoaded && purchasesLoaded) {
        setLoading(false);
      }
    };

    const unsubscribeProducts = onSnapshot(
      productsQuery,
      (snapshot) => {
        setProducts(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }))
        );

        productsLoaded = true;
        finishLoading();
      },
      (err) => {
        console.error("Products loading error:", err);
        setError(err.message || "Could not load products.");
        setLoading(false);
      }
    );

    const unsubscribePurchases = onSnapshot(
      purchasesQuery,
      (snapshot) => {
        const records = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        records.sort((a, b) => {
          const dateA = a.createdAt?.toMillis
            ? a.createdAt.toMillis()
            : 0;

          const dateB = b.createdAt?.toMillis
            ? b.createdAt.toMillis()
            : 0;

          return dateB - dateA;
        });

        setPurchases(records);

        purchasesLoaded = true;
        finishLoading();
      },
      (err) => {
        console.error("Purchases loading error:", err);
        setError(err.message || "Could not load purchases.");
        setLoading(false);
      }
    );

    return () => {
      unsubscribeProducts();
      unsubscribePurchases();
    };
  }, [managerId]);

  const selectedProductData = products.find(
    (product) => product.id === selectedProduct
  );

  const availableProducts = products.filter(
    (product) => product.archived !== true
  );

  // Summary figures.
  const stats = useMemo(() => {
    const ordered = purchases.filter(
      (purchase) => purchase.status === "Ordered"
    );

    const received = purchases.filter(
      (purchase) => purchase.status === "Received"
    );

    const cancelled = purchases.filter(
      (purchase) => purchase.status === "Cancelled"
    );

    return {
      total: purchases.length,
      ordered: ordered.length,
      received: received.length,
      cancelled: cancelled.length,
      pendingValue: ordered.reduce(
        (sum, purchase) => sum + Number(purchase.total || 0),
        0
      ),
      receivedValue: received.reduce(
        (sum, purchase) => sum + Number(purchase.total || 0),
        0
      ),
    };
  }, [purchases]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((purchase) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        (purchase.supplier || "").toLowerCase().includes(searchText) ||
        (purchase.invoiceNumber || "").toLowerCase().includes(searchText) ||
        (purchase.purchaseNumber || "").toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === "All" ||
        purchase.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [purchases, search, statusFilter]);

  const resetProductEntry = () => {
    setSelectedProduct("");
    setItemQuantity(1);
    setItemCost("");
    setNewProduct({
      ...emptyNewProduct,
      supplier: form.supplier || "",
    });
    setProductMode("existing");
  };

  const resetForm = () => {
    setForm({
      ...emptyForm,
      orderDate: new Date().toISOString().split("T")[0],
    });

    setCart([]);
    resetProductEntry();
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingPurchase(null);
    resetForm();
    setError("");
  };

  // Open an existing pending purchase in the form for editing.
  const startEditPurchase = (purchase) => {
    if (!managerId || purchase.managerId !== managerId) {
      setError("You do not have permission to edit this purchase.");
      return;
    }

    if (purchase.status !== "Ordered") {
      setError("Only pending purchase orders can be edited.");
      return;
    }

    setError("");
    setSuccess("");
    setSelectedPurchase(null);
    setEditingPurchase(purchase);

    setForm({
      supplier: purchase.supplier || "",
      invoiceNumber: purchase.invoiceNumber || "",
      orderDate:
        purchase.orderDate || new Date().toISOString().split("T")[0],
      notes: purchase.notes || "",
    });

    setCart(
      (purchase.items || []).map((item) => {
        const quantity = Number(item.quantity) || 0;
        const unitCost = Number(item.unitCost) || 0;

        return {
          ...item,
          quantity,
          unitCost,
          lineTotal: quantity * unitCost,
        };
      })
    );

    setProductMode("existing");
    setSelectedProduct("");
    setItemQuantity(1);
    setItemCost("");
    setShowForm(true);
  };

  // Add an existing product to the purchase.
  const addExistingProduct = () => {
    setError("");

    if (!selectedProductData) {
      setError("Please select an existing product.");
      return;
    }

    const quantity = Number(itemQuantity);
    const cost = Number(itemCost);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a valid quantity.");
      return;
    }

    if (
      selectedProductData.unit === "pieces" &&
      !Number.isInteger(quantity)
    ) {
      setError("Quantity for pieces must be a whole number.");
      return;
    }

    if (!Number.isFinite(cost) || cost < 0) {
      setError("Enter a valid buying price.");
      return;
    }

    const existing = cart.find(
      (item) =>
        item.productId === selectedProductData.id &&
        !item.isNewProduct
    );

    if (existing) {
      setCart((previous) =>
        previous.map((item) =>
          item.productId === selectedProductData.id &&
          !item.isNewProduct
            ? {
                ...item,
                quantity: item.quantity + quantity,
                lineTotal: (item.quantity + quantity) * cost,
                unitCost: cost,
              }
            : item
        )
      );
    } else {
      setCart((previous) => [
        ...previous,
        {
          productId: selectedProductData.id,
          productName: selectedProductData.name,
          sku: selectedProductData.sku || "",
          companyName: selectedProductData.companyName || "",
          unit: selectedProductData.unit || "pieces",
          quantity,
          unitCost: cost,
          lineTotal: quantity * cost,
          isNewProduct: false,
        },
      ]);
    }

    setSelectedProduct("");
    setItemQuantity(1);
    setItemCost("");
  };

  // Add a completely new product to the temporary purchase cart.
  // The product is only registered in Firestore when the order is saved.
  const addNewProductToCart = () => {
    setError("");

    const companyName = newProduct.companyName.trim();
    const name = newProduct.name.trim();
    const category = newProduct.category.trim();
    const sku = newProduct.sku.trim();
    const supplier =
      newProduct.supplier.trim() || form.supplier.trim();

    const buyingPrice = Number(newProduct.buyingPrice);
    const sellingPrice = Number(newProduct.sellingPrice);
    const quantity = Number(itemQuantity);
    const reorderLevel = Number(newProduct.reorderLevel);

    if (!companyName || !name || !category) {
      setError("Enter the company name, product name and category.");
      return;
    }

    if (!Number.isFinite(buyingPrice) || buyingPrice < 0) {
      setError("Enter a valid buying price.");
      return;
    }

    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      setError("Enter a valid selling price.");
      return;
    }

    if (sellingPrice < buyingPrice) {
      setError(
        "The selling price is lower than the buying price. Please confirm your prices."
      );
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a valid quantity to order.");
      return;
    }

    if (
      newProduct.unit === "pieces" &&
      !Number.isInteger(quantity)
    ) {
      setError("Quantity for pieces must be a whole number.");
      return;
    }

    if (!Number.isFinite(reorderLevel) || reorderLevel < 0) {
      setError("Enter a valid reorder level.");
      return;
    }

    if (sku) {
      const duplicateSku = products.some(
        (product) =>
          product.sku?.toLowerCase() === sku.toLowerCase()
      );

      const duplicateCartSku = cart.some(
        (item) => item.sku?.toLowerCase() === sku.toLowerCase()
      );

      if (duplicateSku || duplicateCartSku) {
        setError("This product code already exists. Use a different SKU.");
        return;
      }
    }

    const temporaryId = doc(collection(db, "products")).id;

    const productDetails = {
      companyName,
      name,
      sku,
      category,
      supplier,
      buyingPrice,
      sellingPrice,
      unit: newProduct.unit,
      reorderLevel,
      imageUrl: newProduct.imageUrl.trim(),
    };

    setCart((previous) => [
      ...previous,
      {
        productId: temporaryId,
        temporaryId,
        productName: name,
        companyName,
        sku,
        category,
        supplier,
        unit: newProduct.unit,
        quantity,
        unitCost: buyingPrice,
        lineTotal: quantity * buyingPrice,
        isNewProduct: true,
        newProductDetails: productDetails,
      },
    ]);

    setNewProduct({
      ...emptyNewProduct,
      supplier: form.supplier || "",
    });

    setItemQuantity(1);
  };

  const addItemToCart = () => {
    if (productMode === "new") {
      addNewProductToCart();
    } else {
      addExistingProduct();
    }
  };

  const removeCartItem = (productId) => {
    setCart((previous) =>
      previous.filter(
        (item) =>
          item.productId !== productId &&
          item.temporaryId !== productId
      )
    );
  };

  const purchaseTotal = cart.reduce(
    (sum, item) =>
      sum + Number(item.quantity) * Number(item.unitCost),
    0
  );

  // Save new product documents and purchase order together.
  // New products start with zero stock until the order is received.
  const createPurchase = async (event) => {
    event.preventDefault();

    if (!managerId) {
      setError("Please sign in again.");
      return;
    }

    if (!form.supplier.trim()) {
      setError("Please enter the supplier name.");
      return;
    }

    if (cart.length === 0) {
      setError("Add at least one product to the purchase.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const batch = writeBatch(db);
      const savedItems = [];

      for (const item of cart) {
        if (item.isNewProduct) {
          const productRef = doc(
            db,
            "products",
            item.temporaryId || item.productId
          );

          const details = item.newProductDetails;

          batch.set(productRef, {
            companyName: details.companyName,
            name: details.name,
            sku: details.sku,
            category: details.category,
            supplier: details.supplier || form.supplier.trim(),
            buyingPrice: Number(details.buyingPrice),
            sellingPrice: Number(details.sellingPrice),
            quantity: 0,
            unit: details.unit || "pieces",
            reorderLevel: Number(details.reorderLevel) || 0,
            imageUrl: details.imageUrl || "",
            managerId,
            archived: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          });

          savedItems.push({
            productId: productRef.id,
            productName: item.productName,
            sku: item.sku || "",
            companyName: item.companyName || "",
            unit: item.unit || "pieces",
            quantity: Number(item.quantity),
            unitCost: Number(item.unitCost),
            lineTotal:
              Number(item.quantity) * Number(item.unitCost),
          });
        } else {
          savedItems.push({
            productId: item.productId,
            productName: item.productName,
            sku: item.sku || "",
            companyName: item.companyName || "",
            unit: item.unit || "pieces",
            quantity: Number(item.quantity),
            unitCost: Number(item.unitCost),
            lineTotal:
              Number(item.quantity) * Number(item.unitCost),
          });
        }
      }

      const purchaseData = {
        supplier: form.supplier.trim(),
        invoiceNumber: form.invoiceNumber.trim(),
        orderDate: form.orderDate,
        notes: form.notes.trim(),
        items: savedItems,
        itemCount: savedItems.reduce(
          (sum, item) => sum + item.quantity,
          0
        ),
        total: purchaseTotal,
        updatedAt: serverTimestamp(),
      };

      if (editingPurchase) {
        if (editingPurchase.managerId !== managerId) {
          throw new Error(
            "You do not have permission to edit this purchase."
          );
        }

        if (editingPurchase.status !== "Ordered") {
          throw new Error(
            "Only pending purchase orders can be edited."
          );
        }

        batch.update(
          doc(db, "purchases", editingPurchase.id),
          purchaseData
        );
      } else {
        const purchaseRef = doc(collection(db, "purchases"));
        const purchaseNumber = `PUR-${Date.now()}`;

        batch.set(purchaseRef, {
          ...purchaseData,
          purchaseNumber,
          status: "Ordered",
          managerId,
          createdBy: auth.currentUser?.email || managerId,
          createdByUid: managerId,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();

      const wasEditing = Boolean(editingPurchase);
      const addedNewProducts = cart.some(
        (item) => item.isNewProduct
      );

      closeForm();

      setSuccess(
        wasEditing
          ? addedNewProducts
            ? "Purchase updated and new products registered successfully."
            : "Purchase order updated successfully."
          : addedNewProducts
            ? "Purchase order created and new products registered. Their stock will update when the delivery is received."
            : "Purchase order created. Stock will update when the delivery is received."
      );
    } catch (err) {
      console.error("Purchase save error:", err);
      setError(err.message || "Could not save purchase order.");
    } finally {
      setSaving(false);
    }
  };

  // Delete a pending purchase.
  const deletePurchase = async (purchase) => {
    if (!managerId || purchase.managerId !== managerId) {
      setError("You do not have permission to delete this purchase.");
      return;
    }

    if (purchase.status !== "Ordered") {
      setError(
        "Only pending purchase orders can be deleted. Received orders are kept for stock history."
      );
      return;
    }

    const confirmed = window.confirm(
      `Delete purchase ${purchase.purchaseNumber || ""}? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await deleteDoc(doc(db, "purchases", purchase.id));

      if (selectedPurchase?.id === purchase.id) {
        setSelectedPurchase(null);
      }

      setSuccess("Purchase order deleted successfully.");
    } catch (err) {
      console.error("Purchase deletion error:", err);
      setError(err.message || "Could not delete purchase order.");
    }
  };

  // Receive an order and update stock in one Firestore transaction.
  const receivePurchase = async (purchase) => {
    if (!managerId) {
      setError("Please sign in again.");
      return;
    }

    const confirmed = window.confirm(
      `Mark ${purchase.purchaseNumber || "this purchase"} as received? This will add its quantities to product stock.`
    );

    if (!confirmed) return;

    setReceivingId(purchase.id);
    setError("");
    setSuccess("");

    try {
      const purchaseRef = doc(db, "purchases", purchase.id);

      const movementRefs = (purchase.items || []).map(() =>
        doc(collection(db, "stockMovements"))
      );

      await runTransaction(db, async (transaction) => {
        const purchaseSnapshot = await transaction.get(purchaseRef);

        if (!purchaseSnapshot.exists()) {
          throw new Error("This purchase order no longer exists.");
        }

        const savedPurchase = purchaseSnapshot.data();

        if (savedPurchase.managerId !== managerId) {
          throw new Error(
            "You do not have permission to receive this purchase."
          );
        }

        if (savedPurchase.status !== "Ordered") {
          throw new Error("This purchase has already been processed.");
        }

        const items = savedPurchase.items || [];

        if (items.length === 0) {
          throw new Error("This purchase has no products.");
        }

        const productSnapshots = [];

        for (const item of items) {
          if (!item.productId) {
            throw new Error(
              `Missing product reference for ${item.productName || "an item"}.`
            );
          }

          const productRef = doc(db, "products", item.productId);
          const productSnapshot = await transaction.get(productRef);

          if (!productSnapshot.exists()) {
            throw new Error(
              `${item.productName || "A product"} no longer exists.`
            );
          }

          const productData = productSnapshot.data();

          if (productData.managerId !== managerId) {
            throw new Error(
              `You do not own the product ${item.productName || ""}.`
            );
          }

          const quantity = Number(item.quantity);

          if (!Number.isFinite(quantity) || quantity <= 0) {
            throw new Error("A purchase contains an invalid quantity.");
          }

          if (
            (productData.unit || "pieces") === "pieces" &&
            !Number.isInteger(quantity)
          ) {
            throw new Error(
              `Invalid quantity for ${item.productName || "a product"}.`
            );
          }

          productSnapshots.push({
            ref: productRef,
            data: productData,
            item,
            quantity,
          });
        }

        // All reads are complete. Now update stock and movement history.
        productSnapshots.forEach((entry, index) => {
          const previousQuantity =
            Number(entry.data.quantity) || 0;

          const newQuantity =
            previousQuantity + entry.quantity;

          transaction.update(entry.ref, {
            quantity: newQuantity,
            updatedAt: serverTimestamp(),
          });

          transaction.set(movementRefs[index], {
            productId: entry.item.productId,
            productName:
              entry.item.productName || entry.data.name || "",
            sku: entry.item.sku || entry.data.sku || "",
            companyName:
              entry.item.companyName ||
              entry.data.companyName ||
              "",
            type: "Stock In",
            quantity: entry.quantity,
            previousQuantity,
            newQuantity,
            reason: `Purchase received: ${savedPurchase.purchaseNumber || purchase.id}`,
            reference:
              savedPurchase.invoiceNumber ||
              savedPurchase.purchaseNumber ||
              purchase.id,
            managerId,
            recordedBy: auth.currentUser?.email || managerId,
            recordedByUid: managerId,
            createdAt: serverTimestamp(),
          });
        });

        transaction.update(purchaseRef, {
          status: "Received",
          receivedAt: serverTimestamp(),
          receivedBy: auth.currentUser?.email || managerId,
          receivedByUid: managerId,
          updatedAt: serverTimestamp(),
        });
      });

      setSuccess(
        "Purchase received successfully. Product quantities and stock movements have been updated."
      );

      setSelectedPurchase(null);
    } catch (err) {
      console.error("Receiving purchase error:", err);
      setError(err.message || "Could not receive purchase.");
    } finally {
      setReceivingId(null);
    }
  };

  const statusStyle = (status) => {
    if (status === "Received") {
      return "bg-green-50 text-green-700";
    }

    if (status === "Cancelled") {
      return "bg-red-50 text-red-700";
    }

    return "bg-amber-50 text-amber-700";
  };

  return (
    <div className="min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-5">

      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-1 text-sm font-medium text-[#8B65A5]">
            Managers workspace
          </p>

          <h1 className="text-2xl font-bold text-[#321047] sm:text-3xl">
            Purchases
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage supplier orders and receive inventory into your store.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setEditingPurchase(null);
            setError("");
            setSuccess("");
            setShowForm(true);
          }}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5D2788]"
        >
          <Plus size={18} />
          New Purchase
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

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">Total Purchases</span>
            <ShoppingBag size={21} className="text-[#7135A0]" />
          </div>
          <h2 className="text-2xl font-bold text-[#321047]">
            {stats.total}
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            All recorded purchase orders
          </p>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">Pending Orders</span>
            <Clock size={21} className="text-amber-600" />
          </div>
          <h2 className="text-2xl font-bold text-amber-600">
            {stats.ordered}
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            {money(stats.pendingValue)} awaiting delivery
          </p>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">Received Orders</span>
            <CheckCircle size={21} className="text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-green-700">
            {stats.received}
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            {money(stats.receivedValue)} received
          </p>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">Inventory Orders</span>
            <Package size={21} className="text-[#7135A0]" />
          </div>
          <h2 className="text-2xl font-bold text-[#321047]">
            {stats.ordered + stats.received}
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Excludes cancelled orders
          </p>
        </div>
      </div>

      {/* Purchase history */}
      <section className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-bold text-[#321047]">
              Purchase History
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Track supplier orders and delivery status.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex items-center gap-2 rounded-xl border border-purple-100 px-3 py-2">
              <Search size={17} className="text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search purchases..."
                className="w-full min-w-0 bg-transparent text-sm outline-none sm:w-48"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-purple-100 bg-white px-3 py-2 text-sm text-[#321047] outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Ordered">Pending</option>
              <option value="Received">Received</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <Loader2 size={20} className="animate-spin" />
            Loading purchases...
          </div>
        ) : filteredPurchases.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="mb-3 rounded-full bg-purple-50 p-4 text-[#7135A0]">
              <ClipboardList size={28} />
            </div>

            <h3 className="font-semibold text-[#321047]">
              No purchase records found
            </h3>

            <p className="mt-1 max-w-sm text-sm text-gray-500">
              Create your first purchase order to start tracking supplier deliveries.
            </p>
          </div>
        ) : (
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Purchase No.</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Order Date</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Total Cost</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredPurchases.map((purchase) => (
                  <tr key={purchase.id} className="hover:bg-purple-50/40">
                    <td className="px-4 py-4">
                      <p className="font-semibold text-[#321047]">
                        {purchase.purchaseNumber || "—"}
                      </p>
                      <p className="mt-1 text-xs text-gray-400">
                        {purchase.invoiceNumber || "No invoice reference"}
                      </p>
                    </td>

                    <td className="px-4 py-4 font-medium text-gray-700">
                      {purchase.supplier}
                    </td>

                    <td className="px-4 py-4 text-gray-500">
                      {purchase.orderDate
                        ? formatDate(purchase.orderDate)
                        : formatDate(purchase.createdAt)}
                    </td>

                    <td className="px-4 py-4 text-gray-600">
                      {purchase.itemCount || purchase.items?.length || 0} units
                    </td>

                    <td className="px-4 py-4 font-semibold text-[#321047]">
                      {money(purchase.total)}
                    </td>

                    <td className="px-4 py-4">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(purchase.status)}`}>
                        {purchase.status === "Ordered"
                          ? "Pending"
                          : purchase.status}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPurchase(purchase)}
                          title="View purchase"
                          className="rounded-lg border border-purple-100 p-2 text-[#7135A0] hover:bg-purple-50"
                        >
                          <Eye size={16} />
                        </button>

                        {purchase.status === "Ordered" && (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditPurchase(purchase)}
                              title="Edit purchase"
                              className="rounded-lg border border-purple-100 p-2 text-[#7135A0] hover:bg-purple-50"
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() => deletePurchase(purchase)}
                              title="Delete purchase"
                              className="rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() => receivePurchase(purchase)}
                              disabled={receivingId === purchase.id}
                              title="Mark as received"
                              className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-2 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                            >
                              {receivingId === purchase.id ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : (
                                <Truck size={15} />
                              )}
                              Receive
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create / Edit purchase modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-5">
          <div className="my-auto w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-4 sm:p-5">
              <div>
                <h2 className="text-lg font-bold text-[#321047]">
                  {editingPurchase
                    ? "Edit Purchase Order"
                    : "Create Purchase Order"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Record existing or new products purchased from your supplier.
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

            <form onSubmit={createPurchase}>
              <div className="max-h-[70vh] space-y-5 overflow-y-auto p-4 sm:p-5">

                {/* Purchase information */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#321047]">
                      Supplier Name *
                    </label>

                    <input
                      required
                      type="text"
                      value={form.supplier}
                      onChange={(e) => {
                        const supplier = e.target.value;

                        setForm((previous) => ({
                          ...previous,
                          supplier,
                        }));

                        setNewProduct((previous) => ({
                          ...previous,
                          supplier,
                        }));
                      }}
                      placeholder="Enter supplier name"
                      className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#321047]">
                      Invoice / Reference Number
                    </label>

                    <input
                      type="text"
                      value={form.invoiceNumber}
                      onChange={(e) =>
                        setForm((previous) => ({
                          ...previous,
                          invoiceNumber: e.target.value,
                        }))
                      }
                      placeholder="e.g. INV-001"
                      className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#321047]">
                      Purchase Date *
                    </label>

                    <input
                      required
                      type="date"
                      value={form.orderDate}
                      onChange={(e) =>
                        setForm((previous) => ({
                          ...previous,
                          orderDate: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#321047]">
                      Notes
                    </label>

                    <input
                      type="text"
                      value={form.notes}
                      onChange={(e) =>
                        setForm((previous) => ({
                          ...previous,
                          notes: e.target.value,
                        }))
                      }
                      placeholder="Optional notes"
                      className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    />
                  </div>
                </div>

                {/* Product selection mode */}
                <div className="border-t border-gray-100 pt-4">
                  <div className="mb-4">
                    <h3 className="font-bold text-[#321047]">
                      Add Products
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      Select a product already in your inventory or register a new one.
                    </p>
                  </div>

                  <div className="mb-4 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProductMode("existing");
                        setError("");
                      }}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${
                        productMode === "existing"
                          ? "border-[#7135A0] bg-purple-50 text-[#7135A0]"
                          : "border-gray-200 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      
                      Existing Product
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProductMode("new");
                        setError("");
                        setNewProduct((previous) => ({
                          ...previous,
                          supplier:
                            previous.supplier || form.supplier,
                        }));
                      }}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${
                        productMode === "new"
                          ? "border-[#7135A0] bg-purple-50 text-[#7135A0]"
                          : "border-gray-200 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                     
                      Register New Product
                    </button>
                  </div>

                  {/* Existing product form */}
                  {productMode === "existing" && (
                    <div className="rounded-xl border border-purple-100 bg-[#FAF7FC] p-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-3">
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Select Existing Product
                          </label>

                          <select
                            value={selectedProduct}
                            onChange={(e) => {
                              const productId = e.target.value;

                              const product = products.find(
                                (item) => item.id === productId
                              );

                              setSelectedProduct(productId);
                              setItemCost(
                                product?.buyingPrice ?? ""
                              );
                            }}
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          >
                            <option value="">Choose a product</option>

                            {availableProducts.map((product) => (
                              <option key={product.id} value={product.id}>
                                {product.name}
                                {product.sku ? ` (${product.sku})` : ""}
                                {" — "}Stock: {product.quantity || 0}{" "}
                                {product.unit || "pieces"}
                              </option>
                            ))}
                          </select>
                        </div>

                        {selectedProductData && (
                          <div className="sm:col-span-3 rounded-lg bg-white p-3 text-xs text-gray-600">
                            <p>
                              <strong>Company:</strong>{" "}
                              {selectedProductData.companyName || "—"}
                            </p>
                            <p className="mt-1">
                              <strong>Unit:</strong>{" "}
                              {selectedProductData.unit || "pieces"}
                            </p>
                          </div>
                        )}

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Quantity ({selectedProductData?.unit || "units"})
                          </label>

                          <input
                            type="number"
                            min="0.01"
                            step={
                              selectedProductData?.unit === "pieces"
                                ? "1"
                                : "any"
                            }
                            value={itemQuantity}
                            onChange={(e) =>
                              setItemQuantity(e.target.value)
                            }
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Buying Price / Unit (KSh)
                          </label>

                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={itemCost}
                            onChange={(e) =>
                              setItemCost(e.target.value)
                            }
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div className="flex items-end">
                          <button
                            type="button"
                            onClick={addItemToCart}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#321047] px-3 py-3 text-sm font-semibold text-white hover:bg-[#4A1E65]"
                          >
                            <Plus size={16} />
                            Add Product
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* New product registration form */}
                  {productMode === "new" && (
                    <div className="space-y-4 rounded-xl border border-purple-100 bg-[#FAF7FC] p-4">
                      <div className="flex items-start gap-2 rounded-lg bg-purple-100/60 p-3 text-xs leading-5 text-[#4A1E65]">
                        <PackagePlus size={18} className="mt-0.5 shrink-0" />
                        <p>
                          Register the product details below. It will be added
                          to your Products page when you save this purchase order.
                          Its stock will remain zero until you receive the delivery.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Company / Brand Name *
                          </label>
                          <input
                            required
                            value={newProduct.companyName}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                companyName: e.target.value,
                              }))
                            }
                            placeholder="e.g. Nivea"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Product Name *
                          </label>
                          <input
                            required
                            value={newProduct.name}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                name: e.target.value,
                              }))
                            }
                            placeholder="e.g. Body Lotion 400ml"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Product Code / SKU
                          </label>
                          <input
                            value={newProduct.sku}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                sku: e.target.value,
                              }))
                            }
                            placeholder="e.g. NIV-400"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Category *
                          </label>
                          <input
                            required
                            value={newProduct.category}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                category: e.target.value,
                              }))
                            }
                            placeholder="e.g. Skincare"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Supplier
                          </label>
                          <input
                            value={newProduct.supplier}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                supplier: e.target.value,
                              }))
                            }
                            placeholder="Defaults to purchase supplier"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Measurement Unit *
                          </label>
                          <select
                            value={newProduct.unit}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                unit: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          >
                            <option value="pieces">Pieces</option>
                            <option value="litres">Litres</option>
                            <option value="millilitres">Millilitres (ml)</option>
                            <option value="kilograms">Kilograms (kg)</option>
                            <option value="grams">Grams (g)</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Buying Price / Unit (KSh) *
                          </label>
                          <input
                            required
                            type="number"
                            min="0"
                            step="0.01"
                            value={newProduct.buyingPrice}
                            onChange={(e) => {
                              const buyingPrice = e.target.value;
                              setNewProduct((previous) => ({
                                ...previous,
                                buyingPrice,
                              }));
                              setItemCost(buyingPrice);
                            }}
                            placeholder="0.00"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Selling Price / Unit (KSh) *
                          </label>
                          <input
                            required
                            type="number"
                            min="0"
                            step="0.01"
                            value={newProduct.sellingPrice}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                sellingPrice: e.target.value,
                              }))
                            }
                            placeholder="0.00"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Quantity Being Ordered *
                          </label>
                          <input
                            required
                            type="number"
                            min="0.01"
                            step={
                              newProduct.unit === "pieces" ? "1" : "any"
                            }
                            value={itemQuantity}
                            onChange={(e) =>
                              setItemQuantity(e.target.value)
                            }
                            placeholder="Enter order quantity"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Reorder Level
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={newProduct.reorderLevel}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                reorderLevel: e.target.value,
                              }))
                            }
                            placeholder="5"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Product Image URL (Optional)
                          </label>
                          <input
                            type="url"
                            value={newProduct.imageUrl}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                imageUrl: e.target.value,
                              }))
                            }
                            placeholder="https://example.com/product-image.jpg"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>
                      </div>

                      {newProduct.buyingPrice !== "" &&
                        newProduct.sellingPrice !== "" && (
                          <div className="rounded-lg bg-white p-3 text-xs">
                            <span className="text-gray-500">
                              Expected profit per unit:{" "}
                            </span>
                            <strong className="text-green-700">
                              {money(
                                Number(newProduct.sellingPrice) -
                                  Number(newProduct.buyingPrice)
                              )}
                            </strong>
                          </div>
                        )}

                      <div>
                        <button
                          type="button"
                          onClick={addItemToCart}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#321047] px-4 py-3 text-sm font-semibold text-white hover:bg-[#4A1E65]"
                        >
                          <Plus size={17} />
                          Add New Product to Purchase
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Purchase items */}
                <div className="overflow-hidden rounded-xl border border-purple-100">
                  <div className="bg-[#FAF7FC] px-4 py-3">
                    <h3 className="text-sm font-bold text-[#321047]">
                      Purchase Items ({cart.length})
                    </h3>
                  </div>

                  {cart.length === 0 ? (
                    <p className="p-6 text-center text-sm text-gray-400">
                      No products added yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {cart.map((item) => (
                        <div
                          key={item.temporaryId || item.productId}
                          className="flex items-center justify-between gap-3 p-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-semibold text-[#321047]">
                                {item.productName}
                              </p>

                              {item.isNewProduct && (
                                <span className="rounded-full bg-purple-100 px-2 py-1 text-[10px] font-semibold text-[#7135A0]">
                                  NEW PRODUCT
                                </span>
                              )}
                            </div>

                            <p className="mt-1 text-xs text-gray-500">
                              {item.quantity} {item.unit || "pieces"} ×{" "}
                              {money(item.unitCost)}
                            </p>

                            {item.sku && (
                              <p className="mt-1 text-xs text-gray-400">
                                SKU: {item.sku}
                              </p>
                            )}
                          </div>

                          <p className="shrink-0 text-sm font-semibold text-[#321047]">
                            {money(item.lineTotal)}
                          </p>

                          <button
                            type="button"
                            onClick={() =>
                              removeCartItem(
                                item.temporaryId || item.productId
                              )
                            }
                            className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                            title="Remove item"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-purple-100 bg-purple-50/50 p-4">
                    <span className="text-sm font-semibold text-[#321047]">
                      Purchase Total
                    </span>

                    <span className="text-lg font-bold text-[#7135A0]">
                      {money(purchaseTotal)}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                  <strong>Important:</strong> Saving this purchase order
                  registers any new products with zero stock. Existing product
                  stock is not changed either. When the delivery arrives, use
                  the Receive button to add the ordered quantities to inventory.
                </div>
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
                  disabled={saving || cart.length === 0}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#5D2788] disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : editingPurchase ? (
                    <Pencil size={17} />
                  ) : (
                    <Plus size={17} />
                  )}

                  {saving
                    ? "Saving..."
                    : editingPurchase
                      ? "Save Changes"
                      : "Create Purchase Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Purchase details modal */}
      {selectedPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3">
          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-4">
              <div>
                <h2 className="font-bold text-[#321047]">
                  Purchase Details
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {selectedPurchase.purchaseNumber}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPurchase(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-gray-400">Supplier</p>
                  <p className="mt-1 font-semibold text-[#321047]">
                    {selectedPurchase.supplier}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-400">Purchase Date</p>
                  <p className="mt-1 font-semibold text-[#321047]">
                    {formatDate(selectedPurchase.orderDate)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-400">Invoice Reference</p>
                  <p className="mt-1 font-semibold text-[#321047]">
                    {selectedPurchase.invoiceNumber || "—"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-400">Status</p>
                  <p className="mt-1">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(selectedPurchase.status)}`}>
                      {selectedPurchase.status}
                    </span>
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-purple-100">
                <div className="bg-[#FAF7FC] px-3 py-3 text-xs font-bold uppercase text-gray-500">
                  Purchased Products
                </div>

                <div className="divide-y divide-gray-100">
                  {(selectedPurchase.items || []).map((item, index) => (
                    <div
                      key={`${item.productId}-${index}`}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#321047]">
                          {item.productName}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {item.quantity} {item.unit || "pieces"} ×{" "}
                          {money(item.unitCost)}
                        </p>
                      </div>

                      <p className="shrink-0 text-sm font-semibold text-[#321047]">
                        {money(item.lineTotal)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-purple-100 bg-purple-50/50 p-3">
                  <span className="text-sm font-semibold text-[#321047]">
                    Total
                  </span>
                  <span className="font-bold text-[#7135A0]">
                    {money(selectedPurchase.total)}
                  </span>
                </div>
              </div>

              {selectedPurchase.notes && (
                <div>
                  <p className="text-xs font-semibold text-gray-500">
                    Notes
                  </p>
                  <p className="mt-1 text-sm text-gray-700">
                    {selectedPurchase.notes}
                  </p>
                </div>
              )}

              {selectedPurchase.status === "Received" && (
                <p className="rounded-xl bg-green-50 p-3 text-xs text-green-700">
                  Received on {formatDate(selectedPurchase.receivedAt)}.
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 p-4">
              <button
                type="button"
                onClick={() => setSelectedPurchase(null)}
                className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600"
              >
                Close
              </button>

              {selectedPurchase.status === "Ordered" && (
                <>
                  <button
                    type="button"
                    onClick={() => startEditPurchase(selectedPurchase)}
                    className="flex items-center gap-2 rounded-xl border border-purple-100 px-4 py-2 text-sm font-semibold text-[#7135A0] hover:bg-purple-50"
                  >
                    <Pencil size={16} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => deletePurchase(selectedPurchase)}
                    className="flex items-center gap-2 rounded-xl border border-red-100 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={16} />
                    Delete
                  </button>

                  <button
                    type="button"
                    onClick={() => receivePurchase(selectedPurchase)}
                    disabled={receivingId === selectedPurchase.id}
                    className="flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    {receivingId === selectedPurchase.id ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Truck size={16} />
                    )}
                    Receive Stock
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Purchases;
