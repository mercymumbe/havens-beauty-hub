
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import { auth, db } from "../firebase";

import {
  TrendingUp,
  TrendingDown,
  Wallet,
  ShoppingBag,
  CalendarDays,
  Loader2,
  AlertCircle,
  BarChart3,
  Package,
} from "lucide-react";

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const percentage = (value) =>
  `${(Number(value) || 0).toFixed(1)}%`;

const getMonthValue = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const getSaleDate = (timestamp) => {
  if (!timestamp) return null;

  const date = timestamp.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  if (Number.isNaN(date.getTime())) return null;

  return date;
};

const getSaleMonth = (timestamp) => {
  const date = getSaleDate(timestamp);
  if (!date) return null;

  return getMonthValue(date);
};

const getMonthLabel = (monthValue) => {
  if (!monthValue) return "";

  const [year, month] = monthValue.split("-").map(Number);

  return new Date(year, month - 1, 1).toLocaleDateString(
    "en-KE",
    {
      month: "long",
      year: "numeric",
    }
  );
};

const getPreviousMonth = (monthValue) => {
  const [year, month] = monthValue.split("-").map(Number);
  return getMonthValue(new Date(year, month - 2, 1));
};

const getPercentageChange = (current, previous) => {
  if (!previous) {
    return current > 0 ? 100 : 0;
  }

  return ((current - previous) / Math.abs(previous)) * 100;
};

function ProfitAnalysis() {
  const managerId = auth.currentUser?.uid;

  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedMonth, setSelectedMonth] = useState(
    () => getMonthValue()
  );

  // Listen to the manager's sales and products.
  useEffect(() => {
    if (!managerId) {
      setLoading(false);
      setError("Please sign in again to view profit analysis.");
      return;
    }

    const salesQuery = query(
      collection(db, "sales"),
      where("managerId", "==", managerId)
    );

    const productsQuery = query(
      collection(db, "products"),
      where("managerId", "==", managerId)
    );

    let salesLoaded = false;
    let productsLoaded = false;

    const updateLoading = () => {
      if (salesLoaded && productsLoaded) {
        setLoading(false);
      }
    };

    const unsubscribeSales = onSnapshot(
      salesQuery,
      (snapshot) => {
        setSales(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }))
        );

        salesLoaded = true;
        updateLoading();
      },
      (err) => {
        console.error("Profit analysis sales error:", err);
        setError(err.message || "Could not load sales.");
        setLoading(false);
      }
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

        productsLoaded = true;
        updateLoading();
      },
      (err) => {
        console.error("Profit analysis products error:", err);
        setError(err.message || "Could not load products.");
        setLoading(false);
      }
    );

    return () => {
      unsubscribeSales();
      unsubscribeProducts();
    };
  }, [managerId]);

  // Build a lookup of current products.
  const productLookup = useMemo(() => {
    return Object.fromEntries(
      products.map((product) => [product.id, product])
    );
  }, [products]);

  // Prepare the sales records for the selected month.
  const monthlySales = useMemo(() => {
    return sales.filter(
      (sale) => getSaleMonth(sale.createdAt) === selectedMonth
    );
  }, [sales, selectedMonth]);

  const previousMonth = getPreviousMonth(selectedMonth);

  const previousMonthSales = useMemo(() => {
    return sales.filter(
      (sale) => getSaleMonth(sale.createdAt) === previousMonth
    );
  }, [sales, previousMonth]);

  // Calculate totals using the saved sale item prices and costs.
  const calculateTotals = (records) => {
    return records.reduce(
      (totals, sale) => {
        const items = Array.isArray(sale.items) ? sale.items : [];

        const itemRevenue = items.reduce(
          (sum, item) =>
            sum +
            (Number(item.lineTotal) ||
              Number(item.sellingPrice || 0) *
                Number(item.quantity || 0)),
          0
        );

        const itemCost = items.reduce(
          (sum, item) =>
            sum +
            (Number(item.lineCost) ||
              Number(item.buyingPrice || 0) *
                Number(item.quantity || 0)),
          0
        );

        const revenue =
          Number(sale.total ?? sale.subtotal) || itemRevenue;

        const cost =
          Number.isFinite(Number(sale.totalCost))
            ? Number(sale.totalCost)
            : itemCost;

        const profit =
          Number.isFinite(Number(sale.profit))
            ? Number(sale.profit)
            : revenue - cost;

        totals.revenue += revenue;
        totals.cost += cost;
        totals.profit += profit;
        totals.transactions += 1;

        return totals;
      },
      {
        revenue: 0,
        cost: 0,
        profit: 0,
        transactions: 0,
      }
    );
  };

  const currentTotals = useMemo(
    () => calculateTotals(monthlySales),
    [monthlySales]
  );

  const previousTotals = useMemo(
    () => calculateTotals(previousMonthSales),
    [previousMonthSales]
  );

  const grossMargin = currentTotals.revenue > 0
    ? (currentTotals.profit / currentTotals.revenue) * 100
    : 0;

  const costPercentage = currentTotals.revenue > 0
    ? (currentTotals.cost / currentTotals.revenue) * 100
    : 0;

  const revenueChange = getPercentageChange(
    currentTotals.revenue,
    previousTotals.revenue
  );

  const profitChange = getPercentageChange(
    currentTotals.profit,
    previousTotals.profit
  );

  // Aggregate profitability by product and category.
  const analysis = useMemo(() => {
    const productGroups = {};
    const categoryGroups = {};

    monthlySales.forEach((sale) => {
      const items = Array.isArray(sale.items) ? sale.items : [];

      items.forEach((item) => {
        const productId = item.productId || item.sku || item.productName;
        const currentProduct = productLookup[item.productId];

        const name =
          item.productName ||
          currentProduct?.name ||
          "Unknown Product";

        const sku =
          item.sku ||
          currentProduct?.sku ||
          "—";

        const category =
          item.category ||
          currentProduct?.category ||
          "Uncategorized";

        const quantity = Number(item.quantity) || 0;
        const sellingPrice = Number(item.sellingPrice) || 0;
        const buyingPrice = Number(item.buyingPrice) || 0;

        const revenue =
          Number(item.lineTotal) ||
          sellingPrice * quantity;

        const cost =
          Number(item.lineCost) ||
          buyingPrice * quantity;

        const profit = Number.isFinite(Number(item.lineProfit))
          ? Number(item.lineProfit)
          : revenue - cost;

        if (!productGroups[productId]) {
          productGroups[productId] = {
            id: productId,
            name,
            sku,
            category,
            unitsSold: 0,
            revenue: 0,
            cost: 0,
            profit: 0,
            weightedMargin: 0,
            totalSellingValue: 0,
            totalBuyingValue: 0,
          };
        }

        const product = productGroups[productId];

        product.unitsSold += quantity;
        product.revenue += revenue;
        product.cost += cost;
        product.profit += profit;
        product.totalSellingValue += sellingPrice * quantity;
        product.totalBuyingValue += buyingPrice * quantity;

        if (!categoryGroups[category]) {
          categoryGroups[category] = {
            name: category,
            revenue: 0,
            cost: 0,
            profit: 0,
            unitsSold: 0,
          };
        }

        categoryGroups[category].revenue += revenue;
        categoryGroups[category].cost += cost;
        categoryGroups[category].profit += profit;
        categoryGroups[category].unitsSold += quantity;
      });
    });

    const productRows = Object.values(productGroups)
      .map((product) => ({
        ...product,
        margin:
          product.revenue > 0
            ? (product.profit / product.revenue) * 100
            : 0,
        averageSellingPrice:
          product.unitsSold > 0
            ? product.totalSellingValue / product.unitsSold
            : 0,
        averageBuyingPrice:
          product.unitsSold > 0
            ? product.totalBuyingValue / product.unitsSold
            : 0,
      }))
      .sort((a, b) => b.profit - a.profit);

    const categoryRows = Object.values(categoryGroups)
      .map((category) => ({
        ...category,
        margin:
          category.revenue > 0
            ? (category.profit / category.revenue) * 100
            : 0,
      }))
      .sort((a, b) => b.profit - a.profit);

    return {
      products: productRows,
      categories: categoryRows,
    };
  }, [monthlySales, productLookup]);

  const highestMarginProducts = useMemo(() => {
    return [...analysis.products]
      .filter((product) => product.revenue > 0)
      .sort((a, b) => b.margin - a.margin)
      .slice(0, 5);
  }, [analysis.products]);

  const maximumCategoryProfit = Math.max(
    1,
    ...analysis.categories.map((item) => Math.max(0, item.profit))
  );

  const hasSales = monthlySales.length > 0;

  return (
    <div className="min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-5">

      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#321047] sm:text-3xl">
            Profit Analysis
          </h1>

        </div>

        <div className="flex items-center gap-2 rounded-xl border border-purple-100 bg-white px-3 py-2">
          <CalendarDays size={18} className="text-[#7135A0]" />

          <input
            type="month"
            value={selectedMonth}
            max={getMonthValue()}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-w-0 bg-transparent text-sm font-semibold text-[#321047] outline-none"
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-purple-100 bg-white p-12 text-sm text-gray-500">
          <Loader2 size={20} className="animate-spin" />
          Calculating profit analysis...
        </div>
      ) : (
        <>
          {/* Selected month */}
          <p className="mb-4 text-sm font-semibold text-[#7135A0]">
            Financial summary · {getMonthLabel(selectedMonth)}
          </p>

          {/* Financial summary cards */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  Total Revenue
                </span>
                <TrendingUp size={21} className="text-[#7135A0]" />
              </div>

              <h2 className="text-xl font-bold text-[#321047]">
                {money(currentTotals.revenue)}
              </h2>

              <p className={`mt-2 text-xs font-medium ${
                revenueChange >= 0 ? "text-green-600" : "text-red-600"
              }`}>
                {revenueChange >= 0 ? "+" : ""}
                {revenueChange.toFixed(1)}% vs previous month
              </p>
            </div>

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  Purchase Cost (COGS)
                </span>
                <ShoppingBag size={21} className="text-[#7135A0]" />
              </div>

              <h2 className="text-xl font-bold text-[#321047]">
                {money(currentTotals.cost)}
              </h2>

              <p className="mt-2 text-xs text-gray-400">
                {costPercentage.toFixed(1)}% of total sales
              </p>
            </div>

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  Net Profit
                </span>
                <Wallet size={21} className="text-green-600" />
              </div>

              <h2 className={`text-xl font-bold ${
                currentTotals.profit >= 0
                  ? "text-green-700"
                  : "text-red-600"
              }`}>
                {money(currentTotals.profit)}
              </h2>

              <p className={`mt-2 text-xs font-medium ${
                profitChange >= 0 ? "text-green-600" : "text-red-600"
              }`}>
                {profitChange >= 0 ? "+" : ""}
                {profitChange.toFixed(1)}% vs previous month
              </p>
            </div>

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  Gross Margin
                </span>
                <BarChart3 size={21} className="text-[#7135A0]" />
              </div>

              <h2 className="text-xl font-bold text-[#7135A0]">
                {percentage(grossMargin)}
              </h2>

              <p className="mt-2 text-xs text-gray-400">
                Based on recorded sales and product costs
              </p>
            </div>
          </div>

          {/* Category and highest margin products */}
          <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">

            {/* Profit by category */}
            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-5">
                <h2 className="font-bold text-[#321047]">
                  Profit by Category
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Contribution to profit across cosmetic lines.
                </p>
              </div>

              {analysis.categories.length === 0 ? (
                <div className="py-10 text-center text-sm text-gray-400">
                  No category sales recorded for this month.
                </div>
              ) : (
                <div className="space-y-5">
                  {analysis.categories.map((category) => {
                    const width = Math.max(
                      0,
                      (Math.max(0, category.profit) /
                        maximumCategoryProfit) *
                        100
                    );

                    return (
                      <div key={category.name}>
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="font-semibold text-[#321047]">
                            {category.name}
                          </span>

                          <span className="text-right text-xs text-gray-600">
                            {money(category.profit)} ({percentage(category.margin)} margin)
                          </span>
                        </div>

                        <div className="h-3 overflow-hidden rounded-full bg-purple-100">
                          <div
                            className="h-full rounded-full bg-[#7135A0] transition-all"
                            style={{ width: `${width}%` }}
                          />
                        </div>

                        <p className="mt-1 text-xs text-gray-400">
                          {category.unitsSold} pieces sold
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Highest margin products */}
            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-5">
                <h2 className="font-bold text-[#321047]">
                  Highest-Margin Products
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Best unit economics this period.
                </p>
              </div>

              {highestMarginProducts.length === 0 ? (
                <div className="py-10 text-center text-sm text-gray-400">
                  No product sales available for this month.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {highestMarginProducts.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#321047]">
                          {product.name}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          Cost {money(product.averageBuyingPrice)} · Sell {money(product.averageSellingPrice)}
                        </p>
                      </div>

                      <span className="shrink-0 rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                        {percentage(product.margin)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Product profitability table */}
          <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-2 border-b border-gray-100 p-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-bold text-[#321047]">
                  Profit Breakdown by Product
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  Calculated from completed sales and saved product unit costs.
                </p>
              </div>

              <span className="text-xs text-gray-500">
                {analysis.products.length} products shown
              </span>
            </div>

            {analysis.products.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 rounded-full bg-purple-50 p-4 text-[#7135A0]">
                  <Package size={28} />
                </div>

                <h3 className="font-semibold text-[#321047]">
                  No product profit records yet
                </h3>

                <p className="mt-1 max-w-sm text-sm text-gray-500">
                  Completed sales will automatically appear here with their revenue, cost and profit.
                </p>
              </div>
            ) : (
              <div className="w-full max-w-full overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="bg-[#FAF7FC] text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Units Sold</th>
                      <th className="px-4 py-3">Revenue</th>
                      <th className="px-4 py-3">Cost</th>
                      <th className="px-4 py-3">Net Profit</th>
                      <th className="px-4 py-3">Margin</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {analysis.products.map((product) => (
                      <tr
                        key={product.id}
                        className="hover:bg-purple-50/40"
                      >
                        <td className="px-4 py-4">
                          <p className="font-semibold text-[#321047]">
                            {product.name}
                          </p>
                          <p className="mt-1 text-xs text-gray-400">
                            {product.category}
                          </p>
                        </td>

                        <td className="px-4 py-4 text-gray-500">
                          {product.sku}
                        </td>

                        <td className="px-4 py-4 text-gray-600">
                          {product.unitsSold}
                        </td>

                        <td className="px-4 py-4 font-medium text-[#321047]">
                          {money(product.revenue)}
                        </td>

                        <td className="px-4 py-4 text-gray-600">
                          {money(product.cost)}
                        </td>

                        <td className={`px-4 py-4 font-semibold ${
                          product.profit >= 0
                            ? "text-green-700"
                            : "text-red-600"
                        }`}>
                          {money(product.profit)}
                        </td>

                        <td className="px-4 py-4 font-semibold text-[#7135A0]">
                          {percentage(product.margin)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
              Product profitability is based on sales recorded during {getMonthLabel(selectedMonth)}.
            </div>
          </div>

          {/* Small note */}
          <div className="mt-4 rounded-xl border border-purple-100 bg-white p-4">
            <p className="text-xs leading-5 text-gray-500">
              <strong className="text-[#321047]">Profit calculation:</strong>{" "}
              Net profit = sales revenue − cost of goods sold (COGS).
              Gross margin = net profit ÷ sales revenue × 100.
              These figures exclude operating expenses, rent, salaries,
              taxes and other overheads.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

export default ProfitAnalysis;
