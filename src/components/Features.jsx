
import {
  Package,
  ArrowLeftRight,
  ShoppingCart,
  BarChart3,
  Truck,
  FileText,
} from "lucide-react";

function Features() {
  const features = [
    {
      icon: Package,
      title: "Product Management",
      description:
        "Organize your cosmetics products, manage quantities, update prices and receive low-stock alerts.",
    },
    {
      icon: ArrowLeftRight,
      title: "Stock Tracking",
      description:
        "Record stock additions, reductions and adjustments while maintaining accurate inventory records.",
    },
    {
      icon: ShoppingCart,
      title: "Sales Management",
      description:
        "Record sales transactions, track daily sales and keep your business sales records organized.",
    },
    {
      icon: BarChart3,
      title: "Profit Analysis",
      description:
        "Monitor business performance, calculate profits and understand your sales trends.",
    },
    {
      icon: Truck,
      title: "Purchase & Suppliers",
      description:
        "Manage supplier information, store purchase records and automatically update stock quantities.",
    },
    {
      icon: FileText,
      title: "Reports & Analytics",
      description:
        "Generate useful reports and analyse historical business records for better decisions.",
    },
  ];

  return (
    <section id="features" className="py-20 lg:py-28 bg-white">

      <div className="max-w-7xl mx-auto px-5 lg:px-8">

        {/* Section Heading */}
        <div className="" >

          <span className="text-purple-900 font-semibold text-sm uppercase tracking-wider">
            Core Features
          </span>
<div>


          <span className="text-3xl sm:text-4xl font-bold text-purple-dark mt-4 mb-5">
            Built for Every Shelf, Shade and Scale
          </span>
          </div>

          <p className="text-gray-500 leading-7">
            Manage your cosmetics business more efficiently with
            tools designed to simplify inventory, sales and financial
            management.
          </p>

        </div>

        {/* Feature Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-7">

          {features.map((feature, index) => {
            const Icon = feature.icon;

            return (
              <div
                key={index}
                className="group bg-white border border-purple-100 rounded-2xl p-7 hover:border-purple-primary hover:shadow-xl hover:-translate-y-1 transition duration-300"
              >

                <div className="w-14 h-14 bg-purple-50 rounded-xl flex items-center justify-center mb-6 group-hover:bg-purple-primary transition">

                  <Icon
                    size={27}
                    className="text-purple-primary group-hover:text-white transition"
                  />

                </div>

                <h3 className="text-xl font-semibold text-purple-dark mb-3">
                  {feature.title}
                </h3>

                <p className="text-gray-500 text-sm leading-7">
                  {feature.description}
                </p>

              </div>
            );
          })}

        </div>

      </div>
    </section>
  );
}

export default Features;
