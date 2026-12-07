
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import { auth, db } from "../firebase";

import {
  CalendarDays,
  TrendingUp,
  Receipt,
  Banknote,
  CreditCard,
  Smartphone,
  Users,
  Package,
  Loader2,
  AlertCircle,
  RefreshCw,
  Wallet,
  Search,
} from "lucide-react";

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const getLocalDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getSaleDate = (timestamp) => {
  if (!timestamp) return null;

  const date = timestamp.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  if (Number.isNaN(date.getTime())) return null;

  return getLocalDate(date);
};

const formatDate = (timestamp) => {
  if (!timestamp) return "Date unavailable";

  const date = timestamp.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

function DailySales() {
  const managerId = auth.currentUser?.uid;

  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedDate, setSelectedDate] = useState(
    () => getLocalDate()
  );

  const [search, setSearch] = useState("");

  // Listen to all sales belonging to this manager.
  useEffect(() => {
    if (!managerId) {
      setLoading(false);
      setError("Please sign in again to view daily sales.");
      return;
    }

    const salesQuery = query(
      collection(db, "sales"),
      where("managerId", "==", managerId)
    );

    const unsubscribe = onSnapshot(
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
        setError("");
      },
      (err) => {
        console.error("Daily sales error:", err);
        setError(err.message || "Could not load sales records.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [managerId]);

  // Select sales for the chosen calendar date.
  const dailySales = useMemo(() => {
    return sales.filter(
      (sale) => getSaleDate(sale.createdAt) === selectedDate
    );
  }, [sales, selectedDate]);

  // Calculate totals for the selected date.
  const summary = useMemo(() => {
    return dailySales.reduce(
      (totals, sale) => {
        const total = Number(sale.total) || 0;
        const cost = Number(sale.totalCost) || 0;

        totals.revenue += total;
        totals.cost += cost;
        totals.profit += Number.isFinite(Number(sale.profit))
          ? Number(sale.profit)
          : total - cost;

        totals.transactions += 1;

        totals.items +=
          Number(sale.itemCount) ||
          (sale.items || []).reduce(
            (sum, item) => sum + (Number(item.quantity) || 0),
            0
          );

        if (sale.paymentMethod === "Cash") {
          totals.cash += total;
        } else if (sale.paymentMethod === "Card") {
          totals.card += total;
        } else if (sale.paymentMethod === "M-Pesa") {
          totals.mpesa += total;
        }

        return totals;
      },
      {
        revenue: 0,
        cost: 0,
        profit: 0,
        transactions: 0,
        items: 0,
        cash: 0,
        card: 0,
        mpesa: 0,
      }
    );
  }, [dailySales]);

  // Group sales by the person who recorded them.
  const staffSummary = useMemo(() => {
    const grouped = {};

    dailySales.forEach((sale) => {
      const staffName =
        sale.recordedBy ||
        (sale.recordedByRole === "manager" ? "Manager" : "Unknown");

      if (!grouped[staffName]) {
        grouped[staffName] = {
          name: staffName,
          role: sale.recordedByRole || "Unknown",
          transactions: 0,
          revenue: 0,
          profit: 0,
        };
      }

      grouped[staffName].transactions += 1;
      grouped[staffName].revenue += Number(sale.total) || 0;
      grouped[staffName].profit += Number(sale.profit) || 0;
    });

    return Object.values(grouped).sort(
      (a, b) => b.revenue - a.revenue
    );
  }, [dailySales]);

  const filteredSales = dailySales.filter((sale) => {
    const searchText = search.toLowerCase();

    return (
      (sale.receiptNumber || "").toLowerCase().includes(searchText) ||
      (sale.customerName || "").toLowerCase().includes(searchText) ||
      (sale.recordedBy || "").toLowerCase().includes(searchText) ||
      (sale.paymentReference || "").toLowerCase().includes(searchText)
    );
  });

  const selectedDateLabel = selectedDate
    ? new Date(`${selectedDate}T12:00:00`).toLocaleDateString(
        "en-KE",
        {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }
      )
    : "";

  const changeDate = (days) => {
    const date = new Date(`${selectedDate}T12:00:00`);
    date.setDate(date.getDate() + days);
    setSelectedDate(getLocalDate(date));
  };

  return (
    <div className="min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-5">

      {/* Page heading */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>

          <h1 className="text-2xl font-bold text-[#321047] sm:text-3xl">
            Daily Sales Report
          </h1>

        </div>

        <button
          onClick={() => {
            setSelectedDate(getLocalDate());
            setSearch("");
          }}
          className="flex items-center justify-center gap-2 rounded-xl border border-purple-200 bg-white px-4 py-3 text-sm font-semibold text-[#7135A0] hover:bg-purple-50"
        >
          <RefreshCw size={17} />
          View Today
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Date selector */}
      <div className="mb-6 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-purple-50 p-3 text-[#7135A0]">
              <CalendarDays size={23} />
            </div>

            <div>
              <h2 className="font-bold text-[#321047]">
                Selected Sales Date
              </h2>

              <p className="text-sm text-gray-500">
                {selectedDateLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => changeDate(-1)}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
            >
              Previous Day
            </button>

            <input
              type="date"
              value={selectedDate}
              max={getLocalDate()}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-w-0 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#7135A0]"
            />

            <button
              type="button"
              onClick={() => changeDate(1)}
              disabled={selectedDate >= getLocalDate()}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next Day
            </button>
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-purple-100 bg-white p-12 text-sm text-gray-500">
          <Loader2 size={20} className="animate-spin" />
          Loading daily sales...
        </div>
      ) : (
        <>
          {/* Main summary cards */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  Total Sales
                </span>
                <TrendingUp size={21} className="text-[#7135A0]" />
              </div>

              <h2 className="text-xl font-bold text-[#321047]">
                {money(summary.revenue)}
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                Revenue for selected date
              </p>
            </div>

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  Estimated Profit
                </span>
                <Wallet size={21} className="text-green-600" />
              </div>

              <h2 className="text-xl font-bold text-green-700">
                {money(summary.profit)}
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                Revenue less product cost
              </p>
            </div>

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  Transactions
                </span>
                <Receipt size={21} className="text-[#7135A0]" />
              </div>

              <h2 className="text-xl font-bold text-[#321047]">
                {summary.transactions}
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                Completed sales
              </p>
            </div>

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  Pieces Sold
                </span>
                <Package size={21} className="text-[#7135A0]" />
              </div>

              <h2 className="text-xl font-bold text-[#321047]">
                {summary.items}
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                Individual product pieces
              </p>
            </div>
          </div>

          {/* Payment breakdown */}
          <div className="mb-6 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
            <div className="mb-4">
              <h2 className="font-bold text-[#321047]">
                Daily Payment Breakdown
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Amount collected through each payment method.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

              <div className="flex items-center gap-3 rounded-xl bg-green-50 p-4">
                <div className="rounded-xl bg-white p-3 text-green-700">
                  <Banknote size={22} />
                </div>

                <div>
                  <p className="text-sm text-gray-500">Cash</p>
                  <p className="font-bold text-[#321047]">
                    {money(summary.cash)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-blue-50 p-4">
                <div className="rounded-xl bg-white p-3 text-blue-700">
                  <CreditCard size={22} />
                </div>

                <div>
                  <p className="text-sm text-gray-500">Card</p>
                  <p className="font-bold text-[#321047]">
                    {money(summary.card)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-orange-50 p-4">
                <div className="rounded-xl bg-white p-3 text-orange-600">
                  <Smartphone size={22} />
                </div>

                <div>
                  <p className="text-sm text-gray-500">M-Pesa</p>
                  <p className="font-bold text-[#321047]">
                    {money(summary.mpesa)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col justify-between gap-2 border-t border-gray-100 pt-4 sm:flex-row">
              <span className="text-sm text-gray-500">
                Total recorded product cost
              </span>

              <span className="font-semibold text-[#321047]">
                {money(summary.cost)}
              </span>
            </div>
          </div>

          {/* Staff performance */}
          <div className="mb-6 overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-4">
              <div className="flex items-center gap-2">
                <Users size={20} className="text-[#7135A0]" />
                <h2 className="font-bold text-[#321047]">
                  Sales by Staff
                </h2>
              </div>

              <p className="mt-1 text-xs text-gray-500">
                Sales grouped by the account that recorded each transaction.
              </p>
            </div>

            {staffSummary.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-400">
                No staff sales recorded for this date.
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-3">Staff / User</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Transactions</th>
                      <th className="px-4 py-3">Sales Total</th>
                      <th className="px-4 py-3">Profit</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {staffSummary.map((person) => (
                      <tr key={person.name}>
                        <td className="px-4 py-4 font-medium text-[#321047]">
                          {person.name}
                        </td>

                        <td className="px-4 py-4 capitalize text-gray-500">
                          {person.role}
                        </td>

                        <td className="px-4 py-4 text-gray-600">
                          {person.transactions}
                        </td>

                        <td className="px-4 py-4 font-semibold text-[#321047]">
                          {money(person.revenue)}
                        </td>

                        <td className="px-4 py-4 font-medium text-green-700">
                          {money(person.profit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Daily transaction history */}
          <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-bold text-[#321047]">
                  Daily Transactions
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  All sales recorded on {selectedDateLabel}.
                </p>
              </div>

              <div className="relative w-full sm:max-w-xs">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search receipt, customer or staff..."
                  className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#7135A0]"
                />
              </div>
            </div>

            {filteredSales.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                <div className="mb-3 rounded-full bg-purple-50 p-4 text-[#7135A0]">
                  <Receipt size={28} />
                </div>

                <h3 className="font-semibold text-[#321047]">
                  No transactions for this date
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  Sales recorded on the selected date will appear here.
                </p>
              </div>
            ) : (
              <div className="w-full max-w-full overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-3">Receipt</th>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3">Items</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Recorded By</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {filteredSales.map((sale) => (
                      <tr
                        key={sale.id}
                        className="hover:bg-purple-50/40"
                      >
                        <td className="px-4 py-4 font-semibold text-[#7135A0]">
                          {sale.receiptNumber || "—"}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap text-gray-600">
                          {formatDate(sale.createdAt)}
                        </td>

                        <td className="px-4 py-4 text-gray-700">
                          {sale.customerName || "Walk-in customer"}
                        </td>

                        <td className="px-4 py-4">
                          <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-[#7135A0]">
                            {sale.paymentMethod || "—"}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-gray-600">
                          {sale.itemCount ||
                            (sale.items || []).reduce(
                              (sum, item) =>
                                sum + (Number(item.quantity) || 0),
                              0
                            )}
                        </td>

                        <td className="px-4 py-4 font-semibold text-[#321047]">
                          {money(sale.total)}
                        </td>

                        <td className="px-4 py-4 text-gray-600">
                          <p>{sale.recordedBy || "Unknown"}</p>
                          <p className="text-xs text-gray-400">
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
              Showing {filteredSales.length} of {dailySales.length} transactions for this date.
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default DailySales;
