
import { ArrowRight, Sparkles } from "lucide-react";

export default function HeroSection() {
  return (
    <section id="home" className="bg-[#FAF7FC] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="mx-auto max-w-7xl">
        <div className="overflow-hidden rounded-3xl bg-[#F0E6F7] p-6 sm:p-10 lg:p-12">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[10px] font-semibold uppercase tracking-widest text-[#6D28A8]">
              <Sparkles size={13} />
              Smart Beauty Business Management
            </span>

            <h1 className="mt-5 text-3xl font-bold leading-tight text-[#32104F] sm:text-4xl lg:text-5xl">
              Manage Your Beauty
              <br className="hidden sm:block" />
              Business with Confidence.
            </h1>

            <p className="mt-5 max-w-2xl text-sm leading-7 text-gray-600 sm:text-base">
              Take control of your cosmetics inventory, track sales,
              monitor stock levels and understand your business performance
              — all in one place.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="/login"
                className="inline-flex items-center gap-2 rounded-full bg-[#6D28A8] px-6 py-3 text-xs font-semibold text-white shadow-md transition hover:bg-[#32104F]"
              >
                Get Started
              </a>

              <a
                href="#features"
                className="rounded-full border border-purple-200 bg-white px-6 py-3 text-xs font-semibold text-[#32104F] transition hover:bg-purple-50"
              >
                Explore Features
              </a>
            </div>
          </div>

          <div className="mt-8 overflow-hidden rounded-2xl">
            <img
              src="/public/cosmetic3.avif"
              alt="Cosmetics products including makeup palettes, lipstick and skincare"
              className="h-52 w-full object-cover sm:h-72 lg:h-100"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
