
import {
  PackagePlus,
  ShoppingBasket,
  ArrowLeftRight,
  ChartNoAxesCombined,
} from "lucide-react";

// How it works steps
const steps = [
  {
    number: "01",
    icon: PackagePlus,
    title: "Add Your Cosmetics Products",
    description:
      "Register your cosmetics products, including product names, categories, prices and available stock quantities.",
  },
  {
    number: "02",
    icon: ShoppingBasket,
    title: "Record Purchases and Update Stock",
    description:
      "Save purchase records, manage supplier details and update your inventory whenever new stock arrives.",
  },
  {
    number: "03",
    icon: ArrowLeftRight,
    title: "Track Sales and Inventory Movements",
    description:
      "Record sales transactions and monitor every movement of stock coming into or leaving your business.",
  },
  {
    number: "04",
    icon: ChartNoAxesCombined,
    title: "Monitor Profits and Generate Reports",
    description:
      "Analyse your revenue, expenses and profits while generating reports to understand your business performance.",
  },
];

// RFCE Component
function HowItWorks() {
  return (
    <section
      id="about"
      className="bg-[#FAF7FC] px-5 py-16 lg:px-8 lg:py-20"
    >
      <div className="mx-auto max-w-7xl">

        {/* Section Heading */}
        <div className="mb-10 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A855C9]">
            Simple Process
          </p>

          <h2 className="mt-2 text-2xl font-bold text-[#32104F] sm:text-3xl">
            How It Works
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-xs leading-6 text-gray-600 sm:text-sm">
            Managing your cosmetics business has never been easier.
            Follow these four simple steps to get started with
            Havens Beauty Hub.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid gap-5 md:grid-cols-2">

          {steps.map((step) => {
            const Icon = step.icon;

            return (
              <article
                key={step.number}
                className="group flex gap-4 rounded-xl border border-purple-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg sm:p-7"
              >

                {/* Step Icon */}
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F0E6F7] text-[#6D28A8] transition group-hover:bg-[#6D28A8] group-hover:text-white">
                  <Icon size={23} />
                </div>

                {/* Step Content */}
                <div className="flex-1">

                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-xs font-bold text-[#D6A84F]">
                      {step.number}
                    </span>

                    <div className="h-px flex-1 bg-purple-100" />
                  </div>

                  <h3 className="text-sm font-semibold leading-6 text-[#32104F] sm:text-base">
                    {step.title}
                  </h3>

                  <p className="mt-3 text-xs leading-6 text-gray-600 sm:text-sm">
                    {step.description}
                  </p>

                </div>

              </article>
            );
          })}

        </div>
      </div>
    </section>
  );
}

export default HowItWorks;
