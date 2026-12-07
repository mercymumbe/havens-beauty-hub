
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import { auth, db } from "../firebase";

import {
  ArrowDownCircle,
  ArrowUpCircle,
  Search,
  Package,
  ShoppingCart,
  ClipboardList,
  AlertTriangle,
  Loader2,
  CalendarDays,
  X,
  RefreshCw,
  History,
} from "lucide-react";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const getDate = (timestamp) => {
  if (!timestamp) return null;

  if (timestamp?.toDate) return timestamp.toDate();

  if (timestamp instanceof Date) return timestamp;

  if (typeof timestamp === "number") return new Date(timestamp);

  if (typeof timestamp === "string") {
    const date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
};

const formatDate = (timestamp) => {
  const date = getDate(timestamp);

  if (!date) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (timestamp) => {
  const date = getDate(timestamp);

  if (!date) return "";

  return date.toLocaleTimeString("en-KE", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getMovementCategory = (movement) => {
  const type = String(movement.type || "").toLowerCase();
  const reason = String(movement.reason || "").toLowerCase();
  const reference = String(movement.reference || "").toLowerCase();

  if (
    type.includes("purchase") ||
    reason.includes("purchase received") ||
    reason.includes("purchase:") ||
    reference.includes("purchase")
  ) {
    return "Purchase Received";
  }

  if (
    type.includes("sale") ||
    reason.includes("sale") ||
    reference.includes("sale")
  ) {
    return "Sale";
  }

  if (type.includes("stock in")) return "Stock In";

  if (type.includes("stock out")) return "Stock Out";

  if (type.includes("return")) return "Stock In";

  return movement.type || "Other";
};

const getMovementStyle = (category) => {
  switch (category) {
    case "Purchase Received":
    case "Stock In":
      return {
        color: "bg-emerald-50 text-emerald-700",
        icon: ArrowDownCircle,
        direction: "IN",
      };

    case "Sale":
    case "Stock Out":
      return {
        color: "bg-red-50 text-red-700",
        icon: ArrowUpCircle,
        direction: "OUT",
      };

    default:
      return {
        color: "bg-gray-100 text-gray-700",
        icon: ClipboardList,
        direction: "—",
      };
  }
};

// --------------------------------------------------
// STOCK MOVEMENTS COMPONENT
// --------------------------------------------------

const StockMovements = () => {
  const [managerId, setManagerId] = useState("");
  const [movements, setMovements] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("");

  // --------------------------------------------------
  // IDENTIFY MANAGER ACCOUNT
  // --------------------------------------------------

  useEffect(() => {
    const resolveManager = async () => {
      const uid = auth.currentUser?.uid;

      if (!uid) {
        setError("Please sign in again to view stock movements.");
        setLoading(false);
        return;
      }

      try {
        const userSnapshot = await getDoc(doc(db, "users", uid));

        if (userSnapshot.exists()) {
          const userData = userSnapshot.data();
          setManagerId(userData.managerId || uid);
        } else {
          setManagerId(uid);
        }
      } catch (err) {
        console.error("Manager identification error:", err);
        setError("Unable to identify your inventory account.");
        setLoading(false);
      }
    };

    resolveManager();
  }, []);

  // --------------------------------------------------
  // FIRESTORE LISTENER
  // --------------------------------------------------

  useEffect(() => {
    if (!managerId) return;

    const movementsQuery = query(
      collection(db, "stockMovements"),
      where("managerId", "==", managerId)
    );

    const unsubscribe = onSnapshot(
      movementsQuery,
      (snapshot) => {
        const movementList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        movementList.sort((a, b) => {
          const dateA = getDate(a.createdAt)?.getTime() || 0;
          const dateB = getDate(b.createdAt)?.getTime() || 0;

          return dateB - dateA;
        });

        setMovements(movementList);
        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Stock movements error:", err);
        setError("Unable to load stock movement history.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [managerId]);

  // --------------------------------------------------
  // SUMMARY STATISTICS
  // --------------------------------------------------

  const stats = useMemo(() => {
    const purchaseReceived = movements.filter(
      (item) => getMovementCategory(item) === "Purchase Received"
    );

    const sales = movements.filter(
      (item) => getMovementCategory(item) === "Sale"
    );

    const stockIn = movements.filter(
      (item) => getMovementCategory(item) === "Stock In"
    );

    const stockOut = movements.filter(
      (item) => getMovementCategory(item) === "Stock Out"
    );

    return {
      total: movements.length,

      purchaseReceived: purchaseReceived.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
      ),

      sales: sales.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
      ),

      adjustments: stockIn.length + stockOut.length,
    };
  }, [movements]);

  // --------------------------------------------------
  // FILTER MOVEMENTS
  // --------------------------------------------------

  const filteredMovements = useMemo(() => {
    return movements.filter((movement) => {
      const category = getMovementCategory(movement);
      const searchText = search.toLowerCase().trim();

      const matchesSearch =
        !searchText ||
        String(movement.productName || "").toLowerCase().includes(searchText) ||
        String(movement.companyName || "").toLowerCase().includes(searchText) ||
        String(movement.variant || "").toLowerCase().includes(searchText) ||
        String(movement.reference || "").toLowerCase().includes(searchText) ||
        String(movement.reason || "").toLowerCase().includes(searchText) ||
        String(movement.recordedBy || "").toLowerCase().includes(searchText);

      const matchesType =
        typeFilter === "All" || category === typeFilter;

      const movementDate = getDate(movement.createdAt);

      const matchesDate =
        !dateFilter ||
        (movementDate &&
          movementDate.toLocaleDateString("en-CA") === dateFilter);

      return matchesSearch && matchesType && matchesDate;
    });
  }, [movements, search, typeFilter, dateFilter]);

  // --------------------------------------------------
  // CLEAR FILTERS
  // --------------------------------------------------

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("All");
    setDateFilter("");
  };

  const hasFilters = search || typeFilter !== "All" || dateFilter;

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#f8f7fc] px-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-purple-700" />

          <p className="text-center text-sm font-medium text-gray-500">
            Loading stock movements...
          </p>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // PAGE UI
  // --------------------------------------------------

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#f8f7fc] px-3 py-5 sm:px-5 sm:py-6 lg:px-8 lg:py-8">

      <div className="mx-auto w-full max-w-[1600px] space-y-5 sm:space-y-7">

        {/* PAGE HEADER */}

        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-extrabold tracking-tight text-[#321047] sm:text-2xl lg:text-3xl">
            Stock Movements
          </h1>

        </div>

        {/* ERROR */}

        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:p-4">
            <AlertTriangle size={19} className="mt-0.5 shrink-0" />

            <p className="min-w-0 flex-1 break-words">{error}</p>

            <button
              onClick={() => setError("")}
              className="shrink-0 rounded-lg p-1"
              aria-label="Close error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* SUMMARY CARDS */}

        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">

          <SummaryCard
            title="Total Movements"
            value={stats.total}
            description="All recorded stock activities"
            icon={<History size={21} />}
            color="purple"
          />

          <SummaryCard
            title="Stock Received"
            value={stats.purchaseReceived}
            description="Units received through purchases"
            icon={<ArrowDownCircle size={21} />}
            color="green"
          />

          <SummaryCard
            title="Stock Sold"
            value={stats.sales}
            description="Units recorded as sales"
            icon={<ShoppingCart size={21} />}
            color="blue"
          />

          <SummaryCard
            title="Stock Adjustments"
            value={stats.adjustments}
            description="Manual stock corrections"
            icon={<RefreshCw size={21} />}
            color="orange"
          />

        </div>

        {/* MOVEMENT HISTORY */}

        <div className="w-full overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">

          {/* SECTION HEADER */}

          <div className="p-4 sm:p-5 lg:p-6">

            <div className="flex flex-col gap-4">

              <div>
                <h2 className="text-base font-bold text-[#321047] sm:text-lg">
                  Inventory Movement History
                </h2>

                <p className="mt-1 text-xs text-gray-500 sm:text-sm">
                  A complete record of stock changes in your business.
                </p>
              </div>

              {/* FILTERS */}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

                {/* SEARCH */}

                <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search product or reference..."
                    className="w-full min-w-0 rounded-xl border border-purple-100 bg-gray-50 py-3 pl-10 pr-3 text-sm outline-none focus:border-purple-500 focus:bg-white focus:ring-4 focus:ring-purple-100"
                  />
                </div>

                {/* MOVEMENT TYPE */}

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-purple-100 bg-gray-50 px-3 py-3 text-sm outline-none focus:border-purple-500 focus:bg-white focus:ring-4 focus:ring-purple-100 sm:px-4"
                >
                  <option value="All">All Movement Types</option>
                  <option value="Purchase Received">Purchase Received</option>
                  <option value="Sale">Sale</option>
                  <option value="Stock In">Stock In</option>
                  <option value="Stock Out">Stock Out</option>
                </select>

                {/* DATE FILTER */}

                <div className="relative min-w-0">
                  <CalendarDays
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-purple-100 bg-gray-50 py-3 pl-10 pr-3 text-sm outline-none focus:border-purple-500 focus:bg-white focus:ring-4 focus:ring-purple-100"
                  />
                </div>

                {/* CLEAR FILTERS */}

                <button
                  type="button"
                  onClick={clearFilters}
                  disabled={!hasFilters}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-purple-100 px-4 py-3 text-sm font-semibold text-[#5b2380] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RefreshCw size={16} />
                  Clear Filters
                </button>

              </div>
            </div>
          </div>

          {/* DESKTOP AND TABLET TABLE */}

          <div className="hidden overflow-x-auto md:block">

            <table className="w-full min-w-[950px] text-left">

              <thead className="bg-[#faf8fd] text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-4 font-bold lg:px-5">Date</th>
                  <th className="px-4 py-4 font-bold lg:px-5">Product</th>
                  <th className="px-4 py-4 font-bold lg:px-5">Movement Type</th>
                  <th className="px-4 py-4 font-bold lg:px-5">Quantity</th>
                  <th className="px-4 py-4 font-bold lg:px-5">Previous Stock</th>
                  <th className="px-4 py-4 font-bold lg:px-5">New Stock</th>
                  <th className="px-4 py-4 font-bold lg:px-5">Reference</th>
                  <th className="px-4 py-4 font-bold lg:px-5">Recorded By</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">

                {filteredMovements.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-5 py-16 text-center">
                      <EmptyState />
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((movement) => (
                    <MovementTableRow
                      key={movement.id}
                      movement={movement}
                    />
                  ))
                )}

              </tbody>
            </table>
          </div>

          {/* MOBILE MOVEMENT CARDS */}

          <div className="space-y-3 p-3 md:hidden">

            {filteredMovements.length === 0 ? (
              <div className="py-10 text-center">
                <EmptyState />
              </div>
            ) : (
              filteredMovements.map((movement) => (
                <MovementMobileCard
                  key={movement.id}
                  movement={movement}
                />
              ))
            )}

          </div>

          {/* FOOTER */}

          <div className="flex flex-col gap-2 border-t border-gray-100 bg-gray-50 px-4 py-4 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:text-sm">

            <p>
              Showing{" "}
              <span className="font-bold text-gray-800">
                {filteredMovements.length}
              </span>{" "}
              of{" "}
              <span className="font-bold text-gray-800">
                {movements.length}
              </span>{" "}
              movements
            </p>

            <p className="text-xs text-gray-400">
              Movement history updates automatically
            </p>

          </div>

        </div>

      </div>
    </div>
  );
};

// --------------------------------------------------
// DESKTOP TABLE ROW
// --------------------------------------------------

const MovementTableRow = ({ movement }) => {
  const category = getMovementCategory(movement);
  const style = getMovementStyle(category);
  const MovementIcon = style.icon;

  return (
    <tr className="bg-white">

      <td className="whitespace-nowrap px-4 py-4 lg:px-5">
        <p className="text-sm font-semibold text-gray-800">
          {formatDate(movement.createdAt)}
        </p>

        <p className="mt-1 text-xs text-gray-400">
          {formatTime(movement.createdAt)}
        </p>
      </td>

      <td className="px-4 py-4 lg:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-700">
            <Package size={18} />
          </div>

          <div className="min-w-0">
            <p className="break-words font-bold text-gray-900">
              {movement.productName || "Unknown Product"}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              {movement.companyName || "—"}
            </p>

            {(movement.packSize || movement.variant) && (
              <p className="mt-1 text-xs text-gray-400">
                {movement.packSize
                  ? `${movement.packSize}${movement.packUnit || ""} each`
                  : ""}
                {movement.packSize && movement.variant ? " • " : ""}
                {movement.variant || ""}
              </p>
            )}
          </div>
        </div>
      </td>

      <td className="px-4 py-4 lg:px-5">
        <span
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-xs font-bold ${style.color}`}
        >
          <MovementIcon size={15} />
          {category}
        </span>

        {movement.reason && (
          <p className="mt-2 max-w-[190px] text-xs text-gray-400">
            {movement.reason}
          </p>
        )}
      </td>

      <td className="whitespace-nowrap px-4 py-4 lg:px-5">
        <span
          className={`text-base font-extrabold ${
            style.direction === "IN"
              ? "text-emerald-700"
              : style.direction === "OUT"
              ? "text-red-700"
              : "text-gray-800"
          }`}
        >
          {style.direction === "IN"
            ? "+"
            : style.direction === "OUT"
            ? "-"
            : ""}
          {Number(movement.quantity || 0)}
        </span>
      </td>

      <td className="px-4 py-4 text-sm font-semibold text-gray-600 lg:px-5">
        {movement.previousQuantity ?? "—"}
      </td>

      <td className="px-4 py-4 lg:px-5">
        <span className="text-sm font-extrabold text-gray-900">
          {movement.newQuantity ?? "—"}
        </span>
      </td>

      <td className="px-4 py-4 lg:px-5">
        <span className="break-words text-xs font-semibold text-gray-600">
          {movement.reference || "—"}
        </span>
      </td>

      <td className="px-4 py-4 lg:px-5">
        <p className="max-w-[160px] break-words text-sm font-medium text-gray-700">
          {movement.recordedBy || "—"}
        </p>
      </td>

    </tr>
  );
};

// --------------------------------------------------
// MOBILE MOVEMENT CARD
// --------------------------------------------------

const MovementMobileCard = ({ movement }) => {
  const category = getMovementCategory(movement);
  const style = getMovementStyle(category);
  const MovementIcon = style.icon;

  return (
    <div className="w-full min-w-0 rounded-xl border border-gray-100 bg-white p-3 sm:p-4">

      {/* PRODUCT AND MOVEMENT */}

      <div className="flex min-w-0 items-start justify-between gap-3">

        <div className="flex min-w-0 items-start gap-3">

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-700">
            <Package size={20} />
          </div>

          <div className="min-w-0">
            <p className="break-words text-sm font-bold text-gray-900">
              {movement.productName || "Unknown Product"}
            </p>

            <p className="mt-1 break-words text-xs text-gray-500">
              {movement.companyName || "—"}
            </p>

            {(movement.packSize || movement.variant) && (
              <p className="mt-1 break-words text-xs text-gray-400">
                {movement.packSize
                  ? `${movement.packSize}${movement.packUnit || ""} each`
                  : ""}
                {movement.packSize && movement.variant ? " • " : ""}
                {movement.variant || ""}
              </p>
            )}
          </div>

        </div>

        <span
          className={`shrink-0 whitespace-nowrap rounded-full px-2 py-1.5 text-[10px] font-bold ${style.color}`}
        >
          {category}
        </span>

      </div>

      {/* QUANTITY */}

      <div className="mt-4 flex items-center justify-between rounded-xl bg-gray-50 px-3 py-3">

        <div>
          <p className="text-[11px] font-medium text-gray-500">
            Quantity
          </p>

          <p
            className={`mt-1 text-xl font-extrabold ${
              style.direction === "IN"
                ? "text-emerald-700"
                : style.direction === "OUT"
                ? "text-red-700"
                : "text-gray-800"
            }`}
          >
            {style.direction === "IN"
              ? "+"
              : style.direction === "OUT"
              ? "-"
              : ""}
            {Number(movement.quantity || 0)}
          </p>
        </div>

        <MovementIcon
          size={24}
          className={
            style.direction === "IN"
              ? "text-emerald-600"
              : style.direction === "OUT"
              ? "text-red-600"
              : "text-gray-500"
          }
        />

      </div>

      {/* STOCK LEVELS */}

      <div className="mt-3 grid grid-cols-2 gap-3">

        <div className="min-w-0">
          <p className="text-[11px] text-gray-400">
            Previous Stock
          </p>

          <p className="mt-1 break-words text-sm font-bold text-gray-700">
            {movement.previousQuantity ?? "—"}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] text-gray-400">
            New Stock
          </p>

          <p className="mt-1 break-words text-sm font-bold text-gray-900">
            {movement.newQuantity ?? "—"}
          </p>
        </div>

      </div>

      {/* DETAILS */}

      <div className="mt-3 space-y-2 border-t border-gray-100 pt-3">

        <div className="flex min-w-0 justify-between gap-3 text-xs">
          <span className="shrink-0 text-gray-400">Date</span>

          <span className="text-right font-medium text-gray-700">
            {formatDate(movement.createdAt)}{" "}
            {formatTime(movement.createdAt)}
          </span>
        </div>

        <div className="flex min-w-0 justify-between gap-3 text-xs">
          <span className="shrink-0 text-gray-400">Reference</span>

          <span className="break-all text-right font-medium text-gray-700">
            {movement.reference || "—"}
          </span>
        </div>

        <div className="flex min-w-0 justify-between gap-3 text-xs">
          <span className="shrink-0 text-gray-400">Recorded By</span>

          <span className="break-all text-right font-medium text-gray-700">
            {movement.recordedBy || "—"}
          </span>
        </div>

        {movement.reason && (
          <div className="pt-1">
            <p className="text-[11px] text-gray-400">Reason</p>
            <p className="mt-1 break-words text-xs text-gray-600">
              {movement.reason}
            </p>
          </div>
        )}

      </div>

    </div>
  );
};

// --------------------------------------------------
// EMPTY STATE
// --------------------------------------------------

const EmptyState = () => (
  <>
    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-purple-300 sm:h-16 sm:w-16">
      <Package size={32} />
    </div>

    <p className="mt-4 font-bold text-gray-700">
      No stock movements found
    </p>
  </>
);

// --------------------------------------------------
// SUMMARY CARD
// --------------------------------------------------

const SummaryCard = ({
  title,
  value,
  description,
  icon,
  color,
}) => {
  const colors = {
    purple: "bg-purple-100 text-purple-700",
    green: "bg-emerald-100 text-emerald-700",
    blue: "bg-blue-100 text-blue-700",
    orange: "bg-orange-100 text-orange-700",
  };

  return (
    <div className="min-w-0 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5 lg:p-6">

      <div className="flex min-w-0 items-center justify-between gap-2 sm:gap-3">

        <div className="min-w-0">
          <p className="text-xs font-semibold text-gray-500 sm:text-sm">
            {title}
          </p>

          <h2 className="mt-2 break-words text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">
            {value}
          </h2>

          <p className="mt-2 text-[10px] leading-4 text-gray-400 sm:text-xs">
            {description}
          </p>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-12 sm:w-12 lg:h-14 lg:w-14 lg:rounded-2xl ${colors[color]}`}
        >
          {icon}
        </div>

      </div>
    </div>
  );
};

export default StockMovements;
