
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";

import {
  Sparkles,
  LayoutDashboard,
  Package,
  ClipboardList,
  ShoppingCart,
  CalendarDays,
  ChartNoAxesCombined,
  ShoppingBag,
  Truck,
  FileBarChart,
  Users,
  Settings,
  UserRound,
  Menu,
  X,
} from "lucide-react";

const menuItems = [
  {
    name: "Dashboard",
    path: "/manager/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Suppliers",
    path: "/manager/suppliers",
    icon: Truck,
  },
  {
    name: "Purchases",
    path: "/manager/purchases",
    icon: ShoppingBag,
  },
  {
    name: "Products",
    path: "/manager/products",
    icon: Package,
  },
  {
    name: "Stock Movements",
    path: "/manager/stock-movements",
    icon: ClipboardList,
  },
  {
    name: "Sales",
    path: "/manager/sales",
    icon: ShoppingCart,
  },
  {
    name: "Daily Sales",
    path: "/manager/daily-sales",
    icon: CalendarDays,
  },
  {
    name: "Profit Analysis",
    path: "/manager/profit-analysis",
    icon: ChartNoAxesCombined,
  },
  {
    name: "Reports",
    path: "/manager/reports",
    icon: FileBarChart,
  },
  {
    name: "Staff Management",
    path: "/manager/staff-management",
    icon: Users,
  },
  {
    name: "Settings",
    path: "/manager/settings",
    icon: Settings,
  },
  {
    name: "Profile",
    path: "/manager/profile",
    icon: UserRound,
  },
];

function ManagerSidebar({ currentUser, onNavigate }) {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const managerName =
    currentUser?.fullName ||
    currentUser?.name ||
    currentUser?.displayName ||
    "Manager";

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleNavigation = () => {
    setMobileOpen(false);

    if (onNavigate) {
      onNavigate();
    }
  };

  return (
    <>
      {/* Mobile and Tablet Top Bar */}
      <header className="fixed left-0 top-0 z-40 flex h-16 w-full items-center justify-between bg-[#321047] px-4 shadow-md lg:hidden">
        <div className="flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-[#E9C46A]" />

          <h2 className="text-sm font-bold text-white">
            Havens Beauty Hub
          </h2>
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-white hover:bg-white/10"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X size={25} /> : <Menu size={25} />}
        </button>
      </header>

      {/* Background Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen w-[245px] flex-col bg-[#321047] text-white shadow-xl lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Branding */}
        <div className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b border-white/10 px-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-[#E9C46A]" />

            <span className="text-sm font-bold">
              Havens Beauty Hub
            </span>
          </div>

          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-purple-200 hover:bg-white/10 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X size={21} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/manager/dashboard"}
                onClick={handleNavigation}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] ${
                    isActive
                      ? "bg-[#7135A0] font-semibold text-white"
                      : "text-purple-200 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon size={17} />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Manager Profile */}
        <div className="shrink-0 border-t border-white/10 p-4">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E9C46A] text-sm font-bold text-[#321047]">
              {managerName.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {managerName}
              </p>

              <p className="text-xs text-purple-300">
                Manager
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-purple-200 hover:bg-white/10 hover:text-white"
          >
            Log Out
          </button>
        </div>
      </aside>
    </>
  );
}

export default ManagerSidebar;
