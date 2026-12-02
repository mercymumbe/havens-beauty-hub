
import {
  Package,
  ArrowLeftRight,
  CalendarDays,
  TrendingUp,
  ShoppingBag,
  FileBarChart,
} from "lucide-react";

// Features data
const features = [
  {
    icon: Package,
    title: "Low Stock & Expiry Alerts",
    category: "Inventory",
    description:
      "Open an overview of products that are running low, out of stock or approaching their expiry dates.",
  },
  {
    icon: ArrowLeftRight,
    title: "Stock Movement Ledger",
    category: "Stock Management",
    description:
      "Record every transaction, track stock received and monitor products leaving your inventory.",
  },
  {
    icon: CalendarDays,
    title: "Daily Sales Tracking",
    category: "Sales",
    description:
      "Keep track of daily transactions and monitor your business sales performance.",
  },
  {
    icon: TrendingUp,
    title: "Profit & Margin Analysis",
    category: "Analytics",
    description:
      "Understand your revenue, product costs and profit margins to make better business decisions.",
  },
  {
    icon: ShoppingBag,
    title: "Purchases & Suppliers",
    category: "Procurement",
    description:
      "Record purchases, manage supplier information and update your stock when new products arrive.",
  },
  {
    icon: FileBarChart,
    title: "Historical Reports",
    category: "Reporting",
    description:
      "Review historical business records and generate reports to understand your performance.",
  },
];

// RFCE Component
function Features() {
  return (
    <section
      id="features"
      className="bg-[#FAF7FC] px-5 py-16 lg:px-8 lg:py-20"
    >
      <div className="mx-auto max-w-7xl">

        {/* Section Heading */}
        <div className="mb-9">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A855C9]">
            Core Capabilities
          </p>

          <h2 className="mt-2 text-2xl font-bold text-[#32104F] sm:text-3xl">
            Built for Every Shelf, Shade, and Sale
          </h2>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-600">
            Explore the essential tools designed to help you manage
            your cosmetics business with confidence.
          </p>
        </div>

        {/* Feature Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <article
                key={feature.title}
                className="rounded-xl border border-purple-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#32104F]">
                      {feature.title}
                    </h3>

                    <p className="mt-1 text-[10px] font-medium text-[#A855C9]">
                      {feature.category}
                    </p>
                  </div>

                  {/* Feature Icon */}
                  <span className="rounded-lg bg-[#F0E6F7] p-2 text-[#6D28A8]">
                    <Icon size={18} />
                  </span>
                </div>

                {/* Feature Description */}
                <p className="mt-4 text-xs leading-6 text-gray-600">
                  {feature.description}
                </p>

              </article>
            );
          })}

        </div>
      </div>
    </section>
  );
}

export default Features;
