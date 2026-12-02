
import React, { useState } from "react";
import { Flower2, Menu, X } from "lucide-react";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { name: "Home", href: "#home" },
    { name: "Features", href: "#features" },
    { name: "About", href: "#how-it-works" },
  ];

  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-purple-100">
      <div className="max-w-7xl mx-auto px-5 lg:px-8">

        <div className="h-20 flex items-center justify-between">

          {/* Logo */}
          <a href="#home" className="flex items-center gap-2">
           

            <span className="text-2xl font-bold text-purple-dark">
              Havens<span className="text-purple-900">Beauty Hub</span>
            </span>
          </a>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-9">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="text-sm font-medium text-gray-600 hover:text-purple-primary transition"
              >
                {link.name}
              </a>
            ))}
          </div>

          {/* Get Started */}
          <a
            href="#get-started"
            className="hidden md:block bg-purple-900 text-white px-6 py-3 rounded-lg text-sm font-semibold hover:bg-purple-700 transition"
          >
            Get Started
          </a>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden text-purple-dark"
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X size={27} /> : <Menu size={27} />}
          </button>

        </div>

        {/* Mobile Navigation */}
        {menuOpen && (
          <div className="md:hidden pb-5 flex flex-col gap-4">

            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="text-gray-600 font-medium hover:text-purple-primary"
              >
                {link.name}
              </a>
            ))}

            <a
              href="#get-started"
              onClick={() => setMenuOpen(false)}
              className="bg-purple-primary text-white text-center py-3 rounded-lg font-medium"
            >
              Get Started
            </a>

          </div>
        )}

      </div>
    </nav>
  );
}

export default Navbar;
