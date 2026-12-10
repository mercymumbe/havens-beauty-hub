
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import { onAuthStateChanged } from "firebase/auth";

import { auth, db, getCurrentUser } from "../firebase";

import { Link } from "react-router-dom";

import {
  Plus,
  Wallet,
  Receipt,
  Package,
  AlertTriangle,
  ShoppingBag,
  UserCircle,
  ArrowRight,
  Loader2,
  CalendarDays,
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

const getSaleDate = (sale) =>
  getDate(sale.createdAt || sale.saleDate || sale.date);

const getStock = (product) =>
  Number(product.stockQuantity ?? product.quantity ?? 0);

const formatDate = (value) => {
  const date = getDate(value);

  if (!date) return "—";

  return date.toLocaleString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

function StaffDashboard() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [staffName, setStaffName] = useState("Staff");

  useEffect(() => {
    let unsubscribeSales = null;
    let unsubscribeProducts = null;
    let isMounted = true;

    let salesLoaded = false;
    let productsLoaded = false;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeSales) unsubscribeSales();
      if (unsubscribeProducts) unsubscribeProducts();

      unsubscribeSales = null;
      unsubscribeProducts = null;

      salesLoaded = false;
      productsLoaded = false;

      if (!user) {
        setError("Please log in to access your dashboard.");
        setLoading(false);
        setStaffName("Staff");
        setSales([]);
        setProducts([]);
        return;
      }

      setLoading(true);
      setError("");

      // Load the logged-in staff member's profile.
      try {
        const profile = await getCurrentUser();

        if (!isMounted) return;

        setStaffName(profile?.name || "Staff");
      } catch (err) {
        console.error("Staff profile error:", err);

        if (isMounted) {
          setStaffName("Staff");
        }
      }

      if (!isMounted) return;

      const finishLoading = () => {
        if (salesLoaded && productsLoaded) {
          setLoading(false);
        }
      };

      // Only load sales belonging to this staff member.
      const salesQuery = query(
        collection(db, "sales"),
        where("businessId", "==", BUSINESS_ID),
        where("staffId", "==", user.uid)
      );

      unsubscribeSales = onSnapshot(
        salesQuery,
        (snapshot) => {
          if (!isMounted) return;

          setSales(
            snapshot.docs.map((document) => ({
              id: document.id,
              ...document.data(),
            }))
          );

          salesLoaded = true;
          finishLoading();
        },
        (err) => {
          console.error("Staff sales error:", err);

          if (!isMounted) return;

          setError(
            "Unable to load your sales records. Please refresh the page."
          );

          salesLoaded = true;
          finishLoading();
        }
      );

      // Staff can read products under the existing Firestore rules.
      const productsQuery = query(
        collection(db, "products"),
        where("businessId", "==", BUSINESS_ID)
      );

      unsubscribeProducts = onSnapshot(
        productsQuery,
        (snapshot) => {
          if (!isMounted) return;

          setProducts(
            snapshot.docs.map((document) => ({
              id: document.id,
              ...document.data(),
            }))
          );

          productsLoaded = true;
          finishLoading();
        },
        (err) => {
          console.error("Staff products error:", err);

          if (!isMounted) return;

          setError(
            "Unable to load inventory information. Please refresh the page."
          );

          productsLoaded = true;
          finishLoading();
        }
      );
    });

    return () => {
      isMounted = false;

      unsubscribeAuth();

      if (unsubscribeSales) unsubscribeSales();
      if (unsubscribeProducts) unsubscribeProducts();
    };
  }, []);

  const dashboardData = useMemo(() => {
    const now = new Date();

    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );

    const startOfTomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    );

    const todaySales = sales.filter((sale) => {
      const date = getSaleDate(sale);

      return (
        date &&
        date >= startOfToday &&
        date < startOfTomorrow
      );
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

    const recentSales = [...sales]
      .sort((a, b) => {
        return (
          (getSaleDate(b)?.getTime() || 0) -
          (getSaleDate(a)?.getTime() || 0)
        );
      })
      .slice(0, 6);

    return {
      todayRevenue,
      todayTransactions: todaySales.length,
      availableProducts: availableProducts.length,
      lowStockProducts,
      recentSales,
    };
  }, [sales, products]);

  const stats = [
    {
      title: "My Sales Today",
      value: money(dashboardData.todayRevenue),
      description: "Your revenue recorded today",
      icon: Wallet,
      color: "purple",
    },
    {
      title: "Transactions Today",
      value: dashboardData.todayTransactions,
      description: "Sales you recorded today",
      icon: Receipt,
      color: "blue",
    },
    {
      title: "Available Products",
      value: dashboardData.availableProducts,
      description: "Products currently in stock",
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

  const colorStyles = {
    purple: "bg-purple-100 text-purple-700",
    blue: "bg-blue-100 text-blue-700",
    green: "bg-green-100 text-green-700",
    yellow: "bg-yellow-100 text-yellow-700",
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#F5F3FC]">
        <div className="text-center">
          <Loader2
            size={38}
            className="mx-auto animate-spin text-[#6D28A8]"
          />

          <p className="mt-3 text-sm text-gray-500">
            Loading staff dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F3FC] p-4 md:p-6 lg:p-8">

      {/* Header */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[#32104F] md:text-3xl">
            Welcome, {staffName}
          </h1>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-3">
          <Link
            to="/staff/profile"
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-purple-100 bg-white px-4 py-3 text-sm font-semibold text-[#32104F] shadow-sm hover:bg-purple-50"
          >
            <UserCircle size={18} />
            My Profile
          </Link>

          <Link
            to="/staff/sales"
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#6D28A8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#521C83]"
          >
            <Plus size={18} />
            Record Sale
          </Link>
        </div>
      </div>

      {/* Error */}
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
            Access your daily work pages.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            to="/staff/sales"
            className="group flex items-center justify-between rounded-2xl border border-purple-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-purple-300 hover:shadow-md"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-purple-100 p-3 text-purple-700">
                <ShoppingBag size={23} />
              </div>

              <div>
                <h3 className="font-bold text-[#32104F]">
                  Sales
                </h3>

                <p className="mt-1 text-xs text-gray-400">
                  Record customer transactions
                </p>
              </div>
            </div>

            <ArrowRight
              size={18}
              className="text-gray-300 transition group-hover:translate-x-1 group-hover:text-[#6D28A8]"
            />
          </Link>

          <Link
            to="/staff/products"
            className="group flex items-center justify-between rounded-2xl border border-purple-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-purple-300 hover:shadow-md"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
                <Package size={23} />
              </div>

              <div>
                <h3 className="font-bold text-[#32104F]">
                  Products
                </h3>

                <p className="mt-1 text-xs text-gray-400">
                  Check product availability
                </p>
              </div>
            </div>

            <ArrowRight
              size={18}
              className="text-gray-300 transition group-hover:translate-x-1 group-hover:text-[#6D28A8]"
            />
          </Link>

          <Link
            to="/staff/profile"
            className="group flex items-center justify-between rounded-2xl border border-purple-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-purple-300 hover:shadow-md"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-green-100 p-3 text-green-700">
                <UserCircle size={23} />
              </div>

              <div>
                <h3 className="font-bold text-[#32104F]">
                  My Profile
                </h3>

                <p className="mt-1 text-xs text-gray-400">
                  View your account information
                </p>
              </div>
            </div>

            <ArrowRight
              size={18}
              className="text-gray-300 transition group-hover:translate-x-1 group-hover:text-[#6D28A8]"
            />
          </Link>
        </div>
      </section>

      {/* Priority Restock */}
      <section className="mb-7 rounded-2xl border border-purple-100 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#32104F]">
              Low Stock Products
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Products that may require restocking
            </p>
          </div>

          <Link
            to="/staff/products"
            className="text-xs font-semibold text-[#7029A8] hover:underline"
          >
            View all
          </Link>
        </div>

        {dashboardData.lowStockProducts.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center text-center">
            <div className="mb-3 rounded-full bg-purple-50 p-4">
              <Package size={28} className="text-[#8B5BAA]" />
            </div>

            <h3 className="font-semibold text-[#32104F]">
              No low-stock alerts
            </h3>

            <p className="mt-2 text-sm text-gray-400">
              No products are currently at or below their reorder levels.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dashboardData.lowStockProducts.slice(0, 6).map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-purple-50 p-4"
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
      </section>

      {/* Recent Sales */}
      <section className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
          <div>
            <h2 className="text-lg font-bold text-[#32104F]">
              My Recent Sales
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Your latest recorded transactions
            </p>
          </div>

          <Link
            to="/staff/sales"
            className="text-xs font-semibold text-[#7029A8] hover:underline"
          >
            Open Sales
          </Link>
        </div>

        {dashboardData.recentSales.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center p-6 text-center">
            <ShoppingBag
              size={30}
              className="mb-3 text-[#8B5BAA]"
            />

            <h3 className="font-semibold text-[#32104F]">
              No sales recorded yet
            </h3>

            <p className="mt-2 text-sm text-gray-400">
              Your sales transactions will appear here.
            </p>

            <Link
              to="/staff/sales"
              className="mt-4 rounded-xl bg-[#6D28A8] px-5 py-3 text-xs font-bold text-white hover:bg-[#521C83]"
            >
              Record Your First Sale
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-[#FAF7FC] text-xs text-gray-500">
                <tr>
                  <th className="px-5 py-3">Receipt Number</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Payment Method</th>
                  <th className="px-5 py-3 text-right">Total</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {dashboardData.recentSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="hover:bg-purple-50/50"
                  >
                    <td className="px-5 py-4 font-semibold text-[#32104F]">
                      {sale.receiptNumber || sale.id.slice(0, 8)}
                    </td>

                    <td className="px-5 py-4 text-gray-500">
                      {formatDate(
                        sale.createdAt ||
                        sale.saleDate ||
                        sale.date
                      )}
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

      {/* Footer */}
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-100 bg-white p-5">
        <div className="flex items-center gap-3">
          <CalendarDays size={20} className="text-[#6D28A8]" />

          <div>
            <p className="text-sm font-semibold text-[#32104F]">
              Daily Sales Overview
            </p>

            <p className="text-xs text-gray-400">
              Your personal sales activity for today.
            </p>
          </div>
        </div>

        <Link
          to="/staff/sales"
          className="flex items-center gap-2 text-sm font-semibold text-[#6D28A8] hover:underline"
        >
          Go to Sales
          <ArrowRight size={16} />
        </Link>
      </div>

    </div>
  );
}

export default StaffDashboard;
