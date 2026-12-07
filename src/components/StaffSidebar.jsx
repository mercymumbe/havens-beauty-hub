
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";

import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  UserRound,
  Settings,
  CalendarDays,
  Menu,
  X,
} from "lucide-react";

const StaffSidebar = () => {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const menuItems = [
    {
      name: "Staff Dashboard",
      path: "/staff/dashboard",
      icon: LayoutDashboard,
    },
     {
      name: "Products",
      path: "/staff/products",
      icon: Package,
    },
     {
      name: "Sales",
      path: "/staff/sales",
      icon: ShoppingCart,
    },

    {
      name: "Daily Sales",
      path: "/staff/daily-sales",
      icon: CalendarDays,
    },
   
   
    {
      name: "Profile",
      path: "/staff/profile",
      icon: UserRound,
    },
    {
      name: "Settings",
      path: "/staff/settings",
      icon: Settings,
    },
  ];

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout error:", error);
      alert("Unable to log out. Please try again.");
    }
  };

  const closeSidebar = () => setMobileOpen(false);

  return (
    <>
      {/* Mobile menu button */}
      <header className="fixed left-0 top-0 z-40 flex h-16 w-full items-center justify-end bg-[#321047] px-4 shadow-md lg:hidden">
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-white transition hover:bg-white/10"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X size={25} /> : <Menu size={25} />}
        </button>
      </header>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={closeSidebar}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed left-0 top-0 z-50 flex h-screen w-64 flex-col
          bg-[#321047] text-white shadow-xl
          transition-transform duration-300 ease-in-out
          lg:translate-x-0
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Mobile close button */}
        <div className="flex justify-end p-3 lg:hidden">
          <button
            onClick={closeSidebar}
            className="rounded-lg p-2 text-white hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X size={22} />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-2 overflow-y-auto px-4 py-6">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end
                onClick={closeSidebar}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-[#7135A0] text-white shadow-md"
                      : "text-purple-100 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon size={20} />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Logout button */}
        
        <div className="border-t border-white/10 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-purple-100 transition hover:bg-red-500/20 hover:text-white"
          >
           
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default StaffSidebar;
