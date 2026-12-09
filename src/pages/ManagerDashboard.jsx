
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import { db } from "../firebase";

import { Link } from "react-router-dom";

import {
  Bell,
  Plus,
  TrendingUp,
  Package,
  ShoppingBag,
  AlertTriangle,
  Clock,
  Truck,
  ClipboardList,
  BarChart3,
  UserCircle,
  ArrowRight,
  Boxes,
  RefreshCw,
  Receipt,
  Loader2,
  Wallet,
} from "lucide-react";

const BUSINESS_ID = "havens-beauty-hub";

const money = (amount) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const getDate = (value) => {
  if (!value) return null;

  if (value?.toDate) return value.toDate();

  if (value instanceof Date) return value;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const getStock = (product) =>
  Number(product.stockQuantity ?? product.quantity ?? 0);

const getSaleDate = (sale) =>
  getDate(sale.createdAt || sale.saleDate || sale.date);

const getPurchaseDate = (purchase) =>
  getDate(
    purchase.createdAt ||
    purchase.purchaseDate ||
    purchase.date ||
    purchase.receivedAt
  );

const getMovementDate = (movement) =>
  getDate(
    movement.createdAt ||
    movement.movementDate ||
    movement.date
  );

const getPurchaseAmount = (purchase) => {
  const directAmount =
    purchase.totalAmount ??
    purchase.grandTotal ??
    purchase.totalCost ??
    purchase.total;

  if (directAmount !== undefined && directAmount !== null) {
    return Number(directAmount) || 0;
  }

  if (Array.isArray(purchase.items)) {
    return purchase.items.reduce((total, item) => {
      const quantity = Number(item.quantity) || 0;

      const unitCost = Number(
        item.unitCost ??
        item.buyingPrice ??
        item.costPrice ??
        0
      );

      return total + quantity * unitCost;
    }, 0);
  }

  return 0;
};

const formatDate = (value) => {
  const date = getDate(value);

  if (!date) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function ManagerDashboard() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [stockMovements, setStockMovements] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let completed = 0;
    let hasError = false;

    const finishLoading = () => {
      completed += 1;

      if (completed >= 5) {
        setLoading(false);
      }
    };

    const handleError = (err) => {
      console.error("Manager dashboard error:", err);

      hasError = true;
      setError(
        err.code === "permission-denied"
          ? "You do not have permission to load some dashboard information."
          : "Unable to load some dashboard information. Please refresh."
      );

      finishLoading();
    };

    const listen = (collectionName, setter) => {
      const q = query(
        collection(db, collectionName),
        where("businessId", "==", BUSINESS_ID)
      );

      return onSnapshot(
        q,
        (snapshot) => {
          setter(
            snapshot.docs.map((document) => ({
              id: document.id,
              ...document.data(),
            }))
          );

          finishLoading();
        },
        handleError
      );
    };

    const unsubscribers = [
      listen("sales", setSales),
      listen("products", setProducts),
      listen("purchases", setPurchases),
      listen("suppliers", setSuppliers),
      listen("stockMovements", setStockMovements),
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, []);

  const dashboardData = useMemo(() => {
    const now = new Date();

    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );

    const endOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    );

    const todaySales = sales.filter((sale) => {
      const date = getSaleDate(sale);

      return date && date >= startOfToday && date < endOfToday;
    });

    const todayRevenue = todaySales.reduce(
      (total, sale) => total + (Number(sale.total) || 0),
      0
    );

    const availableProducts = products.filter(
      (product) => getStock(product) > 0
    );

    const lowStockProducts = products.filter((product) => {
      const stock = getStock(product);
      const reorderLevel = Number(product.reorderLevel ?? 0);

      return stock <= reorderLevel;
    });

    const pendingPurchases = purchases.filter((purchase) => {
      const status = String(purchase.status || "")
        .trim()
        .toLowerCase();

      return !["received", "completed", "cancelled"].includes(status);
    });

    const recentSales = [...sales]
      .sort((a, b) => {
        return (
          (getSaleDate(b)?.getTime() || 0) -
          (getSaleDate(a)?.getTime() || 0)
        );
      })
      .slice(0, 5);

    const recentMovements = [...stockMovements]
      .sort((a, b) => {
        return (
          (getMovementDate(b)?.getTime() || 0) -
          (getMovementDate(a)?.getTime() || 0)
        );
      })
      .slice(0, 6);

    const lastSevenDays = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - i
      );

      const nextDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + 1
      );

      const daySales = sales
        .filter((sale) => {
          const saleDate = getSaleDate(sale);

          return saleDate && saleDate >= date && saleDate < nextDate;
        })
        .reduce(
          (total, sale) => total + (Number(sale.total) || 0),
          0
        );

      const dayPurchases = purchases
        .filter((purchase) => {
          const purchaseDate = getPurchaseDate(purchase);

          return (
            purchaseDate &&
            purchaseDate >= date &&
            purchaseDate < nextDate
          );
        })
        .reduce(
          (total, purchase) => total + getPurchaseAmount(purchase),
          0
        );

      lastSevenDays.push({
        label: date.toLocaleDateString("en-KE", {
          weekday: "short",
        }),
        sales: daySales,
        purchases: dayPurchases,
      });
    }

    return {
      todayRevenue,
      todayTransactions: todaySales.length,
      availableProducts: availableProducts.length,
      lowStockProducts,
      pendingPurchases,
      supplierCount: suppliers.length,
      recentSales,
      recentMovements,
      lastSevenDays,
    };
  }, [sales, products, purchases, suppliers, stockMovements]);

  const maxChartValue = Math.max(
    1,
    ...dashboardData.lastSevenDays.flatMap((day) => [
      day.sales,
      day.purchases,
    ])
  );

  const quickLinks = [
    {
      title: "Products",
      description: "View and manage inventory",
      icon: Package,
      path: "/manager/products",
      color: "purple",
    },
    {
      title: "Sales",
      description: "Record and view sales",
      icon: ShoppingBag,
      path: "/manager/sales",
      color: "blue",
    },
    {
      title: "Purchases",
      description: "Manage stock purchases",
      icon: ClipboardList,
      path: "/manager/purchases",
      color: "green",
    },
    {
      title: "Suppliers",
      description: "Manage supplier information",
      icon: Truck,
      path: "/manager/suppliers",
      color: "yellow",
    },
    {
      title: "Stock Movements",
      description: "Track stock in and stock out",
      icon: Boxes,
      path: "/manager/stock-movements",
      color: "blue",
    },
    {
      title: "Profit Analysis",
      description: "Review business profitability",
      icon: BarChart3,
      path: "/manager/profit-analysis",
      color: "green",
    },
    {
      title: "My Profile",
      description: "View and update your profile",
      icon: UserCircle,
      path: "/manager/profile",
      color: "purple",
    },
  ];

  const colorStyles = {
    purple: "bg-purple-100 text-purple-700",
    blue: "bg-blue-100 text-blue-700",
    green: "bg-green-100 text-green-700",
    yellow: "bg-yellow-100 text-yellow-700",
  };

  const stats = [
    {
      title: "Today's Revenue",
      value: money(dashboardData.todayRevenue),
      description: "Sales recorded today",
      icon: Wallet,
      color: "purple",
    },
    {
      title: "Transactions Today",
      value: dashboardData.todayTransactions,
      description: "Completed sales today",
      icon: Receipt,
      color: "blue",
    },
    {
      title: "Products in Stock",
      value: dashboardData.availableProducts,
      description: "Products with available stock",
      icon: Package,
      color: "green",
    },
    {
      title: "Low Stock Alerts",
      value: dashboardData.lowStockProducts.length,
      description: "Products requiring attention",
      icon: AlertTriangle,
      color: "yellow",
    },
  ];

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#F5F3FC]">
        <div className="text-center">
          <Loader2
            size={38}
            className="mx-auto animate-spin text-[#6D28A8]"
          />
          <p className="mt-3 text-sm text-gray-500">
            Loading manager dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F3FC] p-4 md:p-6 lg:p-8">

      {/* Dashboard Header */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#32104F] md:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Welcome to your business management dashboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/manager/products"
            className="flex items-center gap-2 rounded-xl border border-purple-100 bg-white px-4 py-3 text-sm font-semibold text-[#32104F] shadow-sm hover:bg-purple-50"
          >
            <Bell size={17} />
            View Alerts ({dashboardData.lowStockProducts.length})
          </Link>

          <Link
            to="/manager/sales"
            className="flex items-center gap-2 rounded-xl bg-[#6D28A8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#521C83]"
          >
            <Plus size={18} />
            Record Sale
          </Link>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle size={20} />
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm"
            >
              <div className="mb-5 flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-500">
                  {stat.title}
                </span>

                <div className={`rounded-lg p-2 ${colorStyles[stat.color]}`}>
                  <Icon size={19} />
                </div>
              </div>

              <h2 className="text-2xl font-bold text-[#32104F]">
                {stat.value}
              </h2>

              <p className="mt-2 text-xs text-gray-400">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Access */}
      <section className="mb-7">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#32104F]">
            Quick Access
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Open and manage your business pages.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {quickLinks.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.path}
                to={item.path}
                className="group flex items-center justify-between rounded-2xl border border-purple-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-purple-300 hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className={`rounded-xl p-3 ${colorStyles[item.color]}`}>
                    <Icon size={22} />
                  </div>

                  <div>
                    <h3 className="font-bold text-[#32104F]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-gray-400">
                      {item.description}
                    </p>
                  </div>
                </div>

                <ArrowRight
                  size={18}
                  className="text-gray-300 transition group-hover:translate-x-1 group-hover:text-[#6D28A8]"
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Sales and Purchases */}
      <div className="mb-7 grid grid-cols-1 gap-5 xl:grid-cols-3">

        {/* Seven-Day Chart */}
        <section className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#32104F]">
                Sales vs. Purchases
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Seven-day business activity
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#7029A8]" />
                Sales
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D6AC55]" />
                Purchases
              </span>
            </div>
          </div>

          <div className="flex h-64 items-end justify-around gap-3 border-b border-gray-100 pb-2">
            {dashboardData.lastSevenDays.map((day, index) => (
              <div
                key={`${day.label}-${index}`}
                className="flex h-full flex-1 flex-col items-center justify-end gap-2"
              >
                <div className="flex h-full w-full items-end justify-center gap-1">
                  <div
                    title={`Sales: ${money(day.sales)}`}
                    className="w-4 rounded-t-md bg-[#7029A8] transition-all"
                    style={{
                      height: `${Math.max(
                        day.sales > 0 ? 3 : 0,
                        (day.sales / maxChartValue) * 85
                      )}%`,
                    }}
                  />

                  <div
                    title={`Purchases: ${money(day.purchases)}`}
                    className="w-4 rounded-t-md bg-[#D6AC55] transition-all"
                    style={{
                      height: `${Math.max(
                        day.purchases > 0 ? 3 : 0,
                        (day.purchases / maxChartValue) * 85
                      )}%`,
                    }}
                  />
                </div>

                <span className="text-xs text-gray-400">
                  {day.label}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs text-gray-500">
            <span>
              Today's sales:{" "}
              <strong className="text-[#32104F]">
                {money(
                  dashboardData.lastSevenDays[6]?.sales || 0
                )}
              </strong>
            </span>

            <span>
              Today's purchases:{" "}
              <strong className="text-[#32104F]">
                {money(
                  dashboardData.lastSevenDays[6]?.purchases || 0
                )}
              </strong>
            </span>
          </div>
        </section>

        {/* Priority Restock */}
        <section
          id="priority-restock"
          className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm"
        >
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#32104F]">
                Priority Restock
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Products requiring attention
              </p>
            </div>

            <Link
              to="/manager/products"
              className="text-xs font-semibold text-[#7029A8] hover:underline"
            >
              View all
            </Link>
          </div>

          {dashboardData.lowStockProducts.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center text-center">
              <div className="mb-3 rounded-full bg-purple-50 p-4">
                <Package size={28} className="text-[#8B5BAA]" />
              </div>
              <h3 className="font-semibold text-[#32104F]">
                No restock alerts
              </h3>
              <p className="mt-2 text-sm text-gray-400">
                No products are currently at or below their reorder levels.
              </p>
            </div>
          ) : (
            <div className="max-h-64 space-y-3 overflow-y-auto">
              {dashboardData.lowStockProducts.slice(0, 6).map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-purple-50 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#32104F]">
                      {product.name || "Unnamed product"}
                    </p>
                    <p className="text-xs text-gray-500">
                      Reorder level: {Number(product.reorderLevel || 0)}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-lg bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
                    {getStock(product)} left
                  </span>
                </div>
              ))}
            </div>
          )}

          <Link
            to="/manager/products"
            className="mt-4 flex w-full items-center justify-center rounded-xl bg-[#F0EAF8] px-4 py-3 text-xs font-bold text-[#6D28A8] hover:bg-[#E4D6F2]"
          >
            Manage Products
          </Link>
        </section>
      </div>

      {/* Recent Sales */}
      <section className="mb-7 overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
          <div>
            <h2 className="text-lg font-bold text-[#32104F]">
              Recent Sales
            </h2>
            <p className="mt-1 text-xs text-gray-400">
              Latest recorded transactions
            </p>
          </div>

          <Link
            to="/manager/sales"
            className="text-xs font-semibold text-[#7029A8] hover:underline"
          >
            View all sales
          </Link>
        </div>

        {dashboardData.recentSales.length === 0 ? (
          <div className="p-10 text-center">
            <ShoppingBag
              size={30}
              className="mx-auto mb-3 text-[#8B5BAA]"
            />
            <p className="font-semibold text-[#32104F]">
              No sales recorded yet
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Your recent sales will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs text-gray-500">
                <tr>
                  <th className="px-5 py-3">Receipt</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3 text-right">Total</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {dashboardData.recentSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-purple-50/50">
                    <td className="px-5 py-4 font-semibold text-[#32104F]">
                      {sale.receiptNumber || sale.id.slice(0, 8)}
                    </td>
                    <td className="px-5 py-4 text-gray-500">
                      {formatDate(sale.createdAt || sale.saleDate || sale.date)}
                    </td>
                    <td className="px-5 py-4 text-gray-500">
                      {sale.paymentMethod || "—"}
                    </td>
                    <td className="px-5 py-4 text-right font-bold text-[#32104F]">
                      {money(sale.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Stock Movements */}
      <section className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
          <div>
            <h2 className="text-lg font-bold text-[#32104F]">
              Recent Stock Movements
            </h2>
            <p className="mt-1 text-xs text-gray-400">
              Latest stock deductions and supplier receipts
            </p>
          </div>

          <Link
            to="/manager/stock-movements"
            className="text-xs font-semibold text-[#7029A8] hover:underline"
          >
            View all movements
          </Link>
        </div>

        {dashboardData.recentMovements.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center p-6 text-center">
            <Clock
              size={28}
              className="mb-3 text-[#8B5BAA]"
            />
            <h3 className="font-semibold text-[#32104F]">
              No stock movements recorded
            </h3>
            <p className="mt-2 text-sm text-gray-400">
              Stock receipts and deductions will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs text-gray-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Movement</th>
                  <th className="px-5 py-3">Quantity</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {dashboardData.recentMovements.map((movement) => {
                  const isStockIn = String(movement.type || "")
                    .toLowerCase()
                    .includes("in");

                  return (
                    <tr key={movement.id} className="hover:bg-purple-50/50">
                      <td className="px-5 py-4 font-semibold text-[#32104F]">
                        {movement.productName || movement.name || "Product"}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                            isStockIn
                              ? "bg-green-100 text-green-700"
                              : "bg-orange-100 text-orange-700"
                          }`}
                        >
                          {movement.type || "Stock Movement"}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {Number(movement.quantity || 0)}
                      </td>

                      <td className="px-5 py-4 text-gray-500">
                        {formatDate(
                          movement.createdAt ||
                          movement.movementDate ||
                          movement.date
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Additional Summary */}
      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          to="/manager/purchases"
          className="flex items-center justify-between rounded-2xl border border-purple-100 bg-white p-5 shadow-sm hover:border-purple-300"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-purple-100 p-3 text-purple-700">
              <ClipboardList size={22} />
            </div>
            <div>
              <p className="text-sm text-gray-500">
                Pending Purchases
              </p>
              <p className="text-2xl font-bold text-[#32104F]">
                {dashboardData.pendingPurchases.length}
              </p>
            </div>
          </div>
          <ArrowRight size={19} className="text-gray-400" />
        </Link>

        <Link
          to="/manager/suppliers"
          className="flex items-center justify-between rounded-2xl border border-purple-100 bg-white p-5 shadow-sm hover:border-purple-300"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <Truck size={22} />
            </div>
            <div>
              <p className="text-sm text-gray-500">
                Registered Suppliers
              </p>
              <p className="text-2xl font-bold text-[#32104F]">
                {dashboardData.supplierCount}
              </p>
            </div>
          </div>
          <ArrowRight size={19} className="text-gray-400" />
        </Link>
      </div>

    </div>
  );
}

export default ManagerDashboard;
