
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
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  Receipt,
  Banknote,
  CreditCard,
  Smartphone,
  TrendingUp,
  Package,
  X,
  Loader2,
  RefreshCw,
  CalendarDays,
  User,
  AlertCircle,
  CheckCircle,
} from "lucide-react";

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (timestamp) => {
  if (!timestamp) return "Just now";

  const date = timestamp.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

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
  const managerId = auth.currentUser?.uid;

  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showSaleForm, setShowSaleForm] = useState(false);
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");

  const [selectedProduct, setSelectedProduct] = useState("");
  const [cart, setCart] = useState([]);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentReference, setPaymentReference] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Listen to this manager's products and sales.
  useEffect(() => {
    if (!managerId) {
      setLoading(false);
      setError("Please sign in again to access sales.");
      return;
    }

    const productsQuery = query(
      collection(db, "products"),
      where("managerId", "==", managerId)
    );

    const salesQuery = query(
      collection(db, "sales"),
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
      },
      (err) => setError(err.message)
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
        setError(err.message);
        setLoading(false);
      }
    );

    return () => {
      unsubscribeProducts();
      unsubscribeSales();
    };
  }, [managerId]);

  const availableProducts = products.filter(
    (product) => Number(product.quantity) > 0
  );

  // Add a product to the sale.
  const addProduct = () => {
    setError("");
    setSuccess("");

    if (!selectedProduct) {
      setError("Please select a product.");
      return;
    }

    const product = products.find(
      (item) => item.id === selectedProduct
    );

    if (!product) {
      setError("Product not found.");
      return;
    }

    const existing = cart.find(
      (item) => item.productId === product.id
    );

    if (existing) {
      setError("This product is already in the sale. Update its quantity below.");
      return;
    }

    setCart((previous) => [
      ...previous,
      {
        productId: product.id,
        name: product.name,
        sku: product.sku || "",
        companyName: product.companyName || "",
        availableQuantity: Number(product.quantity) || 0,
        quantity: 1,
        sellingPrice: Number(product.sellingPrice) || 0,
        buyingPrice: Number(product.buyingPrice) || 0,
      },
    ]);

    setSelectedProduct("");
  };

  const updateQuantity = (productId, newQuantity) => {
    const quantity = Math.floor(Number(newQuantity));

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

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (total, item) =>
          total + item.quantity * item.sellingPrice,
        0
      ),
    [cart]
  );

  const totalItems = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  // Save the sale and update stock together.
  const recordSale = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!managerId) {
      setError("Your manager account could not be verified.");
      return;
    }

    if (cart.length === 0) {
      setError("Add at least one product to the sale.");
      return;
    }

    if (paymentMethod === "M-Pesa" && !paymentReference.trim()) {
      setError("Enter the M-Pesa transaction reference.");
      return;
    }

    if (subtotal <= 0) {
      setError("The sale total must be greater than zero.");
      return;
    }

    setSaving(true);

    try {
      const receiptNumber =
        `HBH-${Date.now().toString().slice(-8)}`;

      const saleRef = doc(collection(db, "sales"));

      const movementRefs = cart.map(() =>
        doc(collection(db, "stockMovements"))
      );

      await runTransaction(db, async (transaction) => {
        // Read every product before making any writes.
        const productSnapshots = [];

        for (const item of cart) {
          const productRef = doc(db, "products", item.productId);
          const productSnapshot = await transaction.get(productRef);

          if (!productSnapshot.exists()) {
            throw new Error(`${item.name} no longer exists.`);
          }

          const productData = productSnapshot.data();

          if (productData.managerId !== managerId) {
            throw new Error(
              `You are not allowed to sell ${item.name}.`
            );
          }

          const currentQuantity = Number(productData.quantity) || 0;

          if (currentQuantity < item.quantity) {
            throw new Error(
              `Insufficient stock for ${productData.name}. Available: ${currentQuantity} pieces.`
            );
          }

          productSnapshots.push({
            ref: productRef,
            data: productData,
            previousQuantity: currentQuantity,
            soldQuantity: item.quantity,
          });
        }

        let totalCost = 0;
        let totalProfit = 0;

        const saleItems = [];

        productSnapshots.forEach((product, index) => {
          const productData = product.data;
          const sellingPrice =
            Number(productData.sellingPrice) || 0;
          const buyingPrice =
            Number(productData.buyingPrice) || 0;

          const lineTotal = sellingPrice * product.soldQuantity;
          const lineCost = buyingPrice * product.soldQuantity;
          const lineProfit = lineTotal - lineCost;

          const newQuantity =
            product.previousQuantity - product.soldQuantity;

          totalCost += lineCost;
          totalProfit += lineProfit;

          saleItems.push({
            productId: cart[index].productId,
            productName: productData.name || cart[index].name,
            sku: productData.sku || "",
            companyName: productData.companyName || "",
            quantity: product.soldQuantity,
            sellingPrice,
            buyingPrice,
            lineTotal,
            lineCost,
            lineProfit,
          });

          transaction.update(product.ref, {
            quantity: newQuantity,
            updatedAt: serverTimestamp(),
          });

          transaction.set(movementRefs[index], {
            productId: cart[index].productId,
            productName: productData.name || cart[index].name,
            sku: productData.sku || "",
            companyName: productData.companyName || "",
            type: "Sale",
            quantity: product.soldQuantity,
            previousQuantity: product.previousQuantity,
            newQuantity,
            reason: `Sale ${receiptNumber}`,
            reference: receiptNumber,
            managerId,
            recordedBy: auth.currentUser?.email || "Manager",
            recordedByUid: managerId,
            recordedByRole: "manager",
            createdAt: serverTimestamp(),
          });
        });

        transaction.set(saleRef, {
          receiptNumber,
          items: saleItems,
          itemCount: totalItems,
          subtotal,
          total: subtotal,
          totalCost,
          profit: totalProfit,
          paymentMethod,
          paymentReference: paymentReference.trim(),
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          managerId,
          recordedBy:
            auth.currentUser?.email || "Manager",
          recordedByUid: managerId,
          recordedByRole: "manager",
          createdAt: serverTimestamp(),
        });
      });

      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setPaymentMethod("Cash");
      setPaymentReference("");
      setShowSaleForm(false);

      setSuccess(
        `Sale recorded successfully. Receipt: ${receiptNumber}`
      );
    } catch (err) {
      console.error("Sale recording error:", err);
      setError(err.message || "Could not record this sale.");
    } finally {
      setSaving(false);
    }
  };

  // Filter the transaction history.
  const filteredSales = sales.filter((sale) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      (sale.receiptNumber || "").toLowerCase().includes(searchText) ||
      (sale.customerName || "").toLowerCase().includes(searchText) ||
      (sale.recordedBy || "").toLowerCase().includes(searchText) ||
      (sale.paymentReference || "").toLowerCase().includes(searchText);

    const matchesPayment =
      paymentFilter === "All" ||
      sale.paymentMethod === paymentFilter;

    let matchesDate = true;

    if (dateFilter && sale.createdAt) {
      const saleDate = sale.createdAt.toDate
        ? sale.createdAt.toDate()
        : new Date(sale.createdAt);

      const year = saleDate.getFullYear();
      const month = String(saleDate.getMonth() + 1).padStart(2, "0");
      const day = String(saleDate.getDate()).padStart(2, "0");

      matchesDate =
        `${year}-${month}-${day}` === dateFilter;
    }

    return matchesSearch && matchesPayment && matchesDate;
  });

  const filteredTotals = filteredSales.reduce(
    (totals, sale) => {
      totals.revenue += Number(sale.total) || 0;
      totals.profit += Number(sale.profit) || 0;
      totals.transactions += 1;

      if (sale.paymentMethod === "Cash") {
        totals.cash += Number(sale.total) || 0;
      } else if (sale.paymentMethod === "Card") {
        totals.card += Number(sale.total) || 0;
      } else if (sale.paymentMethod === "M-Pesa") {
        totals.mpesa += Number(sale.total) || 0;
      }

      return totals;
    },
    {
      revenue: 0,
      profit: 0,
      transactions: 0,
      cash: 0,
      card: 0,
      mpesa: 0,
    }
  );

  return (
    <div className="min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-5">

      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-1 text-sm font-medium text-[#8B65A5]">
            Havens Beauty Hub
          </p>
          <h1 className="text-2xl font-bold text-[#321047] sm:text-3xl">
            Sales Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Record sales and monitor all sales transactions.
          </p>
        </div>

        <button
          onClick={() => {
            setError("");
            setSuccess("");
            setShowSaleForm(true);
          }}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-[#5D2788]"
        >
          <Plus size={19} />
          Record New Sale
        </button>
      </div>

      {/* Notifications */}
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

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Total Revenue
            </span>
            <TrendingUp className="text-[#7135A0]" size={21} />
          </div>
          <h2 className="text-xl font-bold text-[#321047]">
            {money(filteredTotals.revenue)}
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Based on filtered transactions
          </p>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Total Profit
            </span>
            <TrendingUp className="text-green-600" size={21} />
          </div>
          <h2 className="text-xl font-bold text-green-700">
            {money(filteredTotals.profit)}
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Revenue less recorded product cost
          </p>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Transactions
            </span>
            <Receipt className="text-[#7135A0]" size={21} />
          </div>
          <h2 className="text-xl font-bold text-[#321047]">
            {filteredTotals.transactions}
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Number of recorded sales
          </p>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Products Available
            </span>
            <Package className="text-[#7135A0]" size={21} />
          </div>
          <h2 className="text-xl font-bold text-[#321047]">
            {products.length}
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Registered products
          </p>
        </div>
      </div>

      {/* Payment summary */}
      <div className="mb-6 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
        <h2 className="mb-4 font-bold text-[#321047]">
          Payment Breakdown
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-green-50 p-3 text-green-700">
              <Banknote size={21} />
            </div>
            <div>
              <p className="text-xs text-gray-500">Cash</p>
              <p className="font-bold text-[#321047]">
                {money(filteredTotals.cash)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
              <CreditCard size={21} />
            </div>
            <div>
              <p className="text-xs text-gray-500">Card</p>
              <p className="font-bold text-[#321047]">
                {money(filteredTotals.card)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
              <Smartphone size={21} />
            </div>
            <div>
              <p className="text-xs text-gray-500">M-Pesa</p>
              <p className="font-bold text-[#321047]">
                {money(filteredTotals.mpesa)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Transaction history */}
      <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-bold text-[#321047]">
              Sales Transactions
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              All sales recorded under this manager account.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search transactions..."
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
            Loading sales transactions...
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="mb-3 rounded-full bg-purple-50 p-4 text-[#7135A0]">
              <Receipt size={30} />
            </div>
            <h3 className="font-semibold text-[#321047]">
              No sales transactions found
            </h3>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
              Recorded sales will appear here. Try changing your filters
              or record your first sale.
            </p>
          </div>
        ) : (
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Receipt</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Profit</th>
                  <th className="px-4 py-3">Recorded By</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-purple-50/40">
                    <td className="px-4 py-4 font-semibold text-[#7135A0]">
                      {sale.receiptNumber || "—"}
                    </td>

                    <td className="px-4 py-4 whitespace-nowrap text-gray-600">
                      {formatDate(sale.createdAt)}
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-medium text-gray-800">
                        {sale.customerName || "Walk-in customer"}
                      </p>
                      <p className="text-xs text-gray-400">
                        {sale.customerPhone || "No phone provided"}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-[#7135A0]">
                        {sale.paymentMethod || "—"}
                      </span>
                      {sale.paymentReference && (
                        <p className="mt-1 text-xs text-gray-400">
                          {sale.paymentReference}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4 text-gray-600">
                      {sale.itemCount ||
                        sale.items?.reduce(
                          (sum, item) => sum + Number(item.quantity || 0),
                          0
                        ) ||
                        0}
                    </td>

                    <td className="px-4 py-4 font-semibold text-[#321047]">
                      {money(sale.total)}
                    </td>

                    <td className="px-4 py-4 font-medium text-green-700">
                      {money(sale.profit)}
                    </td>

                    <td className="px-4 py-4 text-gray-600">
                      <div className="flex items-center gap-2">
                        <User size={15} className="text-gray-400" />
                        <span>
                          {sale.recordedBy || "Unknown"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-gray-400">
                        {sale.recordedByRole || ""}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
          Showing {filteredSales.length} of {sales.length} transactions
        </div>
      </div>

      {/* Record sale modal */}
      {showSaleForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-5">
          <div className="my-auto w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">

            <div className="flex items-center justify-between bg-[#321047] px-5 py-4 text-white">
              <div>
                <h2 className="text-lg font-bold">
                  Record New Sale
                </h2>
                <p className="text-xs text-purple-200">
                  Add products and complete the transaction.
                </p>
              </div>

              <button
                onClick={() => setShowSaleForm(false)}
                disabled={saving}
                className="rounded-lg p-2 hover:bg-white/10"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={recordSale} className="space-y-5 p-4 sm:p-5">

              {/* Product selector */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-[#321047]">
                  Select Product
                </label>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    value={selectedProduct}
                    onChange={(e) => setSelectedProduct(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  >
                    <option value="">Choose a product...</option>

                    {availableProducts.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} — {money(product.sellingPrice)} — Stock: {product.quantity}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={addProduct}
                    className="flex items-center justify-center gap-2 rounded-lg bg-[#7135A0] px-4 py-3 text-sm font-semibold text-white hover:bg-[#5D2788]"
                  >
                    <Plus size={17} />
                    Add Product
                  </button>
                </div>

                {availableProducts.length === 0 && (
                  <p className="mt-2 text-xs text-orange-600">
                    No products currently have available stock.
                  </p>
                )}
              </div>

              {/* Cart */}
              <div className="overflow-hidden rounded-xl border border-gray-200">
                <div className="flex items-center justify-between bg-[#FAF7FC] px-4 py-3">
                  <h3 className="font-semibold text-[#321047]">
                    Sale Items
                  </h3>
                  <span className="text-xs text-gray-500">
                    {totalItems} pieces
                  </span>
                </div>

                {cart.length === 0 ? (
                  <div className="p-8 text-center text-sm text-gray-400">
                    <ShoppingCart className="mx-auto mb-2" size={28} />
                    No products added yet.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {cart.map((item) => (
                      <div
                        key={item.productId}
                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#321047]">
                            {item.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {item.sku || "No SKU"} · {money(item.sellingPrice)} each
                          </p>
                          <p className="text-xs text-gray-400">
                            Available: {item.availableQuantity} pieces
                          </p>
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
                              <Minus size={15} />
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
                              className="w-12 text-center text-sm font-semibold outline-none"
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
                              <Plus size={15} />
                            </button>
                          </div>

                          <p className="w-24 text-right text-sm font-bold text-[#321047]">
                            {money(item.quantity * item.sellingPrice)}
                          </p>

                          <button
                            type="button"
                            onClick={() => removeProduct(item.productId)}
                            className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-gray-200 bg-[#FAF7FC] px-4 py-4">
                  <span className="font-bold text-[#321047]">
                    Sale Total
                  </span>
                  <span className="text-xl font-bold text-[#7135A0]">
                    {money(subtotal)}
                  </span>
                </div>
              </div>

              {/* Customer details */}
              <div>
                <h3 className="mb-3 font-semibold text-[#321047]">
                  Customer Details
                  <span className="ml-2 text-xs font-normal text-gray-400">
                    Optional
                  </span>
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer name"
                    className="rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />

                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Customer phone number"
                    className="rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#7135A0]"
                  />
                </div>
              </div>

              {/* Payment method */}
              <div>
                <h3 className="mb-3 font-semibold text-[#321047]">
                  Payment Method
                </h3>

                <div className="grid grid-cols-3 gap-2">
                  {paymentOptions.map((option) => {
                    const Icon = option.icon;
                    const active = paymentMethod === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setPaymentMethod(option.value)}
                        className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${
                          active
                            ? "border-[#7135A0] bg-purple-50 text-[#7135A0]"
                            : "border-gray-200 text-gray-500 hover:border-purple-200"
                        }`}
                      >
                        <Icon size={22} />
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                {paymentMethod !== "Cash" && (
                  <div className="mt-3">
                    <label className="mb-1 block text-sm font-medium text-gray-600">
                      {paymentMethod === "M-Pesa"
                        ? "M-Pesa Transaction Code *"
                        : "Card Reference (optional)"}
                    </label>

                    <input
                      value={paymentReference}
                      onChange={(e) =>
                        setPaymentReference(e.target.value)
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

              {/* Form buttons */}
              <div className="flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowSaleForm(false)}
                  disabled={saving}
                  className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || cart.length === 0}
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#7135A0] px-6 py-3 text-sm font-semibold text-white hover:bg-[#5D2788] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Recording Sale...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={18} />
                      Complete Sale · {money(subtotal)}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Sales;
