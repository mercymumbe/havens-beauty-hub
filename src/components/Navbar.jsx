
import { useState } from "react";
import { Menu, X, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

function Navbar() {
  const [open, setOpen] = useState(false);

  const links = [
    { label: "Home", href: "#home" },
    { label: "Features", href: "#features" },
    { label: "About", href: "#about" },
    { label: "Contact Us", href: "#contact" },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-purple-100 bg-white/95 backdrop-blur">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">

        {/* Logo */}
        <a href="#home" className="flex items-center gap-2">
          <span className="rounded-lg bg-[#32104F] p-2 text-[#D6A84F]">
            <Sparkles size={20} />
          </span>

          <span className="text-sm font-bold tracking-wide text-[#32104F]">
            HAVENS BEAUTY HUB
          </span>
        </a>

        {/* Desktop Navigation */}
        <div className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm font-medium text-[#32104F] transition hover:text-[#A855C9]"
            >
              {link.label}
            </a>
          ))}

          {/* Staff Login */}
          <Link
            to="/login"
            className="rounded-full bg-[#6D28A8] px-6 py-3 text-xs font-semibold text-white transition hover:bg-[#32104F]"
          >
            GET STARTED
          </Link>

          {/* Manager Login */}
          <Link
            to="/login"
            className="rounded-full border border-[#6D28A8] px-6 py-3 text-xs font-semibold text-[#6D28A8] transition hover:bg-[#32104F] hover:text-white"
          >
            MANAGER LOGIN
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setOpen(!open)}
          className="text-[#32104F] md:hidden"
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? <X size={25} /> : <Menu size={25} />}
        </button>
      </nav>

      {/* Mobile Navigation */}
      {open && (
        <div className="border-t border-purple-100 bg-white px-5 py-5 md:hidden">
          <div className="flex flex-col gap-5">

            {links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className="text-sm font-medium text-[#32104F] transition hover:text-[#A855C9]"
              >
                {link.label}
              </a>
            ))}

            {/* Staff Login */}
            <Link
              to="/login"
              onClick={() => setOpen(false)}
              className="rounded-full bg-[#6D28A8] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#32104F]"
            >
              GET STARTED
            </Link>

            {/* Manager Login */}
            <Link
              to="/login"
              onClick={() => setOpen(false)}
              className="rounded-full border border-[#6D28A8] px-5 py-3 text-center text-sm font-semibold text-[#6D28A8] transition hover:bg-[#32104F] hover:text-white"
            >
              MANAGER LOGIN
            </Link>

          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
