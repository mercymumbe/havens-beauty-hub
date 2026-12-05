
import {
  Bell,
  Plus,
  TrendingUp,
  Package,
  Wallet,
  ShoppingBag,
  AlertTriangle,
  Clock,
} from "lucide-react";

import { Link } from "react-router-dom";

function ManagerDashboard() {
  const stats = [
    {
      title: "Stock Valuation",
      value: "KSh 0.00",
      description: "Current inventory value",
      icon: Package,
      color: "purple",
    },
    {
      title: "Today's Sales",
      value: "KSh 0.00",
      description: "Sales recorded today",
      icon: ShoppingBag,
      color: "blue",
    },
    {
      title: "Net Profit Today",
      value: "KSh 0.00",
      description: "Today's net profit",
      icon: TrendingUp,
      color: "green",
    },
    {
      title: "Stock Alerts",
      value: "0",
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

  return (
    <div className="min-h-screen bg-[#F5F3FC] p-4 md:p-6 lg:p-8">

      {/* Dashboard Header */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-purple-500">
            Business Management
          </p>

          <h1 className="text-2xl font-bold text-[#32104F] md:text-3xl">
            Dashboard
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Business summary across cosmetic stock valuation,
            daily sales, and profit margins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">

          <a
            href="#priority-restock"
            className="flex items-center gap-2 rounded-xl border border-purple-100 bg-white px-4 py-3 text-sm font-semibold text-[#32104F] shadow-sm hover:bg-purple-50"
          >
            <Bell size={17} />
            View Alerts (0)
          </a>

          <Link
            to="/manager/sales"
            className="flex items-center gap-2 rounded-xl bg-[#6D28A8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#521C83]"
          >
            <Plus size={18} />
            Record Sale
          </Link>

        </div>
      </div>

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

      {/* Sales and Restock */}
      <div className="mb-7 grid grid-cols-1 gap-5 xl:grid-cols-3">

        {/* Sales vs Purchases */}
        <section className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm xl:col-span-2">

          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

            <div>
              <h2 className="text-lg font-bold text-[#32104F]">
                Sales vs. Purchases
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                7-day cash flow overview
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

          <div className="flex min-h-64 flex-col items-center justify-center text-center">

            <div className="mb-4 rounded-full bg-purple-50 p-4">
              <TrendingUp size={30} className="text-[#8B5BAA]" />
            </div>

            <h3 className="font-semibold text-[#32104F]">
              No sales or purchases yet
            </h3>

            <p className="mt-2 max-w-sm text-sm text-gray-400">
              Your sales and purchase chart will appear here
              once transactions are recorded.
            </p>

          </div>

        </section>

        {/* Priority Restock */}
        <section
          id="priority-restock"
          className="rounded-2xl border border-purple-100 bg-white p-5 shadow-sm"
        >

          <div className="mb-6 flex items-center justify-between">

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

          <div className="flex min-h-48 flex-col items-center justify-center text-center">

            <div className="mb-3 rounded-full bg-purple-50 p-4">
              <Package size={28} className="text-[#8B5BAA]" />
            </div>

            <h3 className="font-semibold text-[#32104F]">
              No restock alerts
            </h3>

            <p className="mt-2 text-sm text-gray-400">
              Products with low stock will appear here.
            </p>

          </div>

          <Link
            to="/manager/products"
            className="mt-4 flex w-full items-center justify-center rounded-xl bg-[#F0EAF8] px-4 py-3 text-xs font-bold text-[#6D28A8] hover:bg-[#E4D6F2]"
          >
            Manage Products
          </Link>

        </section>

      </div>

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

        <div className="flex min-h-48 flex-col items-center justify-center text-center p-6">

          <div className="mb-3 rounded-full bg-purple-50 p-4">
            <Clock size={28} className="text-[#8B5BAA]" />
          </div>

          <h3 className="font-semibold text-[#32104F]">
            No stock movements recorded
          </h3>

          <p className="mt-2 max-w-sm text-sm text-gray-400">
            Stock purchases, sales deductions and adjustments
            will appear here when recorded.
          </p>

        </div>

      </section>

      {/* Footer */}
      <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-400">
        <span>Havens Beauty Hub · Manager Workspace</span>
        <span>Inventory and business management</span>
      </footer>

    </div>
  );
}

export default ManagerDashboard;
