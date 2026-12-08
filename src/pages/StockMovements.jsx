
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
      return <ShoppingBag size={16} />;

    case "Sale":
      return <ArrowUpFromLine size={16} />;

    case "Stock In":
      return <ArrowDownToLine size={16} />;

    case "Stock Out":
      return <ArrowUpFromLine size={16} />;

    default:
      return <Package size={16} />;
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
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500 font-medium">
            {title}
          </p>

          <h3 className="text-2xl font-bold text-gray-900 mt-2">
            {value}
          </h3>

          <p className="text-xs text-gray-400 mt-1">
            {description}
          </p>
        </div>

        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

// ======================================================
// EMPTY STATE
// ======================================================

function EmptyState({ searchActive }) {
  return (
    <div className="py-16 text-center">
      <div className="w-16 h-16 rounded-full bg-purple-50 flex items-center justify-center mx-auto mb-4">
        <Package className="text-purple-500" size={28} />
      </div>

      <h3 className="text-lg font-semibold text-gray-800">
        No stock movements found
      </h3>

      <p className="text-sm text-gray-500 mt-2">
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
      <div className="font-semibold text-gray-800">
        {movement.productName || "Unnamed Product"}
      </div>

      <div className="text-xs text-gray-500 mt-1">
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

      <div className="text-xs text-gray-400 mt-1">
        Product ID: {movement.productId || "N/A"}
      </div>

      <div className="text-xs text-gray-500 mt-2">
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

    const unsubscribeAuth = onAuthStateChanged(
      auth,
      (user) => {
        // Clean up any previous listener.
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

        // Query by businessId to match Firestore rules.
        const movementsQuery = query(
          collection(db, "stockMovements"),
          where("businessId", "==", BUSINESS_ID)
        );

        unsubscribeMovements = onSnapshot(
          movementsQuery,
          (snapshot) => {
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
      }
    );

    return () => {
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
      <div className="min-h-[400px] flex flex-col items-center justify-center">
        <Loader2
          className="animate-spin text-purple-600 mb-3"
          size={36}
        />

        <p className="text-sm text-gray-500">
          Loading stock movements...
        </p>
      </div>
    );
  }

  // ====================================================
  // PAGE
  // ====================================================

  return (
    <div className="space-y-6 pb-10 w-full min-w-0">

      {/* PAGE HEADER */}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-11 h-11 bg-purple-100 rounded-xl flex items-center justify-center shrink-0">
              <RefreshCw
                className="text-purple-700"
                size={22}
              />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Stock Movements
              </h1>

              <p className="text-sm text-gray-500">
                Track stock received, sold and adjusted.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-gray-500 bg-purple-50 px-4 py-2 rounded-xl w-fit">
          <Clock size={15} className="text-purple-600" />
          Live stock movement records
        </div>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
          <AlertTriangle
            size={20}
            className="shrink-0 mt-0.5"
          />

          <div>
            <p className="font-semibold text-sm">
              Unable to load stock movements
            </p>

            <p className="text-sm mt-1">
              {error}
            </p>
          </div>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

        <SummaryCard
          title="Total Movements"
          value={summary.total.toLocaleString()}
          description="All recorded transactions"
          icon={
            <Package
              className="text-purple-700"
              size={23}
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
              size={23}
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
              size={23}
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
              size={23}
            />
          }
          color="bg-orange-100"
        />

      </div>

      {/* FILTER SECTION */}

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">

        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Filter
              size={18}
              className="text-purple-600"
            />

            <h2 className="font-semibold text-gray-800">
              Filter Movements
            </h2>
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-sm text-purple-600 hover:text-purple-800 font-medium flex items-center gap-1"
            >
              <X size={15} />
              Clear filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">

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
              className="w-full min-w-0 pl-10 pr-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {/* TYPE */}

          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value)
            }
            className="w-full min-w-0 px-4 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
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
              className="w-full min-w-0 pl-10 pr-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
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
              className="w-full min-w-0 pl-10 pr-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
              title="End date"
            />
          </div>

        </div>

        <p className="text-xs text-gray-400 mt-3">
          Showing {filteredMovements.length} of{" "}
          {movements.length} movements
        </p>
      </div>

      {/* MOVEMENT HISTORY */}

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden min-w-0">

        <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-bold text-gray-900">
              Movement History
            </h2>

            <p className="text-xs text-gray-500 mt-1">
              A record of stock activity in your business.
            </p>
          </div>

          <div className="text-xs text-purple-700 bg-purple-50 px-3 py-2 rounded-lg font-medium w-fit">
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
              <table className="w-full min-w-[1050px] text-left">

                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">
                      Product
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Movement Type
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Quantity
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Previous Stock
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      New Stock
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Reference
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Recorded By
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Date
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">

                  {filteredMovements.map((movement) => (
                    <tr
                      key={movement.id}
                      className="hover:bg-purple-50/40 transition"
                    >
                      <td className="px-5 py-4">
                        <MovementDetails
                          movement={movement}
                        />
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${getMovementColor(
                            movement.type
                          )}`}
                        >
                          {getMovementIcon(movement.type)}
                          {movement.type || "Unknown"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className="font-bold text-gray-800">
                          {Math.abs(
                            Number(movement.quantity) || 0
                          ).toLocaleString()}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {movement.previousQuantity ?? "—"}
                      </td>

                      <td className="px-5 py-4 text-sm font-semibold text-gray-800">
                        {movement.newQuantity ?? "—"}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {movement.reference || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {getRecordedBy(movement.recordedBy)}
                      </td>

                      <td className="px-5 py-4 text-xs text-gray-500 whitespace-nowrap">
                        {formatDate(movement.createdAt)}
                      </td>
                    </tr>
                  ))}

                </tbody>
              </table>
            </div>

            {/* MOBILE AND TABLET CARDS */}

            <div className="lg:hidden divide-y divide-gray-100">

              {filteredMovements.map((movement) => (
                <div
                  key={movement.id}
                  className="p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">

                    <div className="min-w-0">
                      <MovementDetails
                        movement={movement}
                      />
                    </div>

                    <span
                      className={`self-start shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${getMovementColor(
                        movement.type
                      )}`}
                    >
                      {getMovementIcon(movement.type)}
                      {movement.type || "Unknown"}
                    </span>

                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-gray-50 rounded-xl p-4">

                    <div>
                      <p className="text-xs text-gray-400">
                        Quantity
                      </p>

                      <p className="font-bold text-gray-800 mt-1">
                        {Math.abs(
                          Number(movement.quantity) || 0
                        ).toLocaleString()}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        Previous Stock
                      </p>

                      <p className="font-semibold text-gray-700 mt-1">
                        {movement.previousQuantity ?? "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        New Stock
                      </p>

                      <p className="font-semibold text-gray-700 mt-1">
                        {movement.newQuantity ?? "—"}
                      </p>
                    </div>

                  </div>

                  <div className="flex flex-col gap-2 text-xs text-gray-500">

                    <div className="flex items-center gap-2">
                      <FileText size={14} />
                      <span>
                        Reference: {movement.reference || "N/A"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Clock size={14} />
                      <span>
                        {formatDate(movement.createdAt)}
                      </span>
                    </div>

                    <div>
                      Recorded by:{" "}
                      {getRecordedBy(movement.recordedBy)}
                    </div>

                  </div>
                </div>
              ))}

            </div>
          </>
        )}

      </div>

    </div>
  );
}

export default StockMovements;
