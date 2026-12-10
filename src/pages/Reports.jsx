
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import {
  FileText,
  CalendarDays,
  TrendingUp,
  ShoppingCart,
  Package,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Wallet,
  Printer,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { auth, db } from "../firebase";

const BUSINESS_ID = "havens-beauty-hub";

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const getDate = (value) => {
  if (!value) return null;

  if (value?.toDate) return value.toDate();

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const dateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const today = dateKey(new Date());
const firstDay = `${new Date().getFullYear()}-${String(
  new Date().getMonth() + 1
).padStart(2, "0")}-01`;

const getQuantity = (product) =>
  Number(product.stockQuantity ?? product.quantity ?? 0);

const StatCard = ({ title, value, icon, description }) => (
  <div className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm">
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <h3 className="mt-2 break-words text-2xl font-bold text-[#32104F]">
          {value}
        </h3>
        <p className="mt-2 text-xs text-gray-400">{description}</p>
      </div>
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-[#6D28A8]">
        {icon}
      </div>
    </div>
  </div>
);

const Section = ({ title, description, children }) => (
  <section className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
    <div className="border-b border-purple-100 p-5">
      <h2 className="text-lg font-bold text-[#32104F]">{title}</h2>
      <p className="mt-1 text-sm text-gray-500">{description}</p>
    </div>
    <div className="p-5">{children}</div>
  </section>
);

const EmptyRow = ({ columns, message = "No records found for this period." }) => (
  <tr>
    <td colSpan={columns} className="px-4 py-10 text-center text-sm text-gray-400">
      {message}
    </td>
  </tr>
);

export default function Reports() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [movements, setMovements] = useState([]);

  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(today);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const canViewReports = ["admin", "manager"].includes(
    String(profile?.role || "").toLowerCase()
  );

  useEffect(() => {
    let unsubscribers = [];
    let cancelled = false;

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      unsubscribers = [];

      setUser(currentUser);
      setProfile(null);

      if (!currentUser) {
        setError("Please sign in to access reports.");
        setLoading(false);
        return;
      }

      try {
        const { getDoc, doc } = await import("firebase/firestore");
        const profileSnapshot = await getDoc(
          doc(db, "users", currentUser.uid)
        );

        if (!profileSnapshot.exists()) {
          throw new Error("Your user profile could not be found.");
        }

        const userData = profileSnapshot.data();
        const role = String(userData.role || "").toLowerCase();

        if (
          userData.status !== "active" ||
          userData.active !== true ||
          userData.businessId !== BUSINESS_ID
        ) {
          throw new Error("Your account is not authorized to access reports.");
        }

        if (!["admin", "manager"].includes(role)) {
          throw new Error("Reports are available to Admin and Manager accounts only.");
        }

        if (cancelled) return;

        setProfile(userData);
        setError("");

        const sources = [
          ["sales", setSales],
          ["products", setProducts],
          ["purchases", setPurchases],
          ["stockMovements", setMovements],
        ];

        sources.forEach(([collectionName, setter]) => {
          const sourceQuery = query(
            collection(db, collectionName),
            where("businessId", "==", BUSINESS_ID)
          );

          const unsubscribe = onSnapshot(
            sourceQuery,
            (snapshot) => {
              setter(
                snapshot.docs.map((item) => ({
                  id: item.id,
                  ...item.data(),
                }))
              );
              setLoading(false);
            },
            (err) => {
              console.error(`Unable to load ${collectionName}:`, err);
              setError(`Unable to load ${collectionName} records. Check your Firestore permissions.`);
              setLoading(false);
            }
          );

          unsubscribers.push(unsubscribe);
        });
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to verify your account.");
          setLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribeAuth();
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, []);

  const inRange = (value) => {
    const date = getDate(value);
    if (!date) return false;

    const key = dateKey(date);
    return key >= startDate && key <= endDate;
  };

  const filteredSales = useMemo(
    () => sales.filter((sale) => inRange(sale.createdAt)),
    [sales, startDate, endDate]
  );

  const filteredPurchases = useMemo(
    () => purchases.filter((purchase) => {
      const date = purchase.receivedAt || purchase.createdAt || purchase.orderDate;
      return inRange(date);
    }),
    [purchases, startDate, endDate]
  );

  const filteredMovements = useMemo(
    () => movements.filter((movement) => inRange(movement.createdAt)),
    [movements, startDate, endDate]
  );

  const salesStats = useMemo(() => {
    const revenue = filteredSales.reduce(
      (sum, sale) => sum + Number(sale.total || 0),
      0
    );

    const units = filteredSales.reduce(
      (sum, sale) => sum + Number(sale.itemCount || 0),
      0
    );

    const payments = { Cash: 0, Card: 0, "M-Pesa": 0 };

    filteredSales.forEach((sale) => {
      const method = sale.paymentMethod || "Other";
      payments[method] = (payments[method] || 0) + Number(sale.total || 0);
    });

    return {
      revenue,
      transactions: filteredSales.length,
      units,
      payments,
    };
  }, [filteredSales]);

  const inventoryStats = useMemo(() => {
    const activeProducts = products.filter((product) => product.archived !== true);

    const lowStock = activeProducts.filter((product) => {
      const quantity = getQuantity(product);
      return quantity > 0 && quantity <= Number(product.reorderLevel || 0);
    });

    const outOfStock = activeProducts.filter(
      (product) => getQuantity(product) <= 0
    );

    const stockUnits = activeProducts.reduce(
      (sum, product) => sum + getQuantity(product),
      0
    );

    const stockValue = activeProducts.reduce(
      (sum, product) =>
        sum + getQuantity(product) * Number(product.buyingPrice || 0),
      0
    );

    return {
      products: activeProducts.length,
      lowStock,
      outOfStock,
      stockUnits,
      stockValue,
    };
  }, [products]);

  const purchaseStats = useMemo(() => {
    const received = filteredPurchases.filter(
      (purchase) => purchase.status === "Received"
    );

    const pending = purchases.filter(
      (purchase) => purchase.status === "Ordered"
    );

    const cancelled = filteredPurchases.filter(
      (purchase) => purchase.status === "Cancelled"
    );

    return {
      receivedCount: received.length,
      receivedValue: received.reduce(
        (sum, purchase) => sum + Number(purchase.total || 0),
        0
      ),
      pendingCount: pending.length,
      pendingValue: pending.reduce(
        (sum, purchase) => sum + Number(purchase.total || 0),
        0
      ),
      cancelledCount: cancelled.length,
    };
  }, [filteredPurchases, purchases]);

  const movementStats = useMemo(() => {
    const stockIn = filteredMovements
      .filter((movement) => movement.type === "Stock In")
      .reduce((sum, movement) => sum + Number(movement.quantity || 0), 0);

    const stockOut = filteredMovements
      .filter((movement) => movement.type === "Stock Out")
      .reduce((sum, movement) => sum + Number(movement.quantity || 0), 0);

    return {
      stockIn,
      stockOut,
      records: filteredMovements.length,
    };
  }, [filteredMovements]);

  const supplierSummary = useMemo(() => {
    const summary = {};

    filteredPurchases
      .filter((purchase) => purchase.status === "Received")
      .forEach((purchase) => {
        const supplier = purchase.supplier || "Unspecified supplier";
        summary[supplier] = (summary[supplier] || 0) + Number(purchase.total || 0);
      });

    return Object.entries(summary).sort((a, b) => b[1] - a[1]);
  }, [filteredPurchases]);

  const resetDates = () => {
    setStartDate(firstDay);
    setEndDate(today);
  };

  const printReport = () => window.print();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#F5F3FC]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-[#6D28A8]" />
          <p className="text-sm text-gray-500">Loading reports...</p>
        </div>
      </div>
    );
  }

  if (error || !canViewReports) {
    return (
      <div className="min-h-screen bg-[#F5F3FC] p-6">
        <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-white p-6">
          <AlertTriangle className="mb-3 text-red-600" size={28} />
          <h1 className="text-xl font-bold text-[#32104F]">Reports unavailable</h1>
          <p className="mt-2 text-sm text-red-700">
            {error || "Only Admin and Manager accounts can view reports."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="reports-page min-h-screen bg-[#F5F3FC] p-4 md:p-6 lg:p-8">
      <div className="mx-auto max-w-[1600px] space-y-6">

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#32104F] md:text-3xl">
              Business Reports
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Review sales, inventory, purchases and stock movements.
            </p>
          </div>

          <button
            onClick={printReport}
            className="no-print flex items-center justify-center gap-2 rounded-xl bg-[#6D28A8] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#521C83]"
          >
            <Printer size={18} />
            Print / Save PDF
          </button>
        </div>

        <div className="no-print rounded-2xl border border-purple-100 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays size={19} className="text-[#6D28A8]" />
            <h2 className="font-bold text-[#32104F]">Report Period</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-500">Start date</label>
              <input
                type="date"
                value={startDate}
                max={endDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-500">End date</label>
              <input
                type="date"
                value={endDate}
                min={startDate}
                max={today}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-purple-100 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-purple-500"
              />
            </div>

            <button
              onClick={resetDates}
              className="flex items-center justify-center gap-2 rounded-xl border border-purple-200 px-5 py-3 text-sm font-semibold text-[#6D28A8] hover:bg-purple-50"
            >
              <RefreshCw size={16} />
              Reset dates
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Sales Revenue"
            value={money(salesStats.revenue)}
            icon={<TrendingUp size={23} />}
            description={`${salesStats.transactions} transactions in selected period`}
          />
          <StatCard
            title="Units Sold"
            value={salesStats.units}
            icon={<ShoppingCart size={23} />}
            description="Total units sold"
          />
          <StatCard
            title="Received Purchases"
            value={money(purchaseStats.receivedValue)}
            icon={<Wallet size={23} />}
            description={`${purchaseStats.receivedCount} received purchase orders`}
          />
          <StatCard
            title="Inventory Products"
            value={inventoryStats.products}
            icon={<Package size={23} />}
            description={`${inventoryStats.stockUnits} units currently in stock`}
          />
        </div>

        <Section
          title="Sales Report"
          description="Sales recorded within the selected date range."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-[#FAF7FC] p-4">
              <p className="text-sm text-gray-500">Cash</p>
              <p className="mt-2 text-xl font-bold text-[#32104F]">
                {money(salesStats.payments.Cash || 0)}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAF7FC] p-4">
              <p className="text-sm text-gray-500">Card</p>
              <p className="mt-2 text-xl font-bold text-[#32104F]">
                {money(salesStats.payments.Card || 0)}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAF7FC] p-4">
              <p className="text-sm text-gray-500">M-Pesa</p>
              <p className="mt-2 text-xl font-bold text-[#32104F]">
                {money(salesStats.payments["M-Pesa"] || 0)}
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                <tr>
                  <th className="p-3">Receipt</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredSales.length === 0 ? (
                  <EmptyRow columns={5} />
                ) : (
                  filteredSales
                    .slice()
                    .sort((a, b) =>
                      (getDate(b.createdAt)?.getTime() || 0) -
                      (getDate(a.createdAt)?.getTime() || 0)
                    )
                    .map((sale) => (
                      <tr key={sale.id}>
                        <td className="p-3 font-semibold text-[#32104F]">{sale.receiptNumber || "—"}</td>
                        <td className="p-3 text-gray-600">
                          {getDate(sale.createdAt)?.toLocaleDateString("en-KE") || "—"}
                        </td>
                        <td className="p-3 text-gray-600">{sale.customerName || "Walk-in"}</td>
                        <td className="p-3 text-gray-600">{sale.paymentMethod || "—"}</td>
                        <td className="p-3 text-right font-bold">{money(sale.total)}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </Section>

        <Section
          title="Inventory Report"
          description="Current inventory position. Stock figures represent the current position, not historical balances."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-[#FAF7FC] p-4">
              <p className="text-sm text-gray-500">Products</p>
              <p className="mt-2 text-2xl font-bold text-[#32104F]">{inventoryStats.products}</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-sm text-amber-700">Low stock</p>
              <p className="mt-2 text-2xl font-bold text-amber-800">{inventoryStats.lowStock.length}</p>
            </div>
            <div className="rounded-xl bg-red-50 p-4">
              <p className="text-sm text-red-700">Out of stock</p>
              <p className="mt-2 text-2xl font-bold text-red-800">{inventoryStats.outOfStock.length}</p>
            </div>
            <div className="rounded-xl bg-[#FAF7FC] p-4">
              <p className="text-sm text-gray-500">Estimated stock value</p>
              <p className="mt-2 text-xl font-bold text-[#32104F]">{money(inventoryStats.stockValue)}</p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3">Reorder level</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.filter((product) => product.archived !== true).length === 0 ? (
                  <EmptyRow columns={5} />
                ) : (
                  products
                    .filter((product) => product.archived !== true)
                    .slice()
                    .sort((a, b) => getQuantity(a) - getQuantity(b))
                    .map((product) => {
                      const quantity = getQuantity(product);
                      const reorder = Number(product.reorderLevel || 0);
                      const status = quantity <= 0
                        ? "Out of Stock"
                        : quantity <= reorder
                          ? "Low Stock"
                          : "In Stock";

                      return (
                        <tr key={product.id}>
                          <td className="p-3 font-semibold text-gray-800">{product.name || "—"}</td>
                          <td className="p-3 text-gray-500">{product.sku || "—"}</td>
                          <td className="p-3 font-bold text-[#32104F]">{quantity} {product.unit || "pieces"}</td>
                          <td className="p-3 text-gray-600">{reorder}</td>
                          <td className="p-3">
                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                              status === "Out of Stock"
                                ? "bg-red-50 text-red-700"
                                : status === "Low Stock"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-green-50 text-green-700"
                            }`}>
                              {status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </Section>

        <Section
          title="Purchases Report"
          description="Received purchases are counted as stock acquisitions. Pending orders are shown separately."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-green-50 p-4">
              <p className="text-sm text-green-700">Received orders</p>
              <p className="mt-2 text-2xl font-bold text-green-800">{purchaseStats.receivedCount}</p>
            </div>
            <div className="rounded-xl bg-[#FAF7FC] p-4">
              <p className="text-sm text-gray-500">Received value</p>
              <p className="mt-2 text-xl font-bold text-[#32104F]">{money(purchaseStats.receivedValue)}</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-sm text-amber-700">Pending orders</p>
              <p className="mt-2 text-2xl font-bold text-amber-800">{purchaseStats.pendingCount}</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-sm text-amber-700">Pending value</p>
              <p className="mt-2 text-xl font-bold text-amber-800">{money(purchaseStats.pendingValue)}</p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                <tr>
                  <th className="p-3">Purchase number</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredPurchases.length === 0 ? (
                  <EmptyRow columns={5} />
                ) : (
                  filteredPurchases
                    .slice()
                    .sort((a, b) =>
                      (getDate(b.receivedAt || b.createdAt || b.orderDate)?.getTime() || 0) -
                      (getDate(a.receivedAt || a.createdAt || a.orderDate)?.getTime() || 0)
                    )
                    .map((purchase) => (
                      <tr key={purchase.id}>
                        <td className="p-3 font-semibold text-[#32104F]">{purchase.purchaseNumber || "—"}</td>
                        <td className="p-3 text-gray-600">{purchase.supplier || "—"}</td>
                        <td className="p-3 text-gray-600">
                          {getDate(purchase.receivedAt || purchase.createdAt || purchase.orderDate)?.toLocaleDateString("en-KE") || "—"}
                        </td>
                        <td className="p-3 text-gray-600">{purchase.status || "—"}</td>
                        <td className="p-3 text-right font-bold">{money(purchase.total)}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>

          {supplierSummary.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-3 font-bold text-[#32104F]">Received purchases by supplier</h3>
              <div className="space-y-2">
                {supplierSummary.map(([supplier, total]) => (
                  <div key={supplier} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7FC] p-3 text-sm">
                    <span className="font-medium text-gray-700">{supplier}</span>
                    <span className="font-bold text-[#32104F]">{money(total)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Section>

        <Section
          title="Stock Movement Report"
          description="Recorded stock-in and stock-out activity in the selected period."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-green-50 p-4">
              <div className="flex items-center gap-2 text-green-700">
                <ArrowDownCircle size={19} />
                <span className="text-sm font-medium">Stock In</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-green-800">{movementStats.stockIn}</p>
            </div>
            <div className="rounded-xl bg-orange-50 p-4">
              <div className="flex items-center gap-2 text-orange-700">
                <ArrowUpCircle size={19} />
                <span className="text-sm font-medium">Stock Out</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-orange-800">{movementStats.stockOut}</p>
            </div>
            <div className="rounded-xl bg-[#FAF7FC] p-4">
              <p className="text-sm text-gray-500">Movement records</p>
              <p className="mt-2 text-2xl font-bold text-[#32104F]">{movementStats.records}</p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Product</th>
                  <th className="p-3">Movement</th>
                  <th className="p-3">Quantity</th>
                  <th className="p-3">Reason</th>
                  <th className="p-3">Recorded by</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredMovements.length === 0 ? (
                  <EmptyRow columns={6} />
                ) : (
                  filteredMovements
                    .slice()
                    .sort((a, b) =>
                      (getDate(b.createdAt)?.getTime() || 0) -
                      (getDate(a.createdAt)?.getTime() || 0)
                    )
                    .map((movement) => (
                      <tr key={movement.id}>
                        <td className="p-3 text-gray-600">
                          {getDate(movement.createdAt)?.toLocaleDateString("en-KE") || "—"}
                        </td>
                        <td className="p-3 font-semibold text-gray-800">{movement.productName || "—"}</td>
                        <td className="p-3 text-gray-600">{movement.type || "—"}</td>
                        <td className="p-3 font-bold text-[#32104F]">{movement.quantity || 0}</td>
                        <td className="p-3 text-gray-600">{movement.reason || "—"}</td>
                        <td className="p-3 text-gray-600">{movement.recordedBy || "—"}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </Section>

        <div className="text-center text-xs text-gray-400">
          Havens Beauty Hub · Business Reports · {startDate} to {endDate}
        </div>
      </div>

      <style>{`
        @media print {
          body { background: white !important; }
          .reports-page { background: white !important; padding: 0 !important; }
          .no-print { display: none !important; }
          section { break-inside: avoid; box-shadow: none !important; }
          table { font-size: 10px !important; }
        }
      `}</style>
    </div>
  );
}
