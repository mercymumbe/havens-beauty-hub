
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
  RefreshCw,
} from "lucide-react";

const BUSINESS_ID = "havens-beauty-hub";

const money = (value) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const percent = (value) => `${(Number(value) || 0).toFixed(1)}%`;

const monthValue = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const getDate = (value) => {
  if (!value) return null;

  const date = value?.toDate ? value.toDate() : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const saleMonth = (sale) => {
  const date = getDate(sale.createdAt);
  return date ? monthValue(date) : null;
};

const monthLabel = (value) => {
  const [year, month] = value.split("-").map(Number);

  return new Date(year, month - 1, 1).toLocaleDateString("en-KE", {
    month: "long",
    year: "numeric",
  });
};

const previousMonthValue = (value) => {
  const [year, month] = value.split("-").map(Number);
  return monthValue(new Date(year, month - 2, 1));
};

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === "") return null;

  const result = Number(value);
  return Number.isFinite(result) ? result : null;
};

const percentageChange = (current, previous) => {
  if (!previous) return current > 0 ? 100 : 0;
  return ((current - previous) / Math.abs(previous)) * 100;
};

// Find a cost saved with the sale item first.
// Only use the latest protected cost if the sale has no saved cost.
const getUnitCost = (item, costRecord) => {
  const savedUnitCost =
    numberOrNull(item.unitCost) ??
    numberOrNull(item.buyingPrice);

  if (savedUnitCost !== null) return savedUnitCost;

  const quantity = Number(item.quantity) || 0;
  const savedLineCost = numberOrNull(item.lineCost);

  if (savedLineCost !== null && quantity > 0) {
    return savedLineCost / quantity;
  }

  if (!costRecord) return null;

  return (
    numberOrNull(costRecord.latestBuyingPrice) ??
    numberOrNull(costRecord.latestUnitCost) ??
    numberOrNull(costRecord.unitCost) ??
    numberOrNull(costRecord.buyingPrice) ??
    numberOrNull(costRecord.costPrice)
  );
};

function ProfitAnalysis() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [costRecords, setCostRecords] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedMonth, setSelectedMonth] = useState(monthValue());

  useEffect(() => {
    const user = auth.currentUser;

    if (!user) {
      setError("Please sign in again to view Profit Analysis.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    let salesReady = false;
    let productsReady = false;
    let costsReady = false;

    const checkLoading = () => {
      if (salesReady && productsReady && costsReady) {
        setLoading(false);
      }
    };

    const salesQuery = query(
      collection(db, "sales"),
      where("businessId", "==", BUSINESS_ID)
    );

    const productsQuery = query(
      collection(db, "products"),
      where("businessId", "==", BUSINESS_ID)
    );

    const costsQuery = query(
      collection(db, "productCosts"),
      where("businessId", "==", BUSINESS_ID)
    );

    const handleError = (message, err) => {
      console.error(message, err);
      setError(err.message || message);
      setLoading(false);
    };

    const unsubSales = onSnapshot(
      salesQuery,
      (snapshot) => {
        setSales(snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })));

        salesReady = true;
        checkLoading();
      },
      (err) => handleError("Could not load sales.", err)
    );

    const unsubProducts = onSnapshot(
      productsQuery,
      (snapshot) => {
        setProducts(snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })));

        productsReady = true;
        checkLoading();
      },
      (err) => handleError("Could not load products.", err)
    );

    const unsubCosts = onSnapshot(
      costsQuery,
      (snapshot) => {
        setCostRecords(snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })));

        costsReady = true;
        checkLoading();
      },
      (err) => handleError(
        "Could not load protected product costs. Check your Firestore rules.",
        err
      )
    );

    return () => {
      unsubSales();
      unsubProducts();
      unsubCosts();
    };
  }, []);

  // Product details: names, SKU and category only.
  const productLookup = useMemo(() => {
    return Object.fromEntries(
      products.map((product) => [product.id, product])
    );
  }, [products]);

  // Match cost documents by document ID or productId field.
  const costLookup = useMemo(() => {
    const lookup = {};

    costRecords.forEach((record) => {
      lookup[record.id] = record;

      if (record.productId) {
        lookup[record.productId] = record;
      }
    });

    return lookup;
  }, [costRecords]);

  const selectedSales = useMemo(
    () => sales.filter((sale) => saleMonth(sale) === selectedMonth),
    [sales, selectedMonth]
  );

  const previousMonth = previousMonthValue(selectedMonth);

  const previousSales = useMemo(
    () => sales.filter((sale) => saleMonth(sale) === previousMonth),
    [sales, previousMonth]
  );

  // Build item-level financial records.
  const buildAnalysis = (records) => {
    const productGroups = {};
    const categoryGroups = {};

    let revenue = 0;
    let cost = 0;
    let missingCostUnits = 0;
    let transactions = 0;

    records.forEach((sale) => {
      const items = Array.isArray(sale.items) ? sale.items : [];

      transactions += 1;

      const itemRows = items.map((item) => {
        const quantity = Number(item.quantity) || 0;

        const itemRevenue =
          numberOrNull(item.lineTotal) ??
          (Number(item.sellingPrice) || 0) * quantity;

        return {
          item,
          quantity,
          itemRevenue,
        };
      });

      const calculatedSubtotal = itemRows.reduce(
        (sum, row) => sum + row.itemRevenue,
        0
      );

      const subtotal =
        numberOrNull(sale.subtotal) ?? calculatedSubtotal;

      const saleTotal =
        numberOrNull(sale.total) ?? subtotal;

      // Allocate discounts proportionally to the sale items.
      const revenueFactor =
        subtotal > 0 ? saleTotal / subtotal : 1;

      itemRows.forEach(({ item, quantity, itemRevenue }) => {
        const productId = item.productId || item.sku || item.productName || "unknown";
        const currentProduct = productLookup[item.productId];

        const name =
          item.productName ||
          item.name ||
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

        const itemSaleRevenue = itemRevenue * revenueFactor;

        const unitCost = getUnitCost(
          item,
          costLookup[item.productId]
        );

        const hasCost = unitCost !== null;
        const itemCost = hasCost ? unitCost * quantity : 0;
        const itemProfit = hasCost ? itemSaleRevenue - itemCost : 0;

        revenue += itemSaleRevenue;

        if (hasCost) {
          cost += itemCost;
        } else {
          missingCostUnits += quantity;
        }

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
            missingCostUnits: 0,
            totalSellingValue: 0,
            totalBuyingValue: 0,
          };
        }

        const product = productGroups[productId];

        product.unitsSold += quantity;
        product.revenue += itemSaleRevenue;
        product.totalSellingValue += itemSaleRevenue;

        if (hasCost) {
          product.cost += itemCost;
          product.profit += itemProfit;
          product.totalBuyingValue += itemCost;
        } else {
          product.missingCostUnits += quantity;
        }

        if (!categoryGroups[category]) {
          categoryGroups[category] = {
            name: category,
            unitsSold: 0,
            revenue: 0,
            cost: 0,
            profit: 0,
            missingCostUnits: 0,
          };
        }

        const group = categoryGroups[category];

        group.unitsSold += quantity;
        group.revenue += itemSaleRevenue;

        if (hasCost) {
          group.cost += itemCost;
          group.profit += itemProfit;
        } else {
          group.missingCostUnits += quantity;
        }
      });
    });

    const productRows = Object.values(productGroups)
      .map((product) => {
        const complete = product.missingCostUnits === 0;

        return {
          ...product,
          complete,
          margin: complete && product.revenue > 0
            ? (product.profit / product.revenue) * 100
            : null,
          averageSellingPrice: product.unitsSold > 0
            ? product.totalSellingValue / product.unitsSold
            : 0,
          averageBuyingPrice: complete && product.unitsSold > 0
            ? product.totalBuyingValue / product.unitsSold
            : null,
        };
      })
      .sort((a, b) => {
        if (a.complete !== b.complete) return a.complete ? -1 : 1;
        return b.profit - a.profit;
      });

    const categoryRows = Object.values(categoryGroups)
      .map((category) => {
        const complete = category.missingCostUnits === 0;

        return {
          ...category,
          complete,
          margin: complete && category.revenue > 0
            ? (category.profit / category.revenue) * 100
            : null,
        };
      })
      .sort((a, b) => b.profit - a.profit);

    return {
      revenue,
      cost,
      profit: missingCostUnits === 0 ? revenue - cost : null,
      transactions,
      missingCostUnits,
      complete: missingCostUnits === 0,
      products: productRows,
      categories: categoryRows,
    };
  };

  const current = useMemo(
    () => buildAnalysis(selectedSales),
    [selectedSales, productLookup, costLookup]
  );

  const previous = useMemo(
    () => buildAnalysis(previousSales),
    [previousSales, productLookup, costLookup]
  );

  const grossMargin =
    current.complete && current.revenue > 0
      ? (current.profit / current.revenue) * 100
      : null;

  const costPercentage =
    current.revenue > 0
      ? (current.cost / current.revenue) * 100
      : 0;

  const revenueChange = percentageChange(
    current.revenue,
    previous.revenue
  );

  const profitChange =
    current.profit !== null && previous.profit !== null
      ? percentageChange(current.profit, previous.profit)
      : null;

  const highestMarginProducts = useMemo(
    () => current.products
      .filter((product) => product.complete && product.revenue > 0)
      .sort((a, b) => b.margin - a.margin)
      .slice(0, 5),
    [current.products]
  );

  const maxCategoryProfit = Math.max(
    1,
    ...current.categories.map((item) =>
      item.complete ? Math.max(0, item.profit) : 0
    )
  );

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[#FAF7FC] p-3 sm:p-5">

      {/* Page header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#32104F] sm:text-3xl">
            Profit Analysis
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Track sales revenue, product costs and business profitability.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-purple-100 bg-white px-3 py-2">
          <CalendarDays size={18} className="text-[#6D28A8]" />
          <input
            type="month"
            value={selectedMonth}
            max={monthValue()}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-w-0 bg-transparent text-sm font-semibold text-[#32104F] outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-purple-100 bg-white p-12 text-sm text-gray-500">
          <Loader2 size={20} className="animate-spin" />
          Loading financial records...
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[#6D28A8]">
              Financial summary · {monthLabel(selectedMonth)}
            </p>

            <span className="text-xs text-gray-500">
              {current.transactions} transactions
            </span>
          </div>

          {current.missingCostUnits > 0 && (
            <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Some buying costs are missing</p>
                <p className="mt-1">
                  {current.missingCostUnits} sold units have no saved sale-time
                  cost or matching protected product cost. Profit and margin
                  are withheld until the missing costs are available.
                </p>
              </div>
            </div>
          )}

          {/* Summary cards */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">Total Revenue</span>
                <TrendingUp size={21} className="text-[#6D28A8]" />
              </div>
              <h2 className="text-xl font-bold text-[#32104F]">
                {money(current.revenue)}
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
                <span className="text-sm text-gray-500">Cost of Goods Sold</span>
                <ShoppingBag size={21} className="text-[#6D28A8]" />
              </div>
              <h2 className="text-xl font-bold text-[#32104F]">
                {money(current.cost)}
              </h2>
              <p className="mt-2 text-xs text-gray-400">
                {current.complete
                  ? `${costPercentage.toFixed(1)}% of revenue`
                  : `${current.missingCostUnits} units missing cost`}
              </p>
            </div>

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">Net Profit</span>
                <Wallet size={21} className="text-green-600" />
              </div>
              <h2 className={`text-xl font-bold ${
                current.profit === null
                  ? "text-gray-400"
                  : current.profit >= 0
                    ? "text-green-700"
                    : "text-red-600"
              }`}>
                {current.profit === null ? "Incomplete" : money(current.profit)}
              </h2>
              <p className={`mt-2 text-xs font-medium ${
                profitChange === null
                  ? "text-gray-400"
                  : profitChange >= 0
                    ? "text-green-600"
                    : "text-red-600"
              }`}>
                {profitChange === null
                  ? "Requires complete cost records"
                  : `${profitChange >= 0 ? "+" : ""}${profitChange.toFixed(1)}% vs previous month`}
              </p>
            </div>

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-gray-500">Gross Profit Margin</span>
                <BarChart3 size={21} className="text-[#6D28A8]" />
              </div>
              <h2 className="text-xl font-bold text-[#6D28A8]">
                {grossMargin === null ? "Incomplete" : percent(grossMargin)}
              </h2>
              <p className="mt-2 text-xs text-gray-400">
                Profit as a percentage of revenue
              </p>
            </div>
          </div>

          {/* Category and product analysis */}
          <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <h2 className="font-bold text-[#32104F]">
                Profit by Category
              </h2>
              <p className="mb-5 mt-1 text-xs text-gray-500">
                Compare profitability across product categories.
              </p>

              {current.categories.length === 0 ? (
                <p className="py-10 text-center text-sm text-gray-400">
                  No category sales for this month.
                </p>
              ) : (
                <div className="space-y-5">
                  {current.categories.map((category) => {
                    const width = category.complete
                      ? Math.max(0, category.profit / maxCategoryProfit * 100)
                      : 0;

                    return (
                      <div key={category.name}>
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="font-semibold text-[#32104F]">
                            {category.name}
                          </span>
                          <span className="text-xs text-gray-600">
                            {category.complete
                              ? `${money(category.profit)} · ${percent(category.margin)}`
                              : "Cost incomplete"}
                          </span>
                        </div>

                        <div className="h-3 overflow-hidden rounded-full bg-purple-100">
                          <div
                            className="h-full rounded-full bg-[#6D28A8] transition-all"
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

            <div className="rounded-2xl border border-purple-100 bg-white p-4 shadow-sm">
              <h2 className="font-bold text-[#32104F]">
                Highest-Margin Products
              </h2>
              <p className="mb-5 mt-1 text-xs text-gray-500">
                Products generating the strongest profit margins.
              </p>

              {highestMarginProducts.length === 0 ? (
                <p className="py-10 text-center text-sm text-gray-400">
                  No complete product cost records available.
                </p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {highestMarginProducts.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#32104F]">
                          {product.name}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          Cost {money(product.averageBuyingPrice)} ·
                          Selling {money(product.averageSellingPrice)}
                        </p>
                      </div>

                      <span className="shrink-0 rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                        {percent(product.margin)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Product table */}
          <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-2 border-b border-gray-100 p-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-bold text-[#32104F]">
                  Profit Breakdown by Product
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Revenue, buying cost and profit for each product.
                </p>
              </div>

              <span className="text-xs text-gray-500">
                {current.products.length} products
              </span>
            </div>

            {current.products.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 rounded-full bg-purple-50 p-4 text-[#6D28A8]">
                  <Package size={28} />
                </div>
                <h3 className="font-semibold text-[#32104F]">
                  No product sales yet
                </h3>
                <p className="mt-1 max-w-sm text-sm text-gray-500">
                  Completed sales will appear here.
                </p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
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
                    {current.products.map((product) => (
                      <tr
                        key={product.id}
                        className="hover:bg-purple-50/40"
                      >
                        <td className="px-4 py-4">
                          <p className="font-semibold text-[#32104F]">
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
                        <td className="px-4 py-4 font-medium text-[#32104F]">
                          {money(product.revenue)}
                        </td>
                        <td className="px-4 py-4 text-gray-600">
                          {product.complete ? money(product.cost) : "Missing"}
                        </td>
                        <td className={`px-4 py-4 font-semibold ${
                          !product.complete
                            ? "text-gray-400"
                            : product.profit >= 0
                              ? "text-green-700"
                              : "text-red-600"
                        }`}>
                          {product.complete ? money(product.profit) : "Incomplete"}
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#6D28A8]">
                          {product.complete ? percent(product.margin) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
              Records shown for {monthLabel(selectedMonth)}.
            </div>
          </div>

          {/* Explanation */}
          <div className="mt-4 rounded-xl border border-purple-100 bg-white p-4">
            <p className="text-xs leading-5 text-gray-500">
              <strong className="text-[#32104F]">Calculation:</strong>{" "}
              Net profit = revenue − cost of goods sold. Gross profit margin =
              net profit ÷ revenue × 100. This analysis excludes rent,
              salaries, taxes and other operating expenses.
            </p>
            <p className="mt-2 text-xs leading-5 text-gray-500">
              Sale-time buying costs are preferred. Older sales without saved
              costs use the latest protected product cost when available.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

export default ProfitAnalysis;
