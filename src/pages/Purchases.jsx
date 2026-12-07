import { useEffect, useMemo, useState } from "react";

import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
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
  Users,
} from "lucide-react";

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "—";

  const date = value.toDate
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const emptyForm = {
  supplier: "",
  supplierId: "",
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
  packSize: "",
  packUnit: "ml",
  variant: "",
  reorderLevel: "5",
  imageUrl: "",
};

const Purchases = () => {
  const managerId = auth.currentUser?.uid;

  const [products, setProducts] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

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

  // --------------------------------------------------
  // LOAD PRODUCTS, PURCHASES AND SUPPLIERS
  // --------------------------------------------------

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

    const suppliersQuery = query(
      collection(db, "suppliers"),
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
          const dateA = a.createdAt?.toMillis?.() || 0;
          const dateB = b.createdAt?.toMillis?.() || 0;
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

    const unsubscribeSuppliers = onSnapshot(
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
      },
      (err) => {
        console.error("Suppliers loading error:", err);
        setError(err.message || "Could not load suppliers.");
      }
    );

    return () => {
      unsubscribeProducts();
      unsubscribePurchases();
      unsubscribeSuppliers();
    };
  }, [managerId]);

  // --------------------------------------------------
  // DERIVED DATA
  // --------------------------------------------------

  const selectedProductData = products.find(
    (product) => product.id === selectedProduct
  );

  const availableProducts = products.filter(
    (product) => product.archived !== true
  );

  const selectedSupplier = suppliers.find(
    (supplier) => supplier.id === form.supplierId
  );

  const productDescription = (item) => {
    const details = [];

    if (item.packSize && item.packUnit) {
      details.push(`${item.packSize}${item.packUnit} each`);
    }

    if (item.variant) {
      details.push(`Variant: ${item.variant}`);
    }

    return details.join(" • ");
  };

  const getPurchaseProductNames = (purchase) =>
    (purchase.items || [])
      .map((item) => item.productName || item.name || "")
      .filter(Boolean)
      .join(" ");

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
        (sum, purchase) =>
          sum + Number(purchase.total || 0),
        0
      ),

      receivedValue: received.reduce(
        (sum, purchase) =>
          sum + Number(purchase.total || 0),
        0
      ),
    };
  }, [purchases]);

  // Search now includes product names.
  const filteredPurchases = useMemo(() => {
    return purchases.filter((purchase) => {
      const searchText = search.toLowerCase().trim();

      const matchesSearch =
        (purchase.supplier || "")
          .toLowerCase()
          .includes(searchText) ||
        (purchase.invoiceNumber || "")
          .toLowerCase()
          .includes(searchText) ||
        (purchase.purchaseNumber || "")
          .toLowerCase()
          .includes(searchText) ||
        getPurchaseProductNames(purchase)
          .toLowerCase()
          .includes(searchText);

      const matchesStatus =
        statusFilter === "All" ||
        purchase.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [purchases, search, statusFilter]);

  const purchaseTotal = cart.reduce(
    (sum, item) =>
      sum +
      Number(item.quantity) * Number(item.unitCost),
    0
  );

  // --------------------------------------------------
  // RESET FUNCTIONS
  // --------------------------------------------------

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

  // --------------------------------------------------
  // SUPPLIER SELECTION
  // --------------------------------------------------

  const handleSupplierChange = (supplierId) => {
    const supplier = suppliers.find(
      (item) => item.id === supplierId
    );

    setForm((previous) => ({
      ...previous,
      supplierId,
      supplier: supplier?.name || "",
    }));

    setNewProduct((previous) => ({
      ...previous,
      supplier: supplier?.name || "",
    }));
  };

  // --------------------------------------------------
  // EDIT PURCHASE
  // --------------------------------------------------

  const startEditPurchase = (purchase) => {
    if (!managerId || purchase.managerId !== managerId) {
      setError("You do not have permission to edit this purchase.");
      return;
    }

    if (purchase.status !== "Ordered") {
      setError("Only pending purchase orders can be edited.");
      return;
    }

    const matchingSupplier = suppliers.find(
      (supplier) =>
        supplier.id === purchase.supplierId ||
        supplier.name?.toLowerCase() ===
          purchase.supplier?.toLowerCase()
    );

    setError("");
    setSuccess("");
    setSelectedPurchase(null);
    setEditingPurchase(purchase);

    setForm({
      supplier: purchase.supplier || "",
      supplierId:
        matchingSupplier?.id ||
        (purchase.supplier ? "legacy" : ""),
      invoiceNumber: purchase.invoiceNumber || "",
      orderDate:
        purchase.orderDate ||
        new Date().toISOString().split("T")[0],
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

    setNewProduct({
      ...emptyNewProduct,
      supplier: purchase.supplier || "",
    });

    setProductMode("existing");
    setSelectedProduct("");
    setItemQuantity(1);
    setItemCost("");
    setShowForm(true);
  };

  // --------------------------------------------------
  // ADD EXISTING PRODUCT
  // --------------------------------------------------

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
      (selectedProductData.unit || "pieces") === "pieces" &&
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
                unitCost: cost,
                lineTotal:
                  (item.quantity + quantity) * cost,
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
          packSize: selectedProductData.packSize || null,
          packUnit: selectedProductData.packUnit || "",
          variant: selectedProductData.variant || "",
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

  // --------------------------------------------------
  // ADD NEW PRODUCT
  // --------------------------------------------------

  const addNewProductToCart = () => {
    setError("");

    const companyName = newProduct.companyName.trim();
    const name = newProduct.name.trim();
    const category = newProduct.category.trim();
    const sku = newProduct.sku.trim();
    const supplier = form.supplier.trim();

    const buyingPrice = Number(newProduct.buyingPrice);
    const sellingPrice = Number(newProduct.sellingPrice);
    const quantity = Number(itemQuantity);
    const reorderLevel = Number(newProduct.reorderLevel);

    const packSize =
      newProduct.packSize === ""
        ? null
        : Number(newProduct.packSize);

    const packUnit = newProduct.packUnit.trim();
    const variant = newProduct.variant.trim();

    if (!companyName || !name || !category) {
      setError(
        "Enter the company name, product name and category."
      );
      return;
    }

    if (!supplier) {
      setError(
        "Please select a supplier before adding a new product."
      );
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
        "Selling price is lower than buying price. Please confirm your prices."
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

    if (
      newProduct.packSize !== "" &&
      (!Number.isFinite(packSize) || packSize <= 0)
    ) {
      setError("Pack size must be greater than zero.");
      return;
    }

    if (newProduct.packSize !== "" && !packUnit) {
      setError(
        "Please select the pack size measurement unit."
      );
      return;
    }

    if (sku) {
      const duplicateSku = products.some(
        (product) =>
          product.sku?.toLowerCase() === sku.toLowerCase()
      );

      const duplicateCartSku = cart.some(
        (item) =>
          item.sku?.toLowerCase() === sku.toLowerCase()
      );

      if (duplicateSku || duplicateCartSku) {
        setError(
          "This product code already exists. Use a different SKU."
        );
        return;
      }
    }

    const temporaryId = doc(
      collection(db, "products")
    ).id;

    const productDetails = {
      companyName,
      name,
      sku,
      category,
      supplier,
      buyingPrice,
      sellingPrice,
      unit: newProduct.unit,
      packSize,
      packUnit: packSize === null ? "" : packUnit,
      variant,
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
        packSize: productDetails.packSize,
        packUnit: productDetails.packUnit,
        variant,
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
    setItemCost("");
  };

  const addItemToCart = () => {
    if (productMode === "new") {
      addNewProductToCart();
    } else {
      addExistingProduct();
    }
  };

  // --------------------------------------------------
  // REMOVE CART ITEM
  // --------------------------------------------------

  const removeCartItem = (productId) => {
    setCart((previous) =>
      previous.filter(
        (item) =>
          item.productId !== productId &&
          item.temporaryId !== productId
      )
    );
  };

  // --------------------------------------------------
  // CREATE OR UPDATE PURCHASE
  // --------------------------------------------------

  const createPurchase = async (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (saving) return;

    const currentManagerId = auth.currentUser?.uid;

    if (!currentManagerId) {
      setError("Please sign in again.");
      return;
    }

    if (!form.supplier.trim() || !form.supplierId) {
      setError("Please select a registered supplier.");
      return;
    }

    if (
      form.supplierId === "legacy" ||
      !suppliers.some(
        (supplier) => supplier.id === form.supplierId
      )
    ) {
      setError("Please select a valid registered supplier.");
      return;
    }

    if (!form.orderDate) {
      setError("Please select the purchase date.");
      return;
    }

    if (cart.length === 0) {
      setError("Add at least one product to the purchase.");
      return;
    }

    for (const item of cart) {
      if (
        !item.productId ||
        !Number.isFinite(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        !Number.isFinite(Number(item.unitCost)) ||
        Number(item.unitCost) < 0
      ) {
        setError(
          `Please check the quantity and buying price for ${item.productName || "a product"}.`
        );
        return;
      }
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const batch = writeBatch(db);
      const savedItems = [];

      for (const item of cart) {
        let productId = item.productId;

        if (item.isNewProduct) {
          productId = item.temporaryId || item.productId;

          const productRef = doc(
            db,
            "products",
            productId
          );

          const details = item.newProductDetails;

          if (!details) {
            throw new Error(
              `Product details are missing for ${item.productName}.`
            );
          }

          batch.set(productRef, {
            ...details,
            supplier: form.supplier.trim(),
            quantity: 0,
            managerId: currentManagerId,
            archived: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        savedItems.push({
          productId,
          productName: item.productName,
          sku: item.sku || "",
          companyName: item.companyName || "",
          unit: item.unit || "pieces",
          packSize: item.packSize || null,
          packUnit: item.packUnit || "",
          variant: item.variant || "",
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost),
          lineTotal:
            Number(item.quantity) * Number(item.unitCost),
        });
      }

      const total = savedItems.reduce(
        (sum, item) => sum + item.lineTotal,
        0
      );

      const purchaseData = {
        supplier: form.supplier.trim(),
        supplierId: form.supplierId,
        invoiceNumber: form.invoiceNumber.trim(),
        orderDate: form.orderDate,
        notes: form.notes.trim(),
        items: savedItems,

        itemCount: savedItems.reduce(
          (sum, item) => sum + item.quantity,
          0
        ),

        total,
        updatedAt: serverTimestamp(),
      };

      if (editingPurchase) {
        if (editingPurchase.managerId !== currentManagerId) {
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
        const purchaseRef = doc(
          collection(db, "purchases")
        );

        batch.set(purchaseRef, {
          ...purchaseData,
          purchaseNumber: `PUR-${Date.now()}`,
          status: "Ordered",
          managerId: currentManagerId,
          createdBy: auth.currentUser.email || currentManagerId,
          createdByUid: currentManagerId,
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
          ? "Purchase order updated successfully."
          : addedNewProducts
            ? "Purchase order created successfully. New products have been registered. Stock will update when delivery is received."
            : "Purchase order created successfully. Stock will update when delivery is received."
      );
    } catch (err) {
      console.error("PURCHASE ORDER SAVE ERROR:", err);

      setError(
        err.code === "permission-denied"
          ? "Firestore denied this operation. Please check your Firestore security rules."
          : err.message || "Could not save purchase order. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // DELETE PURCHASE
  // --------------------------------------------------

  const deletePurchase = async (purchase) => {
    if (!managerId || purchase.managerId !== managerId) {
      setError(
        "You do not have permission to delete this purchase."
      );
      return;
    }

    if (purchase.status !== "Ordered") {
      setError(
        "Only pending purchase orders can be deleted."
      );
      return;
    }

    const confirmed = window.confirm(
      `Delete purchase ${purchase.purchaseNumber || ""}?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await deleteDoc(
        doc(db, "purchases", purchase.id)
      );

      if (selectedPurchase?.id === purchase.id) {
        setSelectedPurchase(null);
      }

      setSuccess("Purchase order deleted successfully.");
    } catch (err) {
      console.error("Delete purchase error:", err);
      setError(
        err.message || "Could not delete purchase order."
      );
    }
  };

  // --------------------------------------------------
  // RECEIVE PURCHASE AND UPDATE STOCK
  // --------------------------------------------------

  const receivePurchase = async (purchase) => {
    const currentManagerId = auth.currentUser?.uid;

    if (!currentManagerId) {
      setError("Please sign in again.");
      return;
    }

    const confirmed = window.confirm(
      `Mark ${purchase.purchaseNumber || "this purchase"} as received? This will add its quantities to stock.`
    );

    if (!confirmed) return;

    setReceivingId(purchase.id);
    setError("");
    setSuccess("");

    try {
      const purchaseRef = doc(
        db,
        "purchases",
        purchase.id
      );

      await runTransaction(db, async (transaction) => {
        const purchaseSnapshot =
          await transaction.get(purchaseRef);

        if (!purchaseSnapshot.exists()) {
          throw new Error(
            "This purchase order no longer exists."
          );
        }

        const savedPurchase = purchaseSnapshot.data();

        if (savedPurchase.managerId !== currentManagerId) {
          throw new Error(
            "You do not have permission to receive this purchase."
          );
        }

        if (savedPurchase.status !== "Ordered") {
          throw new Error(
            "This purchase has already been processed."
          );
        }

        const items = savedPurchase.items || [];

        if (items.length === 0) {
          throw new Error("This purchase has no products.");
        }

        const productSnapshots = [];

        // Complete all reads before transaction writes.
        for (const item of items) {
          if (!item.productId) {
            throw new Error(
              `Missing product reference for ${item.productName || "an item"}.`
            );
          }

          const productRef = doc(
            db,
            "products",
            item.productId
          );

          const productSnapshot =
            await transaction.get(productRef);

          if (!productSnapshot.exists()) {
            throw new Error(
              `${item.productName || "A product"} no longer exists.`
            );
          }

          const productData = productSnapshot.data();

          if (productData.managerId !== currentManagerId) {
            throw new Error(
              `You do not own ${item.productName || "this product"}.`
            );
          }

          const quantity = Number(item.quantity);

          if (!Number.isFinite(quantity) || quantity <= 0) {
            throw new Error(
              "A purchase contains an invalid quantity."
            );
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

        productSnapshots.forEach((entry) => {
          const previousQuantity =
            Number(entry.data.quantity) || 0;

          const newQuantity =
            previousQuantity + entry.quantity;

          const movementRef = doc(
            collection(db, "stockMovements")
          );

          transaction.update(entry.ref, {
            quantity: newQuantity,
            updatedAt: serverTimestamp(),
          });

          transaction.set(movementRef, {
            productId: entry.item.productId,
            productName:
              entry.item.productName ||
              entry.data.name ||
              "",
            sku:
              entry.item.sku ||
              entry.data.sku ||
              "",
            companyName:
              entry.item.companyName ||
              entry.data.companyName ||
              "",
            packSize:
              entry.item.packSize ||
              entry.data.packSize ||
              null,
            packUnit:
              entry.item.packUnit ||
              entry.data.packUnit ||
              "",
            variant:
              entry.item.variant ||
              entry.data.variant ||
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
            managerId: currentManagerId,
            recordedBy:
              auth.currentUser?.email || currentManagerId,
            recordedByUid: currentManagerId,
            createdAt: serverTimestamp(),
          });
        });

        transaction.update(purchaseRef, {
          status: "Received",
          receivedAt: serverTimestamp(),
          receivedBy:
            auth.currentUser?.email || currentManagerId,
          receivedByUid: currentManagerId,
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

  // --------------------------------------------------
  // STATUS STYLING
  // --------------------------------------------------

  const statusStyle = (status) => {
    if (status === "Received") {
      return "bg-green-50 text-green-700";
    }

    if (status === "Cancelled") {
      return "bg-red-50 text-red-700";
    }

    return "bg-amber-50 text-amber-700";
  };

  // --------------------------------------------------
  // PAGE UI
  // --------------------------------------------------

  return (
    <div className="min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-5">

      {/* HEADER */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#321047] sm:text-3xl">
            Purchases
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage supplier orders and incoming stock.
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
          className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#5D2788]"
        >
          <Plus size={18} />
          New Purchase
        </button>
      </div>

      {/* ALERTS */}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />

          <span className="min-w-0 flex-1 break-words">
            {error}
          </span>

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

          <span className="min-w-0 flex-1">
            {success}
          </span>

          <button
            type="button"
            onClick={() => setSuccess("")}
            className="ml-auto"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Purchases",
            value: stats.total,
            description: "All recorded purchase orders",
            icon: ShoppingBag,
            color: "text-[#7135A0]",
          },
          {
            label: "Pending Orders",
            value: stats.ordered,
            description: `${money(stats.pendingValue)} awaiting delivery`,
            icon: Clock,
            color: "text-amber-600",
          },
          {
            label: "Received Orders",
            value: stats.received,
            description: `${money(stats.receivedValue)} received`,
            icon: CheckCircle,
            color: "text-green-600",
          },
          {
            label: "Inventory Orders",
            value: stats.ordered + stats.received,
            description: "Excludes cancelled orders",
            icon: Package,
            color: "text-[#7135A0]",
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  {item.label}
                </span>

                <Icon size={21} className={item.color} />
              </div>

              <h2 className="text-2xl font-bold text-[#321047]">
                {item.value}
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* PURCHASE HISTORY */}
      <section className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">

        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-bold text-[#321047]">
              Purchase History
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Track supplier orders, products and delivery status.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex items-center gap-2 rounded-xl border border-purple-100 px-3 py-2">
              <Search size={17} className="text-gray-400" />

              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search supplier, product..."
                className="w-full min-w-0 bg-transparent text-sm outline-none sm:w-56"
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
            <table className="w-full min-w-[1150px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Purchase No.</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Product Name</th>
                  <th className="px-4 py-3">Order Date</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Total Cost</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredPurchases.map((purchase) => (
                  <tr
                    key={purchase.id}
                    className="align-top hover:bg-purple-50/40"
                  >
                    <td className="px-4 py-4">
                      <p className="font-semibold text-[#321047]">
                        {purchase.purchaseNumber || "—"}
                      </p>

                      <p className="mt-1 text-xs text-gray-400">
                        {purchase.invoiceNumber || "No invoice reference"}
                      </p>
                    </td>

                    <td className="px-4 py-4 font-medium text-gray-700">
                      {purchase.supplier || "—"}
                    </td>

                    {/* NEW PRODUCT NAME COLUMN */}
                    <td className="max-w-[280px] px-4 py-4">
                      <div className="space-y-3">
                        {(purchase.items || []).length > 0 ? (
                          purchase.items.map((item, index) => (
                            <div
                              key={`${item.productId || item.productName || "product"}-${index}`}
                              className="border-b border-gray-100 pb-2 last:border-0 last:pb-0"
                            >
                              <p className="font-semibold text-[#321047]">
                                {item.productName || item.name || "Unnamed Product"}
                              </p>

                              {productDescription(item) && (
                                <p className="mt-1 text-xs text-[#7135A0]">
                                  {productDescription(item)}
                                </p>
                              )}

                              <p className="mt-1 text-xs text-gray-500">
                                Qty: {item.quantity} {item.unit || "pieces"}
                              </p>

                              {item.sku && (
                                <p className="mt-1 text-xs text-gray-400">
                                  SKU: {item.sku}
                                </p>
                              )}
                            </div>
                          ))
                        ) : (
                          <span className="text-gray-400">
                            No products recorded
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-4 text-gray-500">
                      {purchase.orderDate
                        ? formatDate(purchase.orderDate)
                        : formatDate(purchase.createdAt)}
                    </td>

                    <td className="px-4 py-4 text-gray-600">
                      {purchase.itemCount ||
                        purchase.items?.length ||
                        0} units
                    </td>

                    <td className="px-4 py-4 font-semibold text-[#321047]">
                      {money(purchase.total)}
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(purchase.status)}`}
                      >
                        {purchase.status === "Ordered"
                          ? "Pending"
                          : purchase.status}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedPurchase(purchase)
                          }
                          title="View purchase"
                          className="rounded-lg border border-purple-100 p-2 text-[#7135A0] hover:bg-purple-50"
                        >
                          <Eye size={16} />
                        </button>

                        {purchase.status === "Ordered" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                startEditPurchase(purchase)
                              }
                              title="Edit purchase"
                              className="rounded-lg border border-purple-100 p-2 text-[#7135A0] hover:bg-purple-50"
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                deletePurchase(purchase)
                              }
                              title="Delete purchase"
                              className="rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                receivePurchase(purchase)
                              }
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

      {/* CREATE / EDIT PURCHASE MODAL */}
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
                  Record products, pack sizes and product variants.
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

            <form onSubmit={createPurchase} noValidate>
              <div className="max-h-[70vh] space-y-5 overflow-y-auto p-4 sm:p-5">

                {/* PURCHASE INFORMATION */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#321047]">
                      Supplier Name *
                    </label>

                    <select
                      required
                      value={form.supplierId}
                      onChange={(e) =>
                        handleSupplierChange(e.target.value)
                      }
                      className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                    >
                      <option value="">Select a supplier</option>

                      {form.supplierId === "legacy" && (
                        <option value="legacy">
                          {form.supplier} (previous supplier)
                        </option>
                      )}

                      {suppliers.map((supplier) => (
                        <option
                          key={supplier.id}
                          value={supplier.id}
                        >
                          {supplier.name}
                        </option>
                      ))}
                    </select>

                    {suppliers.length === 0 ? (
                      <p className="mt-2 flex items-center gap-1 text-xs text-amber-600">
                        <Users size={14} />
                        Add a supplier on the Suppliers page first.
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-gray-400">
                        Select from your registered suppliers.
                      </p>
                    )}

                    {selectedSupplier?.phone && (
                      <p className="mt-1 text-xs text-gray-500">
                        Contact: {selectedSupplier.phone}
                      </p>
                    )}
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

                {/* PRODUCT SELECTION */}
                <div className="border-t border-gray-100 pt-4">
                  <h3 className="mb-4 font-bold text-[#321047]">
                    Add Products
                  </h3>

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
                          supplier: form.supplier,
                        }));
                      }}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${
                        productMode === "new"
                          ? "border-[#7135A0] bg-purple-50 text-[#7135A0]"
                          : "border-gray-200 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      <PackagePlus size={16} />
                      Register New Product
                    </button>
                  </div>

                  {/* EXISTING PRODUCT */}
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
                              <option
                                key={product.id}
                                value={product.id}
                              >
                                {product.name}
                                {product.variant
                                  ? ` - ${product.variant}`
                                  : ""}
                                {product.packSize
                                  ? ` (${product.packSize}${product.packUnit || ""})`
                                  : ""}
                                {product.sku
                                  ? ` [${product.sku}]`
                                  : ""}
                                {" — "}
                                Stock: {product.quantity || 0}{" "}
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
                              <strong>Stock unit:</strong>{" "}
                              {selectedProductData.unit || "pieces"}
                            </p>

                            <p className="mt-1">
                              <strong>Pack size:</strong>{" "}
                              {selectedProductData.packSize
                                ? `${selectedProductData.packSize} ${selectedProductData.packUnit || ""} each`
                                : "Not specified"}
                            </p>

                            <p className="mt-1">
                              <strong>Colour / Variant:</strong>{" "}
                              {selectedProductData.variant || "Not specified"}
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

                  {/* NEW PRODUCT */}
                  {productMode === "new" && (
                    <div className="space-y-4 rounded-xl border border-purple-100 bg-[#FAF7FC] p-4">

                      <div className="flex items-start gap-2 rounded-lg bg-purple-100/60 p-3 text-xs leading-5 text-[#4A1E65]">
                        <PackagePlus size={18} className="mt-0.5 shrink-0" />

                        <p>
                          Register the product below. Pack size describes
                          one individual container or pack. Quantity is
                          the number of pieces you are ordering.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Company / Brand Name *
                          </label>

                          <input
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
                            value={newProduct.name}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                name: e.target.value,
                              }))
                            }
                            placeholder="e.g. Shampoo"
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
                            placeholder="e.g. SH-250"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Category *
                          </label>

                          <input
                            value={newProduct.category}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                category: e.target.value,
                              }))
                            }
                            placeholder="e.g. Haircare"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Supplier
                          </label>

                          <input
                            value={form.supplier}
                            readOnly
                            placeholder="Select a supplier above"
                            className="w-full rounded-xl border border-purple-100 bg-gray-100 px-3 py-3 text-sm text-gray-600 outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Stock Measurement Unit *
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
                           
                          </select>
                        </div>

                        {/* PACK SIZE */}
                        <div className="sm:col-span-2 rounded-xl border border-purple-100 bg-white p-3">
                          <p className="mb-3 text-xs font-bold text-[#321047]">
                            Pack Size (Optional)
                          </p>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="mb-2 block text-xs font-semibold text-gray-600">
                                Size per piece
                              </label>

                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={newProduct.packSize}
                                onChange={(e) =>
                                  setNewProduct((previous) => ({
                                    ...previous,
                                    packSize: e.target.value,
                                  }))
                                }
                                placeholder="e.g. 250"
                                className="w-full rounded-xl border border-purple-100 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-xs font-semibold text-gray-600">
                                Pack measurement
                              </label>

                              <select
                                value={newProduct.packUnit}
                                onChange={(e) =>
                                  setNewProduct((previous) => ({
                                    ...previous,
                                    packUnit: e.target.value,
                                  }))
                                }
                                className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                              >
                                <option value="ml">Millilitres (ml)</option>
                                <option value="L">Litres (L)</option>
                                <option value="g">Grams (g)</option>
                                <option value="kg">Kilograms (kg)</option>
                              </select>
                            </div>
                          </div>

                          <p className="mt-2 text-xs text-gray-400">
                            Example: 250 ml means every individual bottle contains 250 ml.
                          </p>
                        </div>

                        {/* COLOUR / VARIANT */}
                        <div className="sm:col-span-2">
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Colour / Variant (Optional)
                          </label>

                          <input
                            value={newProduct.variant}
                            onChange={(e) =>
                              setNewProduct((previous) => ({
                                ...previous,
                                variant: e.target.value,
                              }))
                            }
                            placeholder="e.g. 99J, 1B, 27, Black"
                            className="w-full rounded-xl border border-purple-100 bg-white px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                          />

                          <p className="mt-1 text-xs text-gray-400">
                            Useful for braid colours, shades, sizes and other product variations.
                          </p>
                        </div>

                        <div>
                          <label className="mb-2 block text-xs font-semibold text-[#321047]">
                            Buying Price / Piece (KSh) *
                          </label>

                          <input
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
                            Selling Price / Piece (KSh) *
                          </label>

                          <input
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
                            type="number"
                            min="0.01"
                            step={
                              newProduct.unit === "pieces"
                                ? "1"
                                : "any"
                            }
                            value={itemQuantity}
                            onChange={(e) =>
                              setItemQuantity(e.target.value)
                            }
                            placeholder="e.g. 3"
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
                              Expected profit per piece:{" "}
                            </span>

                            <strong className="text-green-700">
                              {money(
                                Number(newProduct.sellingPrice) -
                                  Number(newProduct.buyingPrice)
                              )}
                            </strong>
                          </div>
                        )}

                      <button
                        type="button"
                        onClick={addItemToCart}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#321047] px-4 py-3 text-sm font-semibold text-white hover:bg-[#4A1E65]"
                      >
                        <Plus size={17} />
                        Add New Product to Purchase
                      </button>
                    </div>
                  )}
                </div>

                {/* PURCHASE ITEMS */}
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

                            {productDescription(item) && (
                              <p className="mt-1 text-xs font-medium text-[#7135A0]">
                                {productDescription(item)}
                              </p>
                            )}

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

                {/* INFORMATION */}
                <div className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                  <strong>Important:</strong> New products are registered
                  with zero stock when you save the purchase. Existing
                  product stock is also unchanged. Use the Receive button
                  when the delivery arrives. Pack sizes describe each
                  piece; they are not added to the stock quantity.
                </div>
              </div>

              {/* FORM BUTTONS */}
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

      {/* PURCHASE DETAILS MODAL */}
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
                  <p className="text-xs text-gray-400">
                    Supplier
                  </p>

                  <p className="mt-1 font-semibold text-[#321047]">
                    {selectedPurchase.supplier}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-400">
                    Purchase Date
                  </p>

                  <p className="mt-1 font-semibold text-[#321047]">
                    {formatDate(selectedPurchase.orderDate)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-400">
                    Invoice Reference
                  </p>

                  <p className="mt-1 font-semibold text-[#321047]">
                    {selectedPurchase.invoiceNumber || "—"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-400">
                    Status
                  </p>

                  <p className="mt-1">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(selectedPurchase.status)}`}
                    >
                      {selectedPurchase.status}
                    </span>
                  </p>
                </div>
              </div>

              {/* PURCHASED PRODUCTS */}
              <div className="overflow-hidden rounded-xl border border-purple-100">
                <div className="bg-[#FAF7FC] px-3 py-3 text-xs font-bold uppercase text-gray-500">
                  Purchased Products
                </div>

                <div className="divide-y divide-gray-100">
                  {(selectedPurchase.items || []).map(
                    (item, index) => (
                      <div
                        key={`${item.productId}-${index}`}
                        className="flex items-center justify-between gap-3 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#321047]">
                            {item.productName || item.name || "Unnamed Product"}
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            {item.quantity} {item.unit || "pieces"} ×{" "}
                            {money(item.unitCost)}
                          </p>

                          {productDescription(item) && (
                            <p className="mt-1 text-xs font-medium text-[#7135A0]">
                              {productDescription(item)}
                            </p>
                          )}

                          {item.sku && (
                            <p className="mt-1 text-xs text-gray-400">
                              SKU: {item.sku}
                            </p>
                          )}
                        </div>

                        <p className="shrink-0 text-sm font-semibold text-[#321047]">
                          {money(item.lineTotal)}
                        </p>
                      </div>
                    )
                  )}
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

            {/* DETAILS BUTTONS */}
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
                    onClick={() =>
                      startEditPurchase(selectedPurchase)
                    }
                    className="flex items-center gap-2 rounded-xl border border-purple-100 px-4 py-2 text-sm font-semibold text-[#7135A0] hover:bg-purple-50"
                  >
                    <Pencil size={16} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      deletePurchase(selectedPurchase)
                    }
                    className="flex items-center gap-2 rounded-xl border border-red-100 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={16} />
                    Delete
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      receivePurchase(selectedPurchase)
                    }
                    disabled={
                      receivingId === selectedPurchase.id
                    }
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
};

export default Purchases;