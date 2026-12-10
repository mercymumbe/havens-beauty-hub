
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import {
  db,
  BUSINESS_ID,
  getCurrentUser,
} from "../firebase";

import { Link } from "react-router-dom";

import {
  Bell,
  Plus,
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
  Receipt,
  Loader2,
  Wallet,
  Users,
  UserCheck,
  UserCog,
  Settings,
  ShieldCheck,
  CalendarDays,
  RefreshCw,
  CheckCircle,
  XCircle,
  TrendingUp,
} from "lucide-react";

// ==========================================
// HELPERS
// ==========================================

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

const getProductCost = (product) =>
  Number(
    product.buyingPrice ??
    product.costPrice ??
    product.purchasePrice ??
    0
  );

const formatDate = (value) => {
  const date = getDate(value);

  if (!date) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getAccountStatus = (user) => {
  if (user.status === "pending") return "Pending";

  if (
    user.status === "active" &&
    user.active === true
  ) {
    return "Active";
  }

  return "Disabled";
};

// ==========================================
// ADMIN DASHBOARD
// ==========================================

function AdminDashboard() {

  // ==========================================
  // LOGGED-IN ADMINISTRATOR
  // ==========================================

  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadCurrentUser = async () => {
      try {
        const user = await getCurrentUser();

        if (isMounted) {
          setCurrentUser(user);
        }
      } catch (error) {
        console.error(
          "Unable to load administrator profile:",
          error
        );
      }
    };

    loadCurrentUser();

    return () => {
      isMounted = false;
    };
  }, []);

  // ==========================================
  // DASHBOARD STATES
  // ==========================================

  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [stockMovements, setStockMovements] = useState([]);
  const [users, setUsers] = useState([]);
  const [expenses, setExpenses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ==========================================
  // FIRESTORE REAL-TIME LISTENERS
  // ==========================================

  useEffect(() => {
    const unsubscribers = [];

    const collections = [
      {
        name: "sales",
        setter: setSales,
      },
      {
        name: "products",
        setter: setProducts,
      },
      {
        name: "purchases",
        setter: setPurchases,
      },
      {
        name: "suppliers",
        setter: setSuppliers,
      },
      {
        name: "stockMovements",
        setter: setStockMovements,
      },
      {
        name: "users",
        setter: setUsers,
      },
      {
        name: "expenses",
        setter: setExpenses,
      },
    ];

    let completed = 0;

    const finishLoading = () => {
      completed += 1;

      if (completed === collections.length) {
        setLoading(false);
      }
    };

    collections.forEach(({ name, setter }) => {
      const q = query(
        collection(db, name),
        where("businessId", "==", BUSINESS_ID)
      );

      const unsubscribe = onSnapshot(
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
        (err) => {
          console.error(
            `Admin dashboard ${name} error:`,
            err
          );

          setError(
            "Some dashboard information could not be loaded. Check your Firestore permissions."
          );

          finishLoading();
        }
      );

      unsubscribers.push(unsubscribe);
    });

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, []);

  // ==========================================
  // DASHBOARD CALCULATIONS
  // ==========================================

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
      (total, sale) =>
        total + (Number(sale.total) || 0),
      0
    );

    const totalRevenue = sales.reduce(
      (total, sale) =>
        total + (Number(sale.total) || 0),
      0
    );

    // ==========================================
    // INVENTORY
    // ==========================================

    const availableProducts = products.filter(
      (product) => getStock(product) > 0
    );

    const outOfStockProducts = products.filter(
      (product) => getStock(product) <= 0
    );

    const lowStockProducts = products.filter((product) => {
      const stock = getStock(product);

      const reorderLevel = Number(
        product.reorderLevel ?? 0
      );

      return stock > 0 && stock <= reorderLevel;
    });

    const stockValuation = products.reduce(
      (total, product) =>
        total + getStock(product) * getProductCost(product),
      0
    );

    // ==========================================
    // PURCHASES
    // ==========================================

    const pendingPurchases = purchases.filter((purchase) => {
      const status = String(purchase.status || "")
        .trim()
        .toLowerCase();

      return ![
        "received",
        "completed",
        "cancelled",
      ].includes(status);
    });

    const totalPurchases = purchases.reduce(
      (total, purchase) =>
        total + getPurchaseAmount(purchase),
      0
    );

    // ==========================================
    // USER ACCOUNT STATISTICS
    // ==========================================

    const staffAccounts = users.filter(
      (user) => user.role === "staff"
    );

    const managerAccounts = users.filter(
      (user) => user.role === "manager"
    );

    const adminAccounts = users.filter(
      (user) => user.role === "admin"
    );

    const pendingAccounts = users.filter(
      (user) =>
        ["staff", "manager"].includes(user.role) &&
        getAccountStatus(user) === "Pending"
    );

    const activeAccounts = users.filter(
      (user) =>
        ["staff", "manager"].includes(user.role) &&
        getAccountStatus(user) === "Active"
    );

    const disabledAccounts = users.filter(
      (user) =>
        ["staff", "manager"].includes(user.role) &&
        getAccountStatus(user) === "Disabled"
    );

    // ==========================================
    // EXPENSES
    // ==========================================

    const totalExpenses = expenses.reduce(
      (total, expense) =>
        total +
        Number(
          expense.amount ??
          expense.total ??
          0
        ),
      0
    );

    // ==========================================
    // RECENT TRANSACTIONS
    // ==========================================

    const recentSales = [...sales]
      .sort(
        (a, b) =>
          (getSaleDate(b)?.getTime() || 0) -
          (getSaleDate(a)?.getTime() || 0)
      )
      .slice(0, 5);

    const recentMovements = [...stockMovements]
      .sort(
        (a, b) =>
          (getMovementDate(b)?.getTime() || 0) -
          (getMovementDate(a)?.getTime() || 0)
      )
      .slice(0, 6);

    // ==========================================
    // LAST SEVEN DAYS
    // ==========================================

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

          return (
            saleDate &&
            saleDate >= date &&
            saleDate < nextDate
          );
        })
        .reduce(
          (total, sale) =>
            total + (Number(sale.total) || 0),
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
          (total, purchase) =>
            total + getPurchaseAmount(purchase),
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
      totalRevenue,
      totalTransactions: sales.length,

      availableProducts: availableProducts.length,
      totalProducts: products.length,
      outOfStockProducts,
      lowStockProducts,
      stockValuation,

      pendingPurchases,
      totalPurchases,

      supplierCount: suppliers.length,

      staffCount: staffAccounts.length,
      managerCount: managerAccounts.length,
      adminCount: adminAccounts.length,

      pendingAccounts,
      activeAccounts,
      disabledAccounts,

      totalExpenses,

      recentSales,
      recentMovements,
      lastSevenDays,
    };
  }, [
    sales,
    products,
    purchases,
    suppliers,
    stockMovements,
    users,
    expenses,
  ]);

  // ==========================================
  // CHART
  // ==========================================

  const maxChartValue = Math.max(
    1,
    ...dashboardData.lastSevenDays.flatMap((day) => [
      day.sales,
      day.purchases,
    ])
  );

  // ==========================================
  // COLORS
  // ==========================================

  const colorStyles = {
    purple: "bg-purple-100 text-purple-700",
    blue: "bg-blue-100 text-blue-700",
    green: "bg-green-100 text-green-700",
    yellow: "bg-yellow-100 text-yellow-700",
    red: "bg-red-100 text-red-700",
  };

  // ==========================================
  // STATISTICS
  // ==========================================

  const stats = [
    {
      title: "Today's Revenue",
      value: money(dashboardData.todayRevenue),
      description: "Sales recorded today",
      icon: Wallet,
      color: "purple",
    },
    {
      title: "Total Transactions",
      value: dashboardData.totalTransactions,
      description: "All recorded sales",
      icon: Receipt,
      color: "blue",
    },
    {
      title: "Stock Valuation",
      value: money(dashboardData.stockValuation),
      description: "Current stock at recorded cost",
      icon: Boxes,
      color: "green",
    },
    {
      title: "Total Products",
      value: dashboardData.totalProducts,
      description: "Registered inventory products",
      icon: Package,
      color: "yellow",
    },
    {
      title: "Staff Accounts",
      value: dashboardData.staffCount,
      description: "Registered staff members",
      icon: Users,
      color: "blue",
    },
    {
      title: "Manager Accounts",
      value: dashboardData.managerCount,
      description: "Registered managers",
      icon: UserCog,
      color: "purple",
    },
    {
      title: "Pending Approvals",
      value: dashboardData.pendingAccounts.length,
      description: "Accounts awaiting approval",
      icon: Clock,
      color: "yellow",
    },
    {
      title: "Low Stock Alerts",
      value: dashboardData.lowStockProducts.length,
      description: "Products requiring attention",
      icon: AlertTriangle,
      color: "red",
    },
  ];

  // ==========================================
  // QUICK ACCESS
  // ==========================================

  const quickLinks = [
    {
      title: "Products",
      description: "Manage business inventory",
      icon: Package,
      path: "/admin/products",
      color: "purple",
    },
    {
      title: "Sales",
      description: "View and record sales",
      icon: ShoppingBag,
      path: "/admin/sales",
      color: "blue",
    },
    {
      title: "Daily Sales",
      description: "Review daily transactions",
      icon: CalendarDays,
      path: "/admin/daily-sales",
      color: "green",
    },
    {
      title: "Purchases",
      description: "Manage stock purchases",
      icon: ClipboardList,
      path: "/admin/purchases",
      color: "yellow",
    },
    {
      title: "Suppliers",
      description: "Manage supplier records",
      icon: Truck,
      path: "/admin/suppliers",
      color: "blue",
    },
    {
      title: "Stock Movements",
      description: "Track stock in and out",
      icon: Boxes,
      path: "/admin/stock-movements",
      color: "green",
    },
    {
      title: "Profit Analysis",
      description: "Business profitability",
      icon: BarChart3,
      path: "/admin/profit-analysis",
      color: "purple",
    },
    {
      title: "Staff Management",
      description: "Manage staff and managers",
      icon: Users,
      path: "/admin/staff-management",
      color: "yellow",
    },
    {
      title: "Settings",
      description: "Business configuration",
      icon: Settings,
      path: "/admin/settings",
      color: "purple",
    },
    {
      title: "My Profile",
      description: "View and update your profile",
      icon: UserCircle,
      path: "/admin/profile",
      color: "blue",
    },
  ];

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#F5F3FC] px-4">
        <div className="text-center">
          <Loader2
            size={38}
            className="mx-auto animate-spin text-[#6D28A8]"
          />

          <p className="mt-3 text-sm text-gray-500">
            Loading admin dashboard...
          </p>
        </div>
      </div>
    );
  }

  // ==========================================
  // DASHBOARD
  // ==========================================

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[#F5F3FC] p-4 md:p-6 lg:p-8">

      {/* ==================================
          PERSONALIZED ADMIN HEADER
      ================================== */}

      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[#32104F] md:text-3xl">
            Welcome, {currentUser?.name || "Administrator"}
          </h1>

        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-3">
          <Link
            to="/admin/staff-management"
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-purple-100 bg-white px-4 py-3 text-xs font-semibold text-[#32104F] shadow-sm hover:bg-purple-50 sm:text-sm"
          >
            <Users size={17} />

            Manage Accounts

            {dashboardData.pendingAccounts.length > 0 && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                {dashboardData.pendingAccounts.length}
              </span>
            )}
          </Link>

          <Link
            to="/admin/sales"
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#6D28A8] px-4 py-3 text-xs font-semibold text-white hover:bg-[#521C83] sm:text-sm"
          >
            <Plus size={18} />
            Record Sale
          </Link>
        </div>
      </div>

      {/* ==================================
          ERROR
      ================================== */}

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle
            size={20}
            className="mt-0.5 shrink-0"
          />

          <span>{error}</span>
        </div>
      )}

      {/* ==================================
          KEY BUSINESS STATISTICS
      ================================== */}

      <section className="mb-7">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#32104F]">
            Business Overview
          </h2>

        </div>

        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="min-w-0 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="mb-5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-500 sm:text-sm">
                    {stat.title}
                  </span>

                  <div
                    className={`shrink-0 rounded-lg p-2 ${colorStyles[stat.color]}`}
                  >
                    <Icon size={19} />
                  </div>
                </div>

                <h3 className="break-words text-xl font-bold text-[#32104F] sm:text-2xl">
                  {stat.value}
                </h3>

                <p className="mt-2 text-[11px] text-gray-400 sm:text-xs">
                  {stat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================================
          ACCOUNT OVERVIEW
      ================================== */}

      <section className="mb-7 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#32104F]">
              Account Overview
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Monitor staff and manager account activity.
            </p>
          </div>

          <Link
            to="/admin/staff-management"
            className="text-xs font-semibold text-[#7029A8] hover:underline"
          >
            Manage accounts
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
          <div className="rounded-xl bg-green-50 p-4">
            <div className="mb-2 flex items-center gap-2 text-green-700">
              <UserCheck size={19} />

              <span className="text-xs font-semibold">
                Active Accounts
              </span>
            </div>

            <p className="text-2xl font-bold text-green-800">
              {dashboardData.activeAccounts.length}
            </p>
          </div>

          <div className="rounded-xl bg-yellow-50 p-4">
            <div className="mb-2 flex items-center gap-2 text-yellow-700">
              <Clock size={19} />

              <span className="text-xs font-semibold">
                Pending Approval
              </span>
            </div>

            <p className="text-2xl font-bold text-yellow-800">
              {dashboardData.pendingAccounts.length}
            </p>
          </div>

          <div className="rounded-xl bg-red-50 p-4">
            <div className="mb-2 flex items-center gap-2 text-red-700">
              <UserCog size={19} />

              <span className="text-xs font-semibold">
                Disabled Accounts
              </span>
            </div>

            <p className="text-2xl font-bold text-red-800">
              {dashboardData.disabledAccounts.length}
            </p>
          </div>
        </div>

        {dashboardData.pendingAccounts.length > 0 && (
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-yellow-200 bg-yellow-50 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <Bell
                size={20}
                className="mt-0.5 shrink-0 text-yellow-700"
              />

              <div>
                <p className="text-sm font-bold text-yellow-900">
                  Accounts awaiting approval
                </p>

                <p className="mt-1 text-xs text-yellow-800">
                  There are {dashboardData.pendingAccounts.length} Staff or Manager accounts awaiting your attention.
                </p>
              </div>
            </div>

            <Link
              to="/admin/staff-management"
              className="flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#6D28A8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#521C83]"
            >
              Review Accounts
              <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </section>

      {/* ==================================
          QUICK ACCESS
      ================================== */}

      <section className="mb-7">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#32104F]">
            Administrative Quick Access
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Access business operations and administrative pages.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4">
          {quickLinks.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.path}
                to={item.path}
                className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm transition hover:border-purple-300 hover:shadow-md sm:p-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`shrink-0 rounded-xl p-3 ${colorStyles[item.color]}`}
                  >
                    <Icon size={21} />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[#32104F] sm:text-base">
                      {item.title}
                    </h3>

                    <p className="mt-1 text-[11px] leading-4 text-gray-400 sm:text-xs">
                      {item.description}
                    </p>
                  </div>
                </div>

                <ArrowRight
                  size={17}
                  className="shrink-0 text-gray-300"
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* ==================================
          SALES VS PURCHASES
      ================================== */}

      <div className="mb-7 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">

        <section className="min-w-0 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5 lg:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#32104F]">
                Sales vs. Purchases
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                Seven-day business activity.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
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

          <div className="flex h-48 items-end justify-around gap-1 border-b border-gray-100 pb-2 sm:h-64 sm:gap-3">
            {dashboardData.lastSevenDays.map((day, index) => (
              <div
                key={`${day.label}-${index}`}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
              >
                <div className="flex h-full w-full items-end justify-center gap-1">
                  <div
                    title={`Sales: ${money(day.sales)}`}
                    className="w-2 rounded-t-md bg-[#7029A8] sm:w-4"
                    style={{
                      height: `${Math.max(
                        day.sales > 0 ? 3 : 0,
                        (day.sales / maxChartValue) * 85
                      )}%`,
                    }}
                  />

                  <div
                    title={`Purchases: ${money(day.purchases)}`}
                    className="w-2 rounded-t-md bg-[#D6AC55] sm:w-4"
                    style={{
                      height: `${Math.max(
                        day.purchases > 0 ? 3 : 0,
                        (day.purchases / maxChartValue) * 85
                      )}%`,
                    }}
                  />
                </div>

                <span className="text-[10px] text-gray-400 sm:text-xs">
                  {day.label}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 text-xs text-gray-500 sm:grid-cols-2 sm:gap-3">
            <span>
              Today's sales:{" "}
              <strong className="text-[#32104F]">
                {money(dashboardData.lastSevenDays[6]?.sales || 0)}
              </strong>
            </span>

            <span>
              Today's purchases:{" "}
              <strong className="text-[#32104F]">
                {money(dashboardData.lastSevenDays[6]?.purchases || 0)}
              </strong>
            </span>
          </div>
        </section>

        {/* ==================================
            PRIORITY RESTOCK
        ================================== */}

        <section className="min-w-0 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#32104F]">
                Priority Restock
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                Products requiring attention.
              </p>
            </div>

            <Link
              to="/admin/products"
              className="shrink-0 text-xs font-semibold text-[#7029A8] hover:underline"
            >
              View all
            </Link>
          </div>

          {dashboardData.lowStockProducts.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center text-center">
              <div className="mb-3 rounded-full bg-purple-50 p-4">
                <Package
                  size={28}
                  className="text-[#8B5BAA]"
                />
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
              {dashboardData.lowStockProducts
                .slice(0, 6)
                .map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-purple-50 p-3"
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
            to="/admin/products"
            className="mt-4 flex min-h-11 w-full items-center justify-center rounded-xl bg-[#F0EAF8] px-4 py-3 text-xs font-bold text-[#6D28A8] hover:bg-[#E4D6F2]"
          >
            Manage Inventory
          </Link>
        </section>
      </div>

      {/* ==================================
          RECENT SALES
      ================================== */}

      <section className="mb-7 min-w-0 overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-bold text-[#32104F]">
              Recent Sales
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Latest recorded business transactions.
            </p>
          </div>

          <Link
            to="/admin/sales"
            className="text-xs font-semibold text-[#7029A8] hover:underline"
          >
            View all sales
          </Link>
        </div>

        {dashboardData.recentSales.length === 0 ? (
          <div className="p-8 text-center sm:p-10">
            <ShoppingBag
              size={30}
              className="mx-auto mb-3 text-[#8B5BAA]"
            />

            <p className="font-semibold text-[#32104F]">
              No sales recorded yet
            </p>

            <p className="mt-1 text-sm text-gray-400">
              Recent sales will appear here.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs sm:text-sm">
              <thead className="bg-[#FAF7FC] text-xs text-gray-500">
                <tr>
                  <th className="whitespace-nowrap px-3 py-3 sm:px-5">
                    Receipt
                  </th>

                  <th className="whitespace-nowrap px-3 py-3 sm:px-5">
                    Date
                  </th>

                  <th className="whitespace-nowrap px-3 py-3 sm:px-5">
                    Payment
                  </th>

                  <th className="whitespace-nowrap px-3 py-3 text-right sm:px-5">
                    Total
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {dashboardData.recentSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="hover:bg-purple-50/50"
                  >
                    <td className="whitespace-nowrap px-3 py-4 font-semibold text-[#32104F] sm:px-5">
                      {sale.receiptNumber || sale.id.slice(0, 8)}
                    </td>

                    <td className="whitespace-nowrap px-3 py-4 text-gray-500 sm:px-5">
                      {formatDate(
                        sale.createdAt ||
                        sale.saleDate ||
                        sale.date
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-4 text-gray-500 sm:px-5">
                      {sale.paymentMethod || "—"}
                    </td>

                    <td className="whitespace-nowrap px-3 py-4 text-right font-bold text-[#32104F] sm:px-5">
                      {money(sale.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ==================================
          RECENT STOCK MOVEMENTS
      ================================== */}

      <section className="mb-7 min-w-0 overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-bold text-[#32104F]">
              Recent Stock Movements
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Latest stock deductions and supplier receipts.
            </p>
          </div>

          <Link
            to="/admin/stock-movements"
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
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs sm:text-sm">
              <thead className="bg-[#FAF7FC] text-xs text-gray-500">
                <tr>
                  <th className="whitespace-nowrap px-3 py-3 sm:px-5">
                    Product
                  </th>

                  <th className="whitespace-nowrap px-3 py-3 sm:px-5">
                    Movement
                  </th>

                  <th className="whitespace-nowrap px-3 py-3 sm:px-5">
                    Quantity
                  </th>

                  <th className="whitespace-nowrap px-3 py-3 sm:px-5">
                    Date
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {dashboardData.recentMovements.map((movement) => {
                  const isStockIn = String(movement.type || "")
                    .toLowerCase()
                    .includes("in");

                  return (
                    <tr
                      key={movement.id}
                      className="hover:bg-purple-50/50"
                    >
                      <td className="max-w-[180px] truncate px-3 py-4 font-semibold text-[#32104F] sm:px-5">
                        {movement.productName ||
                          movement.name ||
                          "Product"}
                      </td>

                      <td className="whitespace-nowrap px-3 py-4 sm:px-5">
                        <span
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold sm:px-3 sm:text-xs ${
                            isStockIn
                              ? "bg-green-100 text-green-700"
                              : "bg-orange-100 text-orange-700"
                          }`}
                        >
                          {movement.type || "Stock Movement"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-3 py-4 text-gray-600 sm:px-5">
                        {Number(movement.quantity || 0)}
                      </td>

                      <td className="whitespace-nowrap px-3 py-4 text-gray-500 sm:px-5">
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

      {/* ==================================
          ADDITIONAL BUSINESS SUMMARY
      ================================== */}

      <section className="mb-7">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#32104F]">
            Business Activity
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Additional operational summaries.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <Link
            to="/admin/purchases"
            className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm hover:border-purple-300 sm:p-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="shrink-0 rounded-xl bg-purple-100 p-3 text-purple-700">
                <ClipboardList size={22} />
              </div>

              <div className="min-w-0">
                <p className="text-xs text-gray-500 sm:text-sm">
                  Pending Purchases
                </p>

                <p className="text-2xl font-bold text-[#32104F]">
                  {dashboardData.pendingPurchases.length}
                </p>
              </div>
            </div>

            <ArrowRight
              size={19}
              className="shrink-0 text-gray-400"
            />
          </Link>

          <Link
            to="/admin/suppliers"
            className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm hover:border-purple-300 sm:p-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="shrink-0 rounded-xl bg-blue-100 p-3 text-blue-700">
                <Truck size={22} />
              </div>

              <div className="min-w-0">
                <p className="text-xs text-gray-500 sm:text-sm">
                  Registered Suppliers
                </p>

                <p className="text-2xl font-bold text-[#32104F]">
                  {dashboardData.supplierCount}
                </p>
              </div>
            </div>

            <ArrowRight
              size={19}
              className="shrink-0 text-gray-400"
            />
          </Link>

          <Link
            to="/admin/purchases"
            className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm hover:border-purple-300 sm:p-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="shrink-0 rounded-xl bg-yellow-100 p-3 text-yellow-700">
                <ShoppingBag size={22} />
              </div>

              <div className="min-w-0">
                <p className="text-xs text-gray-500 sm:text-sm">
                  Total Purchases
                </p>

                <p className="break-words text-lg font-bold text-[#32104F]">
                  {money(dashboardData.totalPurchases)}
                </p>
              </div>
            </div>

            <ArrowRight
              size={19}
              className="shrink-0 text-gray-400"
            />
          </Link>

          <Link
            to="/admin/profit-analysis"
            className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm hover:border-purple-300 sm:p-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="shrink-0 rounded-xl bg-green-100 p-3 text-green-700">
                <TrendingUp size={22} />
              </div>

              <div className="min-w-0">
                <p className="text-xs text-gray-500 sm:text-sm">
                  Profit Analysis
                </p>

                <p className="text-sm font-bold text-[#32104F]">
                  Open Report
                </p>
              </div>
            </div>

            <ArrowRight
              size={19}
              className="shrink-0 text-gray-400"
            />
          </Link>
        </div>
      </section>

      {/* ==================================
          INVENTORY SUMMARY
      ================================== */}

      <section className="mb-7 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-5">
          <h2 className="text-lg font-bold text-[#32104F]">
            Inventory Health
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Current inventory availability.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
          <div className="rounded-xl bg-green-50 p-4">
            <div className="mb-2 flex items-center gap-2 text-green-700">
              <CheckCircle size={19} />

              <span className="text-xs font-semibold">
                Available Products
              </span>
            </div>

            <p className="text-2xl font-bold text-green-800">
              {dashboardData.availableProducts}
            </p>
          </div>

          <div className="rounded-xl bg-yellow-50 p-4">
            <div className="mb-2 flex items-center gap-2 text-yellow-700">
              <AlertTriangle size={19} />

              <span className="text-xs font-semibold">
                Low Stock
              </span>
            </div>

            <p className="text-2xl font-bold text-yellow-800">
              {dashboardData.lowStockProducts.length}
            </p>
          </div>

          <div className="rounded-xl bg-red-50 p-4">
            <div className="mb-2 flex items-center gap-2 text-red-700">
              <XCircle size={19} />

              <span className="text-xs font-semibold">
                Out of Stock
              </span>
            </div>

            <p className="text-2xl font-bold text-red-800">
              {dashboardData.outOfStockProducts.length}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-gray-500">
              Total inventory value at recorded buying cost
            </p>

            <p className="mt-1 text-xl font-bold text-[#32104F]">
              {money(dashboardData.stockValuation)}
            </p>
          </div>

          <Link
            to="/admin/products"
            className="flex min-h-10 items-center gap-2 rounded-lg bg-[#F0EAF8] px-4 py-2 text-xs font-bold text-[#6D28A8] hover:bg-[#E4D6F2]"
          >
            View Inventory
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      {/* ==================================
          EXPENSE SUMMARY
      ================================== */}

      <section className="mb-7 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-orange-100 p-3 text-orange-700">
              <Wallet size={22} />
            </div>

            <div>
              <h2 className="text-sm font-bold text-[#32104F]">
                Recorded Business Expenses
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                Total amount in the expenses collection.
              </p>
            </div>
          </div>

          <p className="break-words text-xl font-bold text-[#32104F]">
            {money(dashboardData.totalExpenses)}
          </p>
        </div>
      </section>

    </div>
  );
}

export default AdminDashboard;
