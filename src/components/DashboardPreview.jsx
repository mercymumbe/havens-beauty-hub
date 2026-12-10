
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  ShoppingCart,
  ChartNoAxesCombined,
  Users,
  Settings,
  Bell,
  Search,
  TrendingUp,
} from "lucide-react";

// Dashboard statistics
const stats = [
  {
    title: "Total Products",
    value: "248",
    description: "Registered products",
    icon: Package,
  },
  {
    title: "Today's Sales",
    value: "KSh 2,415",
    description: "Today's revenue",
    icon: ShoppingCart,
  },
  {
    title: "Stock Available",
    value: "86.4%",
    description: "Current stock level",
    icon: TrendingUp,
  },
  {
    title: "Low Stock Items",
    value: "08",
    description: "Needs attention",
    icon: Bell,
  },
];

// Sidebar navigation
const menuItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Products", icon: Package },
  { name: "Stock Movements", icon: ArrowLeftRight },
  { name: "Sales", icon: ShoppingCart },
  { name: "Reports", icon: ChartNoAxesCombined },
  { name: "Suppliers", icon: Users },
  { name: "Settings", icon: Settings },
];

// Recent products
const products = [
  {
    name: "Vitamin C Serum",
    code: "HB-001",
    quantity: "24 units",
    status: "In Stock",
  },
  {
    name: "Matte Lipstick",
    code: "HB-002",
    quantity: "8 units",
    status: "Low Stock",
  },
  {
    name: "Face Moisturizer",
    code: "HB-003",
    quantity: "0 units",
    status: "Out of Stock",
  },
];

// RFCE Component
function DashboardPreview() {
  return (
    <section className="bg-[#F0E6F7] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">

      <div className="mx-auto max-w-7xl">

        {/* Section Heading */}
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

        {/* Dashboard Preview Container */}
        <div className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-lg">

          <div className="grid min-h-[400px] md:grid-cols-[190px_1fr]">

            {/* Dashboard Sidebar */}
            <aside className="hidden bg-[#32104F] p-4 text-white md:block">

             <div className="min-w-0">
          <h2 className="text-base font-bold tracking-wide text-white">
            HAVENS{" "}
            <span className="text-[#D6A84F]">
              BEAUTY HUB
            </span>
          </h2>
        </div>

              <div className="space-y-2">

                {menuItems.map((item, index) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.name}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs ${
                        index === 0
                          ? "bg-[#6D28A8] text-white"
                          : "text-purple-200"
                      }`}
                    >
                      <Icon size={15} />
                      {item.name}
                    </div>
                  );
                })}

              </div>

              {/* Sidebar Footer */}
              <div className="mt-16 border-t border-white/20 pt-4">
                <p className="text-[10px] text-purple-200">
                  Business Manager
                </p>
                <p className="mt-1 text-xs font-medium text-white">
                  Admin Account
                </p>
              </div>

            </aside>

            {/* Dashboard Main Content */}
            <div className="min-w-0 bg-[#FAF7FC] p-4 sm:p-6">

              {/* Dashboard Header */}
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

                <div className="flex items-center gap-2">
                  <button className="hidden rounded-lg border border-purple-100 bg-white p-2 text-gray-500 sm:block">
                    <Search size={16} />
                  </button>

                  <button className="rounded-lg border border-purple-100 bg-white p-2 text-[#6D28A8]">
                    <Bell size={16} />
                  </button>
                </div>

              </div>

              {/* Statistics Cards */}
              <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">

                {stats.map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <div
                      key={stat.title}
                      className="rounded-xl border border-purple-100 bg-white p-3"
                    >

                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] text-gray-500">
                          {stat.title}
                        </p>

                        <Icon
                          size={16}
                          className="shrink-0 text-[#A855C9]"
                        />
                      </div>

                      <h4 className="mt-3 text-lg font-bold text-[#32104F]">
                        {stat.value}
                      </h4>

                      <p className="mt-1 text-[9px] text-gray-400">
                        {stat.description}
                      </p>

                    </div>
                  );
                })}

              </div>

              {/* Recent Products Table */}
              <div className="mt-5 overflow-hidden rounded-xl border border-purple-100 bg-white">

                <div className="flex items-center justify-between bg-white p-4">
                  <h4 className="text-xs font-semibold text-[#32104F]">
                    Recent Products
                  </h4>

                  <span className="text-[10px] font-medium text-[#6D28A8]">
                    View all
                  </span>
                </div>

                {/* Table Header */}
                <div className="grid grid-cols-[1.5fr_1fr_1fr_1fr] gap-2 bg-purple-50 px-3 py-3 text-[9px] font-semibold text-[#32104F] sm:text-[10px]">

                  <span>Product</span>
                  <span>Code</span>
                  <span>Quantity</span>
                  <span>Status</span>

                </div>

                {/* Table Rows */}
                {products.map((product) => (
                  <div
                    key={product.code}
                    className="grid grid-cols-[1.5fr_1fr_1fr_1fr] items-center gap-2 border-t border-purple-50 px-3 py-4 text-[9px] text-gray-600 sm:text-[10px]"
                  >

                    <span className="min-w-0 truncate font-medium text-[#32104F]">
                      {product.name}
                    </span>

                    <span>{product.code}</span>

                    <span>{product.quantity}</span>

                    <span>
                      <span
                        className={`inline-block rounded-full px-2 py-1 text-[8px] font-medium ${
                          product.status === "In Stock"
                            ? "bg-green-100 text-green-700"
                            : product.status === "Low Stock"
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-red-100 text-red-700"
                        }`}
                      >
                        {product.status}
                      </span>
                    </span>

                  </div>
                ))}

              </div>

            </div>
          </div>
        </div>

       

      </div>
    </section>
  );
}

export default DashboardPreview;
