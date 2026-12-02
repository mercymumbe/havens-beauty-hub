
import {
  Sparkles,
  Phone,
  Mail,
  MapPin,
  ArrowUp,
} from "lucide-react";

function Footer() {
  return (
    <footer className="bg-[#32104F] px-5 pt-14 text-white lg:px-8">
      <div className="mx-auto max-w-7xl">

        {/* Footer Main Content */}
        <div className="grid gap-10 border-b border-white/20 pb-10 sm:grid-cols-2 lg:grid-cols-4">

          {/* Brand Section */}
          <div>
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-[#D6A84F] p-2 text-[#32104F]">
                <Sparkles size={22} />
              </div>

              <h2 className="text-lg font-bold tracking-wide">
                HAVENS <span className="text-[#D6A84F]">BEAUTY HUB</span>
              </h2>
            </div>

            <p className="mt-5 max-w-xs text-sm leading-7 text-purple-200">
              Simplifying cosmetics inventory management through smarter
              stock tracking, sales monitoring, and business reporting.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="mb-5 text-sm font-semibold text-[#D6A84F]">
              Quick Links
            </h3>

            <ul className="space-y-3 text-sm text-purple-200">
              <li>
                <a href="#home" className="transition hover:text-[#D6A84F]">
                  Home
                </a>
              </li>

              <li>
                <a href="#features" className="transition hover:text-[#D6A84F]">
                  Features
                </a>
              </li>

              <li>
                <a href="#about" className="transition hover:text-[#D6A84F]">
                  About Us
                </a>
              </li>

              <li>
                <a href="/register" className="transition hover:text-[#D6A84F]">
                  Get Started
                </a>
              </li>
            </ul>
          </div>

          {/* Contact Information */}
          <div>
            <h3 className="mb-5 text-sm font-semibold text-[#D6A84F]">
              Contact Us
            </h3>

            <ul className="space-y-4 text-sm text-purple-200">
              <li className="flex items-center gap-3">
                <Phone size={17} className="shrink-0 text-[#D6A84F]" />
                <a href="tel:+254700000000" className="transition hover:text-white">
                  +254 700 000 000
                </a>
              </li>

              <li className="flex items-center gap-3">
                <Mail size={17} className="shrink-0 text-[#D6A84F]" />
                <a
                  href="mailto:info@havensbeautyhub.com"
                  className="break-all transition hover:text-white"
                >
                  info@havensbeautyhub.com
                </a>
              </li>

              <li className="flex items-center gap-3">
                <MapPin size={17} className="shrink-0 text-[#D6A84F]" />
                <span>Kenya</span>
              </li>
            </ul>
          </div>

          {/* Social Media */}
          <div>
            <h3 className="mb-5 text-sm font-semibold text-[#D6A84F]">
              Follow Us
            </h3>

            <p className="mb-5 text-sm leading-6 text-purple-200">
              Stay connected with Havens Beauty Hub for updates and news.
            </p>

            <div className="flex flex-wrap gap-3">
              <a
                href="#"
                className="rounded-lg bg-white/10 px-4 py-3 text-sm transition hover:bg-[#D6A84F] hover:text-[#32104F]"
              >
                Facebook
              </a>

              <a
                href="#"
                className="rounded-lg bg-white/10 px-4 py-3 text-sm transition hover:bg-[#D6A84F] hover:text-[#32104F]"
              >
                Instagram
              </a>
            </div>
          </div>

        </div>

        {/* Copyright Section */}
        <div className=" items-center  py-6 text-center">
          <p className="text-xs text-purple-200">
            © {new Date().getFullYear()} Havens Beauty Hub. All rights reserved.
          </p>
        </div>

      </div>
    </footer>
  );
}

export default Footer;
