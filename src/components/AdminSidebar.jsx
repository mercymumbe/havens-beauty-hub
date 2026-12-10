
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";

import {
  LayoutDashboard,
  Package,
  ClipboardList,
  ShoppingCart,
  ShoppingBag,
  Truck,
  FileBarChart,
  Receipt,
  Users,
  Settings,
  UserRound,
  Menu,
  X,
  LogOut,
} from "lucide-react";

const menuItems = [
  {
    name: "Dashboard",
    path: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Suppliers",
    path: "/admin/suppliers",
    icon: Truck,
  },
  {
    name: "Purchases",
    path: "/admin/purchases",
    icon: ShoppingBag,
  },
  {
    name: "Products",
    path: "/admin/products",
    icon: Package,
  },
  {
    name: "Stock Movements",
    path: "/admin/stock-movements",
    icon: ClipboardList,
  },
  {
    name: "Sales",
    path: "/admin/sales",
    icon: ShoppingCart,
  },
  {
    name: "Expenses",
    path: "/admin/expenses",
    icon: Receipt,
  },
  {
    name: "Reports",
    path: "/admin/reports",
    icon: FileBarChart,
  },
  {
    name: "Staff Management",
    path: "/admin/staff-management",
    icon: Users,
  },
  {
    name: "Settings",
    path: "/admin/settings",
    icon: Settings,
  },
  {
    name: "Profile",
    path: "/admin/profile",
    icon: UserRound,
  },
];

function AdminSidebar({ currentUser, onNavigate }) {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const adminName =
    currentUser?.fullName ||
    currentUser?.name ||
    currentUser?.displayName ||
    "Administrator";

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleNavigation = () => {
    setIsOpen(false);
    onNavigate?.();
  };

  return (
    <>
      {/* Mobile and Tablet Menu Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? "Close sidebar" : "Open sidebar"}
        aria-expanded={isOpen}
        className="fixed left-4 top-4 z-[60] flex h-10 w-10 items-center justify-center rounded-lg bg-[#321047] text-white shadow-lg hover:bg-[#7135A0] lg:hidden"
      >
        {isOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Mobile and Tablet Overlay */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50
          flex h-screen w-[260px] shrink-0 flex-col
          bg-[#321047] text-white shadow-xl
          lg:z-30 lg:w-[245px] lg:shadow-none
          ${
            isOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          }
        `}
      >
        {/* Branding */}
        <div className="flex h-[70px] shrink-0 items-center justify-between border-b border-white/10 px-5">
          <h2 className="text-base font-bold tracking-wide">
            HAVENS{" "}
            <span className="text-[#D6A84F]">
              BEAUTY HUB
            </span>
          </h2>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-2 text-purple-200 hover:bg-white/10 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="sidebar-navigation flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-5">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/admin/dashboard"}
                onClick={handleNavigation}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-3 text-[13px] transition-colors duration-150 ${
                    isActive
                      ? "bg-[#7135A0] font-semibold text-white shadow-sm"
                      : "text-purple-200 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon size={18} className="shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Admin Profile */}
        <div className="shrink-0 border-t border-white/10 p-4">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9C46A] text-sm font-bold text-[#321047]">
              {adminName.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {adminName}
              </p>

              <p className="text-xs text-purple-300">
                Administrator
              </p>
            </div>
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-purple-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut size={18} />
            <span>Log Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
