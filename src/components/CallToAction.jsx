
import {
  ArrowRight,
  Sparkles,
  Phone,
  Mail,
} from "lucide-react";

function CallToAction() {
  return (
    <section className="px-5 py-16 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl overflow-hidden rounded-2xl bg-[#32104F] px-6 py-14 text-center shadow-lg sm:px-12 lg:py-16">

        {/* Decorative Icon */}
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-[#D6A84F]">
          <Sparkles size={28} />
        </div>

        {/* Heading */}
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#D6A84F]">
         READY FOR EFFORTLESS INVENTORY?
        </p>

        <h2 className="mx-auto mt-4 max-w-2xl text-2xl font-bold leading-tight text-white sm:text-3xl lg:text-4xl">
          Take Control of Your Cosmetic Stock and Profits Today
        </h2>

        {/* Description */}
        <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-purple-100 sm:text-base">
          Launch Havens Beauty Hub for your beauty store or salon and keep every product, supplier order and daily sales organized in one place.
        </p>

        {/* Call to Action Button */}
        <div className="mt-8">
          <a
            href="/register"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D6A84F] px-7 py-3 text-sm font-semibold text-[#32104F] shadow-md transition duration-300 hover:-translate-y-1 hover:bg-[#E5BD70] hover:shadow-lg"
          >
            Get Started Today
            <ArrowRight size={18} />
          </a>
        </div>

        {/* Contact Information */}
        <div className="mx-auto mt-12 max-w-2xl border-t border-white/20 pt-8">
          <h3 className="text-lg font-semibold text-white">
            Have Questions? Contact Us
          </h3>

          <p className="mt-2 text-sm text-purple-200">
            We're here to help you manage your cosmetics business.
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-5 sm:flex-row sm:gap-10">

            {/* Phone Contact */}
            <a
              href="tel:+254700000000"
              className="flex items-center gap-3 text-sm text-white transition hover:text-[#D6A84F]"
            >
              <span className="rounded-full bg-white/10 p-3 text-[#D6A84F]">
                <Phone size={18} />
              </span>
              <span>+254 700 000 000</span>
            </a>

            {/* Email Contact */}
            <a
              href="mailto:info@havensbeautyhub.com"
              className="flex items-center gap-3 text-sm text-white transition hover:text-[#D6A84F]"
            >
              <span className="rounded-full bg-white/10 p-3 text-[#D6A84F]">
                <Mail size={18} />
              </span>
              <span>info@havensbeautyhub.com</span>
            </a>

          </div>
        </div>

        {/* Supporting Text */}
        <p className="mt-8 text-xs text-purple-200">
          Your cosmetics business deserves better inventory management.
        </p>

      </div>
    </section>
  );
}

export default CallToAction;
