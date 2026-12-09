
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import { onAuthStateChanged } from "firebase/auth";

import { auth, db } from "../firebase";

import {
  Package,
  Search,
  TrendingUp,
  ShoppingBag,
  RefreshCw,
  Calendar,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertTriangle,
  Clock,
  X,
  Loader2,
  FileText,
  Filter,
  ArrowRight,
} from "lucide-react";

// ======================================================
// CONFIGURATION
// ======================================================

const BUSINESS_ID = "havens-beauty-hub";

const MOVEMENT_TYPES = [
  "Purchase Received",
  "Sale",
  "Stock In",
  "Stock Out",
];

// ======================================================
// HELPERS
// ======================================================

const formatDate = (value) => {
  if (!value) return "N/A";

  const date = value?.toDate
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getDateValue = (value) => {
  if (!value) return null;

  const date = value?.toDate
    ? value.toDate()
    : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const getMovementColor = (type) => {
  switch (type) {
    case "Purchase Received":
    case "Stock In":
      return "bg-green-100 text-green-700";

    case "Sale":
    case "Stock Out":
      return "bg-red-100 text-red-700";

    default:
      return "bg-gray-100 text-gray-700";
  }
};

const getMovementIcon = (type) => {
  switch (type) {
    case "Purchase Received":
      return <ShoppingBag size={15} />;

    case "Sale":
      return <ArrowUpFromLine size={15} />;

    case "Stock In":
      return <ArrowDownToLine size={15} />;

    case "Stock Out":
      return <ArrowUpFromLine size={15} />;

    default:
      return <Package size={15} />;
  }
};

const getRecordedBy = (recordedBy) => {
  if (!recordedBy) return "N/A";

  if (typeof recordedBy === "object") {
    return recordedBy.name || recordedBy.email || "N/A";
  }

  return String(recordedBy);
};

// ======================================================
// SUMMARY CARD
// ======================================================

function SummaryCard({
  title,
  value,
  description,
  icon,
  color,
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-gray-500 sm:text-sm">
          {title}
        </span>

        <div className={`shrink-0 rounded-lg p-2 ${color}`}>
          {icon}
        </div>
      </div>

      <h3 className="break-words text-xl font-bold text-[#32104F] sm:text-2xl">
        {value}
      </h3>

      <p className="mt-2 text-[11px] text-gray-400 sm:text-xs">
        {description}
      </p>
    </div>
  );
}

// ======================================================
// EMPTY STATE
// ======================================================

function EmptyState({ searchActive }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
      <div className="mb-4 rounded-full bg-purple-50 p-4">
        <Package className="text-[#8B5BAA]" size={30} />
      </div>

      <h3 className="text-base font-bold text-[#32104F]">
        No stock movements found
      </h3>

      <p className="mt-2 max-w-sm text-sm text-gray-400">
        {searchActive
          ? "Try changing your search or filters."
          : "Stock movements will appear here when stock transactions are recorded."}
      </p>
    </div>
  );
}

// ======================================================
// MOVEMENT DETAILS
// ======================================================

function MovementDetails({ movement }) {
  return (
    <>
      <div className="break-words font-semibold text-[#32104F]">
        {movement.productName || "Unnamed Product"}
      </div>

      <div className="mt-1 text-xs text-gray-500">
        {[
          movement.companyName,
          movement.variant,
          movement.packSize
            ? `${movement.packSize} ${movement.packUnit || ""}`
            : "",
        ]
          .filter(Boolean)
          .join(" • ") || "No additional details"}
      </div>

      <div className="mt-1 break-all text-xs text-gray-400">
        Product ID: {movement.productId || "N/A"}
      </div>

      <div className="mt-2 text-xs text-gray-500">
        {movement.reason ||
          movement.notes ||
          "No reason provided"}
      </div>
    </>
  );
}

// ======================================================
// MAIN COMPONENT
// ======================================================

function StockMovements() {
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // ====================================================
  // FIREBASE AUTHENTICATION AND FIRESTORE LISTENER
  // ====================================================

  useEffect(() => {
    let unsubscribeMovements = null;
    let isMounted = true;

    const unsubscribeAuth = onAuthStateChanged(
      auth,
      (user) => {
        if (!isMounted) return;

        if (unsubscribeMovements) {
          unsubscribeMovements();
          unsubscribeMovements = null;
        }

        setMovements([]);
        setError("");

        if (!user) {
          setError("Please log in to view stock movements.");
          setLoading(false);
          return;
        }

        setLoading(true);

        const movementsQuery = query(
          collection(db, "stockMovements"),
          where("businessId", "==", BUSINESS_ID)
        );

        const unsubscribe = onSnapshot(
          movementsQuery,
          (snapshot) => {
            if (!isMounted) return;

            const movementData = snapshot.docs.map(
              (document) => ({
                id: document.id,
                ...document.data(),
              })
            );

            movementData.sort((a, b) => {
              const dateA =
                getDateValue(a.createdAt)?.getTime() || 0;

              const dateB =
                getDateValue(b.createdAt)?.getTime() || 0;

              return dateB - dateA;
            });

            setMovements(movementData);
            setLoading(false);
            setError("");
          },
          (firebaseError) => {
            if (!isMounted) return;

            console.error(
              "Stock movements listener error:",
              firebaseError
            );

            if (
              firebaseError.code === "permission-denied"
            ) {
              setError(
                "You do not have permission to view stock movements. This page is available to Admin and Manager accounts."
              );
            } else {
              setError(
                firebaseError.message ||
                  "Unable to load stock movements."
              );
            }

            setLoading(false);
          }
        );

        unsubscribeMovements = unsubscribe;
      }
    );

    return () => {
      isMounted = false;

      unsubscribeAuth();

      if (unsubscribeMovements) {
        unsubscribeMovements();
      }
    };
  }, []);

  // ====================================================
  // SUMMARY CALCULATIONS
  // ====================================================

  const summary = useMemo(() => {
    const total = movements.length;

    const purchaseReceived = movements
      .filter(
        (movement) =>
          movement.type === "Purchase Received"
      )
      .reduce(
        (sum, movement) =>
          sum + Math.abs(Number(movement.quantity) || 0),
        0
      );

    const sales = movements
      .filter(
        (movement) => movement.type === "Sale"
      )
      .reduce(
        (sum, movement) =>
          sum + Math.abs(Number(movement.quantity) || 0),
        0
      );

    const adjustments = movements.filter(
      (movement) =>
        ["Stock In", "Stock Out"].includes(movement.type)
    ).length;

    return {
      total,
      purchaseReceived,
      sales,
      adjustments,
    };
  }, [movements]);

  // ====================================================
  // FILTER MOVEMENTS
  // ====================================================

  const filteredMovements = useMemo(() => {
    return movements.filter((movement) => {
      const search = searchTerm.toLowerCase().trim();

      const searchableText = [
        movement.productName,
        movement.companyName,
        movement.productId,
        movement.type,
        movement.reason,
        movement.notes,
        movement.reference,
        getRecordedBy(movement.recordedBy),
        movement.variant,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !search || searchableText.includes(search);

      const matchesType =
        typeFilter === "All" ||
        movement.type === typeFilter;

      const movementDate = getDateValue(
        movement.createdAt
      );

      let matchesStartDate = true;
      let matchesEndDate = true;

      if (startDate) {
        const start = new Date(
          `${startDate}T00:00:00`
        );

        matchesStartDate =
          movementDate && movementDate >= start;
      }

      if (endDate) {
        const end = new Date(
          `${endDate}T23:59:59.999`
        );

        matchesEndDate =
          movementDate && movementDate <= end;
      }

      return (
        matchesSearch &&
        matchesType &&
        matchesStartDate &&
        matchesEndDate
      );
    });
  }, [
    movements,
    searchTerm,
    typeFilter,
    startDate,
    endDate,
  ]);

  // ====================================================
  // RESET FILTERS
  // ====================================================

  const clearFilters = () => {
    setSearchTerm("");
    setTypeFilter("All");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters =
    searchTerm ||
    typeFilter !== "All" ||
    startDate ||
    endDate;

  // ====================================================
  // LOADING STATE
  // ====================================================

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#F5F3FC] px-4">
        <div className="text-center">
          <Loader2
            size={38}
            className="mx-auto animate-spin text-[#6D28A8]"
          />

          <p className="mt-3 text-sm text-gray-500">
            Loading stock movements...
          </p>
        </div>
      </div>
    );
  }

  // ====================================================
  // PAGE
  // ====================================================

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[#F5F3FC] p-4 md:p-6 lg:p-8">

      {/* PAGE HEADER */}

      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[#32104F] md:text-3xl">
            Stock Movements
          </h1>

          <p className="mt-1 text-xs text-gray-400 sm:text-sm">
            Monitor stock received, sold and adjusted across your business.
          </p>
        </div>

        <div className="flex w-full items-center gap-2 rounded-xl border border-purple-100 bg-white px-4 py-3 text-xs font-semibold text-[#32104F] shadow-sm sm:w-auto sm:text-sm">
          <RefreshCw size={17} className="text-[#7029A8]" />
          Live Stock Activity
        </div>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle
            size={20}
            className="mt-0.5 shrink-0"
          />

          <div className="min-w-0">
            <p className="font-semibold">
              Unable to load stock movements
            </p>

            <p className="mt-1 break-words">
              {error}
            </p>
          </div>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <section className="mb-7">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#32104F]">
            Movement Overview
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Summary of recorded stock transactions.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4">

          <SummaryCard
            title="Total Movements"
            value={summary.total.toLocaleString()}
            description="All recorded transactions"
            icon={
              <Package
                className="text-purple-700"
                size={21}
              />
            }
            color="bg-purple-100"
          />

          <SummaryCard
            title="Stock Received"
            value={summary.purchaseReceived.toLocaleString()}
            description="Units received from purchases"
            icon={
              <TrendingUp
                className="text-green-700"
                size={21}
              />
            }
            color="bg-green-100"
          />

          <SummaryCard
            title="Units Sold"
            value={summary.sales.toLocaleString()}
            description="Units recorded in sales"
            icon={
              <ShoppingBag
                className="text-blue-700"
                size={21}
              />
            }
            color="bg-blue-100"
          />

          <SummaryCard
            title="Adjustments"
            value={summary.adjustments.toLocaleString()}
            description="Stock in and stock out records"
            icon={
              <RefreshCw
                className="text-orange-700"
                size={21}
              />
            }
            color="bg-orange-100"
          />

        </div>
      </section>

      {/* FILTER SECTION */}

      <section className="mb-7 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm sm:p-5">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-purple-100 p-2 text-[#7029A8]">
              <Filter size={18} />
            </div>

            <div>
              <h2 className="text-base font-bold text-[#32104F]">
                Filter Movements
              </h2>

              <p className="mt-0.5 text-xs text-gray-400">
                Search and narrow down stock records.
              </p>
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex items-center gap-1 rounded-lg bg-[#F0EAF8] px-3 py-2 text-xs font-semibold text-[#6D28A8] hover:bg-[#E4D6F2]"
            >
              <X size={15} />
              Clear filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

          {/* SEARCH */}

          <div className="relative min-w-0">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={searchTerm}
              onChange={(e) =>
                setSearchTerm(e.target.value)
              }
              placeholder="Search product or reference..."
              className="w-full min-w-0 rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-4 text-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
          </div>

          {/* TYPE */}

          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value)
            }
            className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          >
            <option value="All">
              All Movement Types
            </option>

            {MOVEMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          {/* START DATE */}

          <div className="relative min-w-0">
            <Calendar
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="date"
              value={startDate}
              onChange={(e) =>
                setStartDate(e.target.value)
              }
              className="w-full min-w-0 rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-3 text-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              title="Start date"
            />
          </div>

          {/* END DATE */}

          <div className="relative min-w-0">
            <Calendar
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="date"
              value={endDate}
              onChange={(e) =>
                setEndDate(e.target.value)
              }
              min={startDate || undefined}
              className="w-full min-w-0 rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-3 text-sm focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              title="End date"
            />
          </div>

        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-4">
          <p className="text-xs text-gray-400">
            Showing{" "}
            <span className="font-bold text-[#32104F]">
              {filteredMovements.length}
            </span>{" "}
            of{" "}
            <span className="font-bold text-[#32104F]">
              {movements.length}
            </span>{" "}
            movements
          </p>

          {hasActiveFilters && (
            <span className="rounded-lg bg-purple-50 px-3 py-1.5 text-xs font-semibold text-[#7029A8]">
              Filters applied
            </span>
          )}
        </div>
      </section>

      {/* MOVEMENT HISTORY */}

      <section className="mb-7 min-w-0 overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-bold text-[#32104F]">
              Movement History
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              A record of stock activity in your business.
            </p>
          </div>

          <div className="w-fit rounded-lg bg-purple-50 px-3 py-2 text-xs font-semibold text-[#7029A8]">
            {filteredMovements.length} Records
          </div>
        </div>

        {/* EMPTY STATE */}

        {filteredMovements.length === 0 ? (
          <EmptyState
            searchActive={Boolean(hasActiveFilters)}
          />
        ) : (
          <>
            {/* DESKTOP TABLE */}

            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">

                <thead className="bg-[#FAF7FC] text-xs text-gray-500">
                  <tr>
                    <th className="whitespace-nowrap px-5 py-4 font-semibold">
                      Product
                    </th>

                    <th className="whitespace-nowrap px-5 py-4 font-semibold">
                      Movement Type
                    </th>

                    <th className="whitespace-nowrap px-5 py-4 font-semibold">
                      Quantity
                    </th>

                    <th className="whitespace-nowrap px-5 py-4 font-semibold">
                      Previous Stock
                    </th>

                    <th className="whitespace-nowrap px-5 py-4 font-semibold">
                      New Stock
                    </th>

                    <th className="whitespace-nowrap px-5 py-4 font-semibold">
                      Reference
                    </th>

                    <th className="whitespace-nowrap px-5 py-4 font-semibold">
                      Recorded By
                    </th>

                    <th className="whitespace-nowrap px-5 py-4 font-semibold">
                      Date
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">

                  {filteredMovements.map((movement) => (
                    <tr
                      key={movement.id}
                      className="hover:bg-purple-50/50"
                    >
                      <td className="max-w-[260px] px-5 py-4">
                        <MovementDetails
                          movement={movement}
                        />
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${getMovementColor(
                            movement.type
                          )}`}
                        >
                          {getMovementIcon(movement.type)}
                          {movement.type || "Unknown"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <span className="font-bold text-[#32104F]">
                          {Math.abs(
                            Number(movement.quantity) || 0
                          ).toLocaleString()}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-sm text-gray-600">
                        {movement.previousQuantity ?? "—"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-sm font-semibold text-[#32104F]">
                        {movement.newQuantity ?? "—"}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {movement.reference || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {getRecordedBy(movement.recordedBy)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
                        {formatDate(movement.createdAt)}
                      </td>
                    </tr>
                  ))}

                </tbody>
              </table>
            </div>

            {/* MOBILE AND TABLET CARDS */}

            <div className="divide-y divide-gray-100 lg:hidden">

              {filteredMovements.map((movement) => (
                <div
                  key={movement.id}
                  className="space-y-4 p-4 sm:p-5"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">

                    <div className="min-w-0 flex-1">
                      <MovementDetails
                        movement={movement}
                      />
                    </div>

                    <span
                      className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${getMovementColor(
                        movement.type
                      )}`}
                    >
                      {getMovementIcon(movement.type)}
                      {movement.type || "Unknown"}
                    </span>

                  </div>

                  {/* STOCK QUANTITIES */}

                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#FAF7FC] p-4 sm:grid-cols-3">

                    <div>
                      <p className="text-xs text-gray-400">
                        Quantity
                      </p>

                      <p className="mt-1 font-bold text-[#32104F]">
                        {Math.abs(
                          Number(movement.quantity) || 0
                        ).toLocaleString()}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        Previous Stock
                      </p>

                      <p className="mt-1 font-semibold text-gray-700">
                        {movement.previousQuantity ?? "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        New Stock
                      </p>

                      <p className="mt-1 font-semibold text-[#32104F]">
                        {movement.newQuantity ?? "—"}
                      </p>
                    </div>

                  </div>

                  {/* ADDITIONAL DETAILS */}

                  <div className="space-y-2 text-xs text-gray-500">

                    <div className="flex items-start gap-2">
                      <FileText
                        size={15}
                        className="mt-0.5 shrink-0 text-[#8B5BAA]"
                      />

                      <span className="break-all">
                        Reference: {movement.reference || "N/A"}
                      </span>
                    </div>

                    <div className="flex items-start gap-2">
                      <Clock
                        size={15}
                        className="mt-0.5 shrink-0 text-[#8B5BAA]"
                      />

                      <span>
                        {formatDate(movement.createdAt)}
                      </span>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="font-semibold text-gray-600">
                        Recorded by:
                      </span>

                      <span className="break-all">
                        {getRecordedBy(movement.recordedBy)}
                      </span>
                    </div>

                  </div>
                </div>
              ))}

            </div>
          </>
        )}

        {/* FOOTER */}

        {filteredMovements.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 bg-[#FAF7FC] px-4 py-3 sm:px-5">
            <p className="text-xs text-gray-400">
              Showing {filteredMovements.length} stock records
            </p>

            <div className="flex items-center gap-1 text-xs font-semibold text-[#7029A8]">
              <span>Live records</span>
              <ArrowRight size={14} />
            </div>
          </div>
        )}

      </section>

    </div>
  );
}

export default StockMovements;
