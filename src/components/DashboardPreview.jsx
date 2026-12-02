
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  ShoppingCart,
  ChartNoAxesCombined,
  Users,
  Bell,
} from "lucide-react";

const stats = [
  { label: "Total Products", value: "248", note: "Products registered" },
  { label: "Today's Sales", value: "KSh 2,415", note: "Today's revenue" },
  { label: "Stock Available", value: "86.4%", note: "Current stock level" },
  { label: "Low Stock Items", value: "8", note: "Needs attention" },
];

const products = [
  ["Vitamin C Serum", "HB-001", "24 units", "In Stock"],
  ["Matte Lipstick", "HB-002", "8 units", "Low Stock"],
  ["Face Moisturizer", "HB-003", "0 units", "Out of Stock"],
];

const menu = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Products", icon: Package },
  { label: "Stock", icon: ArrowLeftRight },
  { label: "Sales", icon: ShoppingCart },
  { label: "Reports", icon: ChartNoAxesCombined },
  { label: "Suppliers", icon: Users },
];

export default function DashboardPreview() {
  return (
    <section className="bg-[#F0E6F7] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A855C9]">
            Management Overview
          </p>
          <h2 className="mt-2 text-2xl font-bold text-[#32104F] sm:text-3xl">
            Clarity Across All Inventory Views
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-xs leading-6 text-gray-600">
            View your business activity, stock levels, sales and
            important information from one organized dashboard.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-lg">
          <div className="grid min-h-[400px] md:grid-cols-[190px_1fr]">
            {/* Preview sidebar */}
            <aside className="hidden bg-[#32104F] p-4 text-white md:block">
              <p className="mb-7 text-xs font-bold tracking-wide text-[#D6A84F]">
                 HAVENS BEAUTY HUB
              </p>

              <div className="space-y-2">
                {menu.map((item, index) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.label}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs ${
                        index === 0
                          ? "bg-[#6D28A8] text-white"
                          : "text-purple-200"
                      }`}
                    >
                      <Icon size={15} />
                      {item.label}
                    </div>
                  );
                })}
              </div>

              <div className="mt-16 border-t border-white/20 pt-4 text-[10px] text-purple-200">
                Business Manager
              </div>
            </aside>

            {/* Preview main content */}
            <div className="min-w-0 bg-[#FAF7FC] p-4 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] text-gray-500">
                    HAVENS BEAUTY HUB
                  </p>
                  <h3 className="text-lg font-bold text-[#32104F]">
                    Business Overview
                  </h3>
                  <p className="text-[10px] text-gray-500">
                    Your business performance at a glance
                  </p>
                </div>

                <button className="rounded-lg bg-white p-2 text-[#6D28A8] shadow-sm">
                  <Bell size={17} />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-purple-100 bg-white p-3"
                  >
                    <p className="text-[10px] text-gray-500">
                      {stat.label}
                    </p>
                    <h4 className="mt-2 text-lg font-bold text-[#32104F]">
                      {stat.value}
                    </h4>
                    <p className="mt-1 text-[9px] text-gray-400">
                      {stat.note}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-5 overflow-hidden rounded-xl border border-purple-100 bg-white">
                <div className="grid grid-cols-[1.5fr_1fr_1fr_1fr] gap-2 bg-purple-50 px-3 py-3 text-[9px] font-semibold text-[#32104F] sm:text-[10px]">
                  <span>Product</span>
                  <span>Code</span>
                  <span>Quantity</span>
                  <span>Status</span>
                </div>

                {products.map((product) => (
                  <div
                    key={product[1]}
                    className="grid grid-cols-[1.5fr_1fr_1fr_1fr] gap-2 border-t border-purple-50 px-3 py-4 text-[9px] text-gray-600 sm:text-[10px]"
                  >
                    {product.map((value, index) => (
                      <span
                        key={index}
                        className="min-w-0 truncate"
                      >
                        {index === 3 ? (
                          <span
                            className={`rounded-full px-2 py-1 text-[8px] font-medium ${
                              value === "In Stock"
                                ? "bg-green-100 text-green-700"
                                : value === "Low Stock"
                                  ? "bg-yellow-100 text-yellow-700"
                                  : "bg-red-100 text-red-700"
                            }`}
                          >
                            {value}
                          </span>
                        ) : (
                          value
                        )}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-3 text-center text-[10px] text-gray-500">
          Illustrative dashboard preview using sample information.
        </p>
      </div>
    </section>
  );
}
