
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { onAuthStateChanged } from "firebase/auth";

import { auth, db } from "../firebase";

import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Package,
  Receipt,
  Banknote,
  CreditCard,
  Smartphone,
  TrendingUp,
  CalendarDays,
  User,
  X,
  Loader2,
  AlertCircle,
  CheckCircle,
  Printer,
  Eye,
  RefreshCw,
  ShoppingBag,
  Percent,
} from "lucide-react";

const BUSINESS_ID = "havens-beauty-hub";

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (timestamp) => {
  if (!timestamp) return "Just now";

  const date = timestamp?.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const paymentOptions = [
  { value: "Cash", label: "Cash", icon: Banknote },
  { value: "Card", label: "Card", icon: CreditCard },
  { value: "M-Pesa", label: "M-Pesa", icon: Smartphone },
];

function Sales() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);

  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);

  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showPOS, setShowPOS] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const [productSearch, setProductSearch] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");

  const [cart, setCart] = useState([]);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentReference, setPaymentReference] = useState("");

  const [amountReceived, setAmountReceived] = useState("");
  const [discount, setDiscount] = useState("0");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ------------------------------------------------
  // AUTHENTICATION AND USER PROFILE
  // ------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setProfile(null);

      if (!currentUser) {
        setError("Please sign in to access the sales page.");
        setLoading(false);
        setProductsLoading(false);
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
          !["admin", "manager", "staff"].includes(userProfile.role)
        ) {
          throw new Error(
            "Your account does not have permission to access sales."
          );
        }

        if (cancelled) return;

        setProfile(userProfile);
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to verify your account.");
          setLoading(false);
          setProductsLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // ------------------------------------------------
  // LOAD PRODUCTS AND SALES
  // ------------------------------------------------

  useEffect(() => {
    if (!user || !profile) return;

    setProductsLoading(true);
    setLoading(true);

    const productsQuery = query(
      collection(db, "products"),
      where("businessId", "==", BUSINESS_ID)
    );

    const salesConstraints = [
      where("businessId", "==", BUSINESS_ID),
    ];

    if (profile.role === "staff") {
      salesConstraints.push(
        where("staffId", "==", user.uid)
      );
    }

    const salesQuery = query(
      collection(db, "sales"),
      ...salesConstraints
    );

    const unsubscribeProducts = onSnapshot(
      productsQuery,
      (snapshot) => {
        const records = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
          stockQuantity: Number(
            item.data().stockQuantity ?? item.data().quantity ?? 0
          ),
        }));

        records.sort((a, b) =>
          String(a.name || "").localeCompare(String(b.name || ""))
        );

        setProducts(records);
        setProductsLoading(false);
      },
      (err) => {
        console.error("Products loading error:", err);
        setError(
          "Unable to load products. Check your Firestore permissions."
        );
        setProductsLoading(false);
      }
    );

    const unsubscribeSales = onSnapshot(
      salesQuery,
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

        setSales(records);
        setLoading(false);
      },
      (err) => {
        console.error("Sales loading error:", err);
        setError(
          "Unable to load sales history. Check your Firestore permissions."
        );
        setLoading(false);
      }
    );

    return () => {
      unsubscribeProducts();
      unsubscribeSales();
    };
  }, [user, profile]);

  // ------------------------------------------------
  // PRODUCT SEARCH
  // ------------------------------------------------

  const availableProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase();

    return products.filter((product) => {
      const stock = Number(product.stockQuantity) || 0;

      const matchesSearch =
        !term ||
        String(product.name || "").toLowerCase().includes(term) ||
        String(product.sku || "").toLowerCase().includes(term) ||
        String(product.barcode || "").toLowerCase().includes(term) ||
        String(product.companyName || "").toLowerCase().includes(term);

      return stock > 0 && matchesSearch;
    });
  }, [products, productSearch]);

  // ------------------------------------------------
  // CART MANAGEMENT
  // ------------------------------------------------

  const addProduct = (product) => {
    setError("");
    setSuccess("");

    if (!product) return;

    if (Number(product.stockQuantity) <= 0) {
      setError("This product is out of stock.");
      return;
    }

    const existing = cart.find(
      (item) => item.productId === product.id
    );

    if (existing) {
      if (existing.quantity >= product.stockQuantity) {
        setError("You have reached the available stock quantity.");
        return;
      }

      setCart((previous) =>
        previous.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );

      return;
    }

    setCart((previous) => [
      ...previous,
      {
        productId: product.id,
        name: product.name || "Unnamed product",
        sku: product.sku || "",
        companyName: product.companyName || "",
        quantity: 1,
        availableQuantity: Number(product.stockQuantity) || 0,
        sellingPrice: Number(product.sellingPrice) || 0,
      },
    ]);
  };

  const updateQuantity = (productId, value) => {
    const quantity = Math.floor(Number(value));

    setCart((previous) =>
      previous.map((item) => {
        if (item.productId !== productId) return item;

        return {
          ...item,
          quantity: Math.max(
            1,
            Math.min(quantity || 1, item.availableQuantity)
          ),
        };
      })
    );
  };

  const removeProduct = (productId) => {
    setCart((previous) =>
      previous.filter((item) => item.productId !== productId)
    );
  };

  const clearCart = () => {
    setCart([]);
    setDiscount("0");
    setAmountReceived("");
  };

  // ------------------------------------------------
  // TOTALS
  // ------------------------------------------------

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (total, item) =>
          total + item.quantity * item.sellingPrice,
        0
      ),
    [cart]
  );

  const discountAmount = Math.min(
    subtotal,
    Math.max(0, Number(discount) || 0)
  );

  const total = Math.max(0, subtotal - discountAmount);

  const totalItems = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const change =
    paymentMethod === "Cash"
      ? Math.max(0, (Number(amountReceived) || 0) - total)
      : 0;

  const insufficientCash =
    paymentMethod === "Cash" &&
    amountReceived !== "" &&
    Number(amountReceived) < total;

  // ------------------------------------------------
  // COMPLETE SALE - FIRESTORE ONLY
  // ------------------------------------------------

  const recordSale = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!user || !profile) {
      setError("Your account could not be verified.");
      return;
    }

    if (cart.length === 0) {
      setError("Add at least one product to the cart.");
      return;
    }

    if (total <= 0) {
      setError("The sale total must be greater than zero.");
      return;
    }

    if (
      paymentMethod === "M-Pesa" &&
      !paymentReference.trim()
    ) {
      setError("Enter the M-Pesa transaction reference.");
      return;
    }

    if (
      paymentMethod === "Cash" &&
      (amountReceived === "" || Number(amountReceived) < total)
    ) {
      setError("The amount received is not enough to complete this sale.");
      return;
    }

    if (
      !Number.isFinite(discountAmount) ||
      discountAmount < 0 ||
      discountAmount > subtotal
    ) {
      setError("Please enter a valid discount.");
      return;
    }

    setSaving(true);

    try {
      const saleRef = doc(collection(db, "sales"));
      const receiptNumber = `HH-${Date.now()}-${Math.floor(
        Math.random() * 1000
      )}`;

      const movementRefs = cart.map(() =>
        doc(collection(db, "stockMovements"))
      );

      const amountPaid =
        paymentMethod === "Cash"
          ? Number(amountReceived)
          : total;

      const saleChange =
        paymentMethod === "Cash"
          ? Math.max(0, amountPaid - total)
          : 0;

      const completedSale = await runTransaction(
        db,
        async (transaction) => {
          const productSnapshots = [];

          // All reads must happen before transaction writes.
          for (const item of cart) {
            const productRef = doc(db, "products", item.productId);
            const productSnapshot = await transaction.get(productRef);

            if (!productSnapshot.exists()) {
              throw new Error(
                `Product "${item.name}" no longer exists.`
              );
            }

            const productData = productSnapshot.data();

            if (productData.businessId !== BUSINESS_ID) {
              throw new Error(
                `Product "${item.name}" does not belong to this business.`
              );
            }

            const currentStock = Number(
              productData.stockQuantity ?? productData.quantity ?? 0
            );

            if (currentStock < item.quantity) {
              throw new Error(
                `Insufficient stock for ${item.name}. Available stock: ${currentStock}.`
              );
            }

            const currentSellingPrice = Number(
              productData.sellingPrice || 0
            );

            if (currentSellingPrice !== Number(item.sellingPrice)) {
              throw new Error(
                `The selling price of ${item.name} has changed. Please refresh and add the product again.`
              );
            }

            productSnapshots.push({
              item,
              productRef,
              productData,
              previousQuantity: currentStock,
              newQuantity: currentStock - item.quantity,
            });
          }

          // ------------------------------------------------
          // HISTORICAL BUYING-COST SNAPSHOT
          // ------------------------------------------------

          // Capture the product buying price at the exact time
          // the sale is completed. This prevents future buying-price
          // changes from altering historical profit calculations.

          const saleItems = productSnapshots.map((record) => {
            const { item, productData } = record;

            const rawBuyingPrice = productData.buyingPrice;

            const hasValidCost =
              rawBuyingPrice !== null &&
              rawBuyingPrice !== undefined &&
              rawBuyingPrice !== "" &&
              Number.isFinite(Number(rawBuyingPrice)) &&
              Number(rawBuyingPrice) >= 0;

            const unitCost = hasValidCost
              ? Number(rawBuyingPrice)
              : null;

            return {
              productId: item.productId,
              productName: item.name,
              name: item.name,
              sku: item.sku,
              companyName: item.companyName,

              quantity: Number(item.quantity),
              sellingPrice: Number(item.sellingPrice),
              lineTotal:
                Number(item.quantity) * Number(item.sellingPrice),

              // Historical buying-cost snapshot
              unitCost,

              lineCost:
                unitCost !== null
                  ? unitCost * Number(item.quantity)
                  : null,

              costAvailable: unitCost !== null,

              // Identifies costs that were previously estimated
              unitCostEstimated:
                productData.buyingPriceEstimated === true,
            };
          });

          // ------------------------------------------------
          // SALE DATA
          // ------------------------------------------------

          const saleData = {
            businessId: BUSINESS_ID,
            receiptNumber,

            items: saleItems,
            itemCount: totalItems,

            subtotal,
            discount: discountAmount,
            total,

            paymentMethod,
            paymentReference: paymentReference.trim(),

            amountReceived: amountPaid,
            change: saleChange,

            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),

            staffId: user.uid,
            recordedByUid: user.uid,
            recordedBy:
              profile.fullName ||
              profile.name ||
              profile.displayName ||
              user.email ||
              "Staff",

            createdAt: serverTimestamp(),
          };

          // ------------------------------------------------
          // STOCK DEDUCTION AND MOVEMENTS
          // ------------------------------------------------

          productSnapshots.forEach((record, index) => {
            const {
              item,
              productRef,
              previousQuantity,
              newQuantity,
            } = record;

            transaction.update(productRef, {
              stockQuantity: newQuantity,
              quantity: newQuantity,
              updatedAt: serverTimestamp(),
            });

            const movementRef = movementRefs[index];

            transaction.set(movementRef, {
              businessId: BUSINESS_ID,
              productId: item.productId,
              productName: item.name,
              sku: item.sku,

              type: "Stock Out",
              quantity: item.quantity,

              previousQuantity,
              newQuantity,

              reason: "Sale",
              reference: receiptNumber,

              managerId: user.uid,
              recordedBy: saleData.recordedBy,
              recordedByUid: user.uid,

              createdAt: serverTimestamp(),
            });
          });

          transaction.set(saleRef, saleData);

          return {
            ...saleData,
            id: saleRef.id,
            items: saleItems,
            createdAt: new Date(),
          };
        }
      );

      setSelectedReceipt({
        ...completedSale,
        id: saleRef.id,
      });

      setSuccess(
        `Sale completed successfully. Receipt: ${receiptNumber}`
      );

      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setPaymentMethod("Cash");
      setPaymentReference("");
      setAmountReceived("");
      setDiscount("0");
      setProductSearch("");
      setShowPOS(false);
    } catch (err) {
      console.error("Sale processing error:", err);

      setError(
        err.message || "Unable to complete the sale. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------------
  // SALES HISTORY AND REPORTING
  // ------------------------------------------------

  const filteredSales = useMemo(() => {
    const term = historySearch.trim().toLowerCase();

    return sales.filter((sale) => {
      const matchesSearch =
        !term ||
        String(sale.receiptNumber || "").toLowerCase().includes(term) ||
        String(sale.customerName || "").toLowerCase().includes(term) ||
        String(sale.customerPhone || "").toLowerCase().includes(term) ||
        String(sale.paymentReference || "").toLowerCase().includes(term);

      const matchesPayment =
        paymentFilter === "All" ||
        sale.paymentMethod === paymentFilter;

      let matchesDate = true;

      if (dateFilter) {
        const date = sale.createdAt?.toDate
          ? sale.createdAt.toDate()
          : new Date(sale.createdAt);

        if (!Number.isNaN(date.getTime())) {
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, "0");
          const day = String(date.getDate()).padStart(2, "0");

          matchesDate = `${year}-${month}-${day}` === dateFilter;
        } else {
          matchesDate = false;
        }
      }

      return matchesSearch && matchesPayment && matchesDate;
    });
  }, [sales, historySearch, paymentFilter, dateFilter]);

  const today = new Date().toLocaleDateString("en-CA");

  const todaysSales = sales.filter((sale) => {
    const date = sale.createdAt?.toDate
      ? sale.createdAt.toDate()
      : new Date(sale.createdAt);

    return (
      !Number.isNaN(date.getTime()) &&
      date.toLocaleDateString("en-CA") === today
    );
  });

  // Only revenue and transactions are displayed in the daily summary.
  const todayTotals = todaysSales.reduce(
    (totals, sale) => {
      totals.revenue += Number(sale.total) || 0;
      totals.transactions += 1;

      if (sale.paymentMethod === "Cash") {
        totals.cash += Number(sale.total) || 0;
      }

      if (sale.paymentMethod === "Card") {
        totals.card += Number(sale.total) || 0;
      }

      if (sale.paymentMethod === "M-Pesa") {
        totals.mpesa += Number(sale.total) || 0;
      }

      return totals;
    },
    {
      revenue: 0,
      transactions: 0,
      cash: 0,
      card: 0,
      mpesa: 0,
    }
  );

  // ------------------------------------------------
  // PRINT RECEIPT
  // ------------------------------------------------

  const printReceipt = () => {
    if (!selectedReceipt) return;
    window.print();
  };

  // ------------------------------------------------
  // RESET POS
  // ------------------------------------------------

  const openPOS = () => {
    setError("");
    setSuccess("");
    setShowPOS(true);
  };

  const closePOS = () => {
    if (saving) return;

    setShowPOS(false);
    setError("");
  };

  // ------------------------------------------------
  // RECEIPT VIEW
  // ------------------------------------------------

  const ReceiptContent = ({ sale }) => (
    <div className="receipt-paper mx-auto w-full max-w-[340px] bg-white p-5 text-black">
      <div className="text-center">
        <h2 className="text-xl font-black">
          HAVENS BEAUTY HUB
        </h2>
        <p className="mt-1 text-xs">Sales Receipt</p>
        <p className="mt-1 text-xs">
          Thank you for shopping with us
        </p>
      </div>

      <div className="my-4 border-t border-dashed border-gray-400" />

      <div className="space-y-1 text-xs">
        <div className="flex justify-between gap-2">
          <span>Receipt No:</span>
          <strong>{sale.receiptNumber || "—"}</strong>
        </div>

        <div className="flex justify-between gap-2">
          <span>Date:</span>
          <span>{formatDate(sale.createdAt)}</span>
        </div>

        <div className="flex justify-between gap-2">
          <span>Customer:</span>
          <span>{sale.customerName || "Walk-in customer"}</span>
        </div>

        {sale.customerPhone && (
          <div className="flex justify-between gap-2">
            <span>Phone:</span>
            <span>{sale.customerPhone}</span>
          </div>
        )}
      </div>

      <div className="my-4 border-t border-dashed border-gray-400" />

      <div className="space-y-3 text-xs">
        {sale.items?.map((item, index) => (
          <div key={item.productId || index}>
            <p className="font-bold">
              {item.productName || item.name}
            </p>

            <div className="flex justify-between gap-2">
              <span>
                {item.quantity} x {money(item.sellingPrice)}
              </span>

              <span>
                {money(
                  item.lineTotal ??
                  Number(item.quantity) * Number(item.sellingPrice)
                )}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="my-4 border-t border-dashed border-gray-400" />

      <div className="space-y-2 text-xs">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{money(sale.subtotal)}</span>
        </div>

        <div className="flex justify-between">
          <span>Discount</span>
          <span>{money(sale.discount)}</span>
        </div>

        <div className="flex justify-between text-base font-black">
          <span>TOTAL</span>
          <span>{money(sale.total)}</span>
        </div>

        <div className="flex justify-between">
          <span>Payment</span>
          <span>{sale.paymentMethod}</span>
        </div>

        {sale.paymentReference && (
          <div className="flex justify-between gap-2">
            <span>Reference</span>
            <span>{sale.paymentReference}</span>
          </div>
        )}

        {sale.paymentMethod === "Cash" && (
          <>
            <div className="flex justify-between">
              <span>Amount received</span>
              <span>{money(sale.amountReceived)}</span>
            </div>

            <div className="flex justify-between">
              <span>Change</span>
              <span>{money(sale.change)}</span>
            </div>
          </>
        )}
      </div>

      <div className="my-4 border-t border-dashed border-gray-400" />

      <div className="text-center text-xs">
        <p className="font-bold">THANK YOU!</p>
        <p className="mt-1">
          We appreciate your business.
        </p>
      </div>
    </div>
  );

  // ------------------------------------------------
  // MAIN PAGE
  // ------------------------------------------------

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-5 lg:p-6">

      {/* PRINT STYLES */}
      <style>
        {`
          @media print {
            body * {
              visibility: hidden !important;
            }

            .print-area,
            .print-area * {
              visibility: visible !important;
            }

            .print-area {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              margin: 0 !important;
              padding: 0 !important;
              background: white !important;
            }

            .receipt-paper {
              width: 80mm !important;
              max-width: 80mm !important;
              margin: 0 auto !important;
              padding: 4mm !important;
              font-size: 11px !important;
            }

            @page {
              size: 80mm auto;
              margin: 3mm;
            }
          }
        `}
      </style>

      {/* HEADER */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#321047] sm:text-3xl">
            Point of Sale
          </h1>
        </div>

        <button
          onClick={openPOS}
          disabled={!profile}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-[#5D2788] disabled:opacity-50"
        >
          <Plus size={19} />
          New Sale
        </button>
      </div>

      {/* ALERTS */}
      {error && (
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

      {/* DAILY SUMMARY - ONLY TWO CARDS */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">

        {/* TODAY'S REVENUE */}
        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Today's Revenue
            </span>

            <TrendingUp className="text-[#7135A0]" size={22} />
          </div>

          <h2 className="text-xl font-bold text-[#321047]">
            {loading ? "..." : money(todayTotals.revenue)}
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Revenue from completed sales
          </p>
        </div>

        {/* TRANSACTIONS */}
        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Transactions
            </span>

            <Receipt className="text-[#7135A0]" size={22} />
          </div>

          <h2 className="text-xl font-bold text-[#321047]">
            {loading ? "..." : todayTotals.transactions}
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Completed transactions today
          </p>
        </div>

      </div>

      {/* PAYMENT BREAKDOWN */}
      <div className="mb-6 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-[#321047]">
              Today's Payment Breakdown
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Payments received through each method.
            </p>
          </div>

          <CalendarDays size={21} className="text-[#7135A0]" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-green-50 p-3 text-green-700">
              <Banknote size={22} />
            </div>

            <div>
              <p className="text-xs text-gray-500">Cash</p>
              <p className="font-bold text-[#321047]">
                {money(todayTotals.cash)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
              <CreditCard size={22} />
            </div>

            <div>
              <p className="text-xs text-gray-500">Card</p>
              <p className="font-bold text-[#321047]">
                {money(todayTotals.card)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
              <Smartphone size={22} />
            </div>

            <div>
              <p className="text-xs text-gray-500">M-Pesa</p>
              <p className="font-bold text-[#321047]">
                {money(todayTotals.mpesa)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* SALES HISTORY */}
      <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-4 xl:flex-row xl:items-center">
          <div>
            <h2 className="font-bold text-[#321047]">
              Sales History
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              {profile?.role === "staff"
                ? "Your recorded transactions."
                : "All recorded business transactions."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search sales..."
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#7135A0]"
              />
            </div>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#7135A0]"
            >
              <option value="All">All payments</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="M-Pesa">M-Pesa</option>
            </select>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#7135A0]"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <Loader2 className="animate-spin" size={20} />
            Loading sales...
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="mb-3 rounded-full bg-purple-50 p-4 text-[#7135A0]">
              <ShoppingBag size={30} />
            </div>

            <h3 className="font-semibold text-[#321047]">
              No sales found
            </h3>

            <p className="mt-1 max-w-sm text-sm text-gray-500">
              Your completed sales will appear here.
            </p>
          </div>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="hidden w-full overflow-x-auto lg:block">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Receipt</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Recorded By</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredSales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-purple-50/40">
                      <td className="px-4 py-4 font-semibold text-[#7135A0]">
                        {sale.receiptNumber || "—"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-gray-600">
                        {formatDate(sale.createdAt)}
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-medium text-gray-800">
                          {sale.customerName || "Walk-in customer"}
                        </p>

                        <p className="text-xs text-gray-400">
                          {sale.customerPhone || "No phone"}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-[#7135A0]">
                          {sale.paymentMethod || "—"}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {sale.itemCount ||
                          sale.items?.reduce(
                            (sum, item) =>
                              sum + Number(item.quantity || 0),
                            0
                          ) ||
                          0}
                      </td>

                      <td className="px-4 py-4 font-semibold text-[#321047]">
                        {money(sale.total)}
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {sale.recordedBy || "Unknown"}
                      </td>

                      <td className="px-4 py-4">
                        <button
                          onClick={() => setSelectedReceipt(sale)}
                          className="flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-[#7135A0] hover:bg-purple-50"
                        >
                          <Eye size={15} />
                          Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE AND TABLET CARDS */}
            <div className="divide-y divide-gray-100 lg:hidden">
              {filteredSales.map((sale) => (
                <div key={sale.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-all font-semibold text-[#7135A0]">
                        {sale.receiptNumber || "—"}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {formatDate(sale.createdAt)}
                      </p>
                    </div>

                    <span className="shrink-0 rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-[#7135A0]">
                      {sale.paymentMethod || "—"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-gray-400">Customer</p>
                      <p className="font-medium text-gray-700">
                        {sale.customerName || "Walk-in customer"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">Items</p>
                      <p className="font-medium text-gray-700">
                        {sale.itemCount ||
                          sale.items?.reduce(
                            (sum, item) =>
                              sum + Number(item.quantity || 0),
                            0
                          ) ||
                          0}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">Total</p>
                      <p className="font-bold text-[#321047]">
                        {money(sale.total)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">Recorded by</p>
                      <p className="font-medium text-gray-700">
                        {sale.recordedBy || "Unknown"}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedReceipt(sale)}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-purple-100 py-2 text-sm font-semibold text-[#7135A0] hover:bg-purple-50"
                  >
                    <Eye size={16} />
                    View Receipt
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
          Showing {filteredSales.length} of {sales.length} transactions
        </div>
      </div>

      {/* NEW POS MODAL */}
      {showPOS && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-2 sm:p-4">
          <div className="my-auto flex max-h-[96vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

            {/* MODAL HEADER */}
            <div className="flex items-center justify-between bg-[#321047] px-4 py-4 text-white sm:px-6">
              <div>
                <h2 className="text-lg font-bold sm:text-xl">
                  New Sale
                </h2>

                <p className="text-xs text-purple-200">
                  Select products and complete checkout.
                </p>
              </div>

              <button
                onClick={closePOS}
                disabled={saving}
                className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-50"
              >
                <X size={22} />
              </button>
            </div>

            <form
              onSubmit={recordSale}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">

                {error && (
                  <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle size={18} className="shrink-0" />
                    <span className="flex-1">{error}</span>

                    <button
                      type="button"
                      onClick={() => setError("")}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">

                  {/* PRODUCT SELECTION */}
                  <div className="space-y-4 xl:col-span-3">
                    <div>
                      <h3 className="mb-3 font-bold text-[#321047]">
                        Select Products
                      </h3>

                      <div className="relative">
                        <Search
                          size={19}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        />

                        <input
                          value={productSearch}
                          onChange={(e) =>
                            setProductSearch(e.target.value)
                          }
                          placeholder="Search product, SKU or barcode..."
                          className="w-full rounded-xl border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-[#7135A0]"
                        />
                      </div>
                    </div>

                    {productsLoading ? (
                      <div className="flex justify-center p-10 text-gray-500">
                        <Loader2 className="animate-spin" />
                      </div>
                    ) : availableProducts.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-gray-200 p-8 text-center">
                        <Package className="mx-auto mb-2 text-gray-400" size={30} />

                        <p className="text-sm font-medium text-gray-600">
                          No matching products available
                        </p>

                        <p className="mt-1 text-xs text-gray-400">
                          Check your search or inventory stock.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {availableProducts.map((product) => {
                          const inCart = cart.some(
                            (item) => item.productId === product.id
                          );

                          return (
                            <div
                              key={product.id}
                              className="flex min-w-0 flex-col justify-between rounded-xl border border-purple-100 bg-[#FAF7FC] p-3 transition hover:border-[#7135A0]"
                            >
                              <div className="min-w-0">
                                <h4 className="break-words font-semibold text-[#321047]">
                                  {product.name}
                                </h4>

                                <p className="mt-1 text-xs text-gray-500">
                                  SKU: {product.sku || "N/A"}
                                </p>

                                <p className="mt-2 text-sm font-bold text-[#7135A0]">
                                  {money(product.sellingPrice)}
                                </p>

                                <p className="mt-1 text-xs text-green-700">
                                  Stock available: {product.stockQuantity}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => addProduct(product)}
                                className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-[#7135A0] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#5D2788]"
                              >
                                <Plus size={15} />
                                {inCart ? "Add Another" : "Add to Cart"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* CART AND CHECKOUT */}
                  <div className="space-y-4 xl:col-span-2">

                    {/* CART */}
                    <div className="overflow-hidden rounded-xl border border-gray-200">
                      <div className="flex items-center justify-between bg-[#FAF7FC] px-4 py-3">
                        <div className="flex items-center gap-2 font-bold text-[#321047]">
                          <ShoppingCart size={18} />
                          Shopping Cart
                        </div>

                        <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-[#7135A0]">
                          {totalItems} items
                        </span>
                      </div>

                      {cart.length === 0 ? (
                        <div className="p-8 text-center text-sm text-gray-400">
                          <ShoppingCart
                            size={30}
                            className="mx-auto mb-2"
                          />

                          Your cart is empty.

                          <p className="mt-1 text-xs">
                            Add products to begin.
                          </p>
                        </div>
                      ) : (
                        <div className="max-h-[320px] divide-y divide-gray-100 overflow-y-auto">
                          {cart.map((item) => (
                            <div
                              key={item.productId}
                              className="space-y-3 p-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="break-words text-sm font-semibold text-[#321047]">
                                    {item.name}
                                  </p>

                                  <p className="mt-1 text-xs text-gray-500">
                                    {money(item.sellingPrice)} each
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    removeProduct(item.productId)
                                  }
                                  className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>

                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 rounded-lg border border-gray-200 p-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuantity(
                                        item.productId,
                                        item.quantity - 1
                                      )
                                    }
                                    className="rounded p-1 text-gray-500 hover:bg-gray-100"
                                  >
                                    <Minus size={14} />
                                  </button>

                                  <input
                                    type="number"
                                    min="1"
                                    max={item.availableQuantity}
                                    value={item.quantity}
                                    onChange={(e) =>
                                      updateQuantity(
                                        item.productId,
                                        e.target.value
                                      )
                                    }
                                    className="w-10 text-center text-sm font-semibold outline-none"
                                  />

                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuantity(
                                        item.productId,
                                        item.quantity + 1
                                      )
                                    }
                                    disabled={
                                      item.quantity >= item.availableQuantity
                                    }
                                    className="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                                  >
                                    <Plus size={14} />
                                  </button>
                                </div>

                                <p className="text-sm font-bold text-[#321047]">
                                  {money(item.quantity * item.sellingPrice)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="border-t border-gray-200 bg-[#FAF7FC] p-3">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Subtotal</span>

                          <span className="font-semibold text-[#321047]">
                            {money(subtotal)}
                          </span>
                        </div>

                        <div className="mt-3">
                          <label className="mb-1 flex items-center gap-2 text-xs font-medium text-gray-600">
                            <Percent size={14} />
                            Discount (KSh)
                          </label>

                          <input
                            type="number"
                            min="0"
                            max={subtotal}
                            step="0.01"
                            value={discount}
                            onChange={(e) => setDiscount(e.target.value)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#7135A0]"
                          />
                        </div>

                        <div className="mt-3 flex justify-between border-t border-gray-200 pt-3">
                          <span className="font-bold text-[#321047]">
                            Total Payable
                          </span>

                          <span className="text-xl font-bold text-[#7135A0]">
                            {money(total)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* CUSTOMER DETAILS */}
                    <div className="rounded-xl border border-gray-200 p-4">
                      <h3 className="mb-3 flex items-center gap-2 font-bold text-[#321047]">
                        <User size={17} />
                        Customer Details

                        <span className="text-xs font-normal text-gray-400">
                          Optional
                        </span>
                      </h3>

                      <div className="space-y-3">
                        <input
                          value={customerName}
                          onChange={(e) =>
                            setCustomerName(e.target.value)
                          }
                          placeholder="Customer name"
                          className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#7135A0]"
                        />

                        <input
                          value={customerPhone}
                          onChange={(e) =>
                            setCustomerPhone(e.target.value)
                          }
                          placeholder="Customer phone"
                          className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#7135A0]"
                        />
                      </div>
                    </div>

                    {/* PAYMENT */}
                    <div className="rounded-xl border border-gray-200 p-4">
                      <h3 className="mb-3 font-bold text-[#321047]">
                        Payment Method
                      </h3>

                      <div className="grid grid-cols-3 gap-2">
                        {paymentOptions.map((option) => {
                          const Icon = option.icon;
                          const active =
                            paymentMethod === option.value;

                          return (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => {
                                setPaymentMethod(option.value);
                                setPaymentReference("");
                                setAmountReceived("");
                              }}
                              className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-semibold transition ${
                                active
                                  ? "border-[#7135A0] bg-purple-50 text-[#7135A0]"
                                  : "border-gray-200 text-gray-500 hover:border-purple-200"
                              }`}
                            >
                              <Icon size={21} />
                              {option.label}
                            </button>
                          );
                        })}
                      </div>

                      {paymentMethod === "Cash" && (
                        <div className="mt-4 space-y-3">
                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-600">
                              Amount Received (KSh)
                            </label>

                            <input
                              type="number"
                              min={total}
                              step="0.01"
                              value={amountReceived}
                              onChange={(e) =>
                                setAmountReceived(e.target.value)
                              }
                              placeholder="Enter amount received"
                              className="w-full rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                            />
                          </div>

                          <div className="flex justify-between rounded-lg bg-green-50 p-3 text-sm">
                            <span className="font-medium text-green-700">
                              Change
                            </span>

                            <span className="font-bold text-green-700">
                              {money(change)}
                            </span>
                          </div>

                          {insufficientCash && (
                            <p className="text-xs text-red-600">
                              Amount received is less than the total payable.
                            </p>
                          )}
                        </div>
                      )}

                      {paymentMethod !== "Cash" && (
                        <div className="mt-4">
                          <label className="mb-1 block text-xs font-medium text-gray-600">
                            {paymentMethod === "M-Pesa"
                              ? "M-Pesa Transaction Code *"
                              : "Card Reference (optional)"}
                          </label>

                          <input
                            value={paymentReference}
                            onChange={(e) =>
                              setPaymentReference(e.target.value.toUpperCase())
                            }
                            placeholder={
                              paymentMethod === "M-Pesa"
                                ? "Enter M-Pesa code"
                                : "Enter card reference"
                            }
                            required={paymentMethod === "M-Pesa"}
                            className="w-full rounded-lg border border-gray-200 px-3 py-3 text-sm uppercase outline-none focus:border-[#7135A0]"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* MODAL FOOTER */}
              <div className="flex flex-col-reverse gap-2 border-t border-gray-100 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <button
                  type="button"
                  onClick={clearCart}
                  disabled={saving || cart.length === 0}
                  className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                >
                  <RefreshCw size={16} />
                  Clear Cart
                </button>

                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={closePOS}
                    disabled={saving}
                    className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      saving ||
                      cart.length === 0 ||
                      total <= 0 ||
                      (paymentMethod === "Cash" &&
                        (amountReceived === "" ||
                          Number(amountReceived) < total))
                    }
                    className="flex items-center justify-center gap-2 rounded-lg bg-[#7135A0] px-6 py-3 text-sm font-semibold text-white hover:bg-[#5D2788] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <CheckCircle size={18} />
                        Complete Sale · {money(total)}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECEIPT PREVIEW */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/60 p-3 sm:p-5">
          <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">

            <div className="flex items-center justify-between bg-[#321047] px-5 py-4 text-white">
              <div>
                <h2 className="font-bold">Receipt Preview</h2>

                <p className="text-xs text-purple-200">
                  {selectedReceipt.receiptNumber}
                </p>
              </div>

              <button
                onClick={() => setSelectedReceipt(null)}
                className="rounded-lg p-2 hover:bg-white/10"
              >
                <X size={20} />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto bg-gray-100 p-4">
              <div className="print-area">
                <ReceiptContent sale={selectedReceipt} />
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-gray-100 p-4 sm:flex-row sm:justify-end">
              <button
                onClick={() => setSelectedReceipt(null)}
                className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Close
              </button>

              <button
                onClick={printReceipt}
                className="flex items-center justify-center gap-2 rounded-lg bg-[#7135A0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#5D2788]"
              >
                <Printer size={17} />
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Sales;
