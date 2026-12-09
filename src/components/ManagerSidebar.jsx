
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";

import {
  LayoutDashboard,
  Package,
  ClipboardList,
  ShoppingCart,
  ChartNoAxesCombined,
  ShoppingBag,
  Truck,
  UserRound,
  Menu,
  X,
  LogOut,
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
    name: "Sales",
    path: "/manager/sales",
    icon: ShoppingCart,
  },
  {
    name: "Stock Movements",
    path: "/manager/stock-movements",
    icon: ClipboardList,
  },
  {
    name: "Profit Analysis",
    path: "/manager/profit-analysis",
    icon: ChartNoAxesCombined,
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

  const closeSidebar = () => {
    setMobileOpen(false);

    if (onNavigate) {
      onNavigate();
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <>
      {/* =====================================
          MOBILE AND TABLET HEADER
      ===================================== */}

      <header className="fixed left-0 top-0 z-40 flex h-16 w-full items-center justify-between bg-[#321047] px-4 shadow-md lg:hidden">

        {/* Brand */}
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-wide text-white">
            HAVENS{" "}
            <span className="text-[#D6A84F]">
              BEAUTY HUB
            </span>
          </h2>

          <p className="text-[9px] tracking-[2px] text-purple-200">
            MANAGER WORKSPACE
          </p>
        </div>

        {/* Menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-white transition hover:bg-white/10"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? (
            <X size={25} />
          ) : (
            <Menu size={25} />
          )}
        </button>
      </header>

      {/* =====================================
          MOBILE OVERLAY
      ===================================== */}

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] lg:hidden"
          onClick={closeSidebar}
        />
      )}

      {/* =====================================
          SIDEBAR
      ===================================== */}

      <aside
         className={`
    fixed left-0 top-0 z-50
    flex h-screen w-[245px] flex-col
    bg-[#321047] text-white shadow-xl
    ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
    lg:translate-x-0
  `}
      >

        {/* =====================================
            BRANDING
        ===================================== */}

        <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-5">

          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-wide">
              HAVENS{" "}
              <span className="text-[#D6A84F]">
                BEAUTY HUB
              </span>
            </h2>
          </div>

          {/* Close button on mobile/tablet */}
          <button
            type="button"
            onClick={closeSidebar}
            className="rounded-lg p-2 text-purple-200 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={21} />
          </button>
        </div>

        {/* =====================================
            NAVIGATION
        ===================================== */}

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">


          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/manager/dashboard"}
                onClick={closeSidebar}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-3 text-[13px] transition-all duration-200 ${
                    isActive
                      ? "bg-[#7135A0] font-semibold text-white shadow-md"
                      : "text-purple-200 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </NavLink>
            );
          })}

        </nav>

        {/* =====================================
            MANAGER PROFILE AND LOGOUT
        ===================================== */}

        <div className="shrink-0 border-t border-white/10 p-4">

          <div className="mb-4 flex items-center gap-3">

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9C46A] text-sm font-bold text-[#321047]">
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
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-purple-200 transition hover:bg-white/10 hover:text-white"
          >
            Log Out
          </button>

        </div>

      </aside>
    </>
  );
}

export default ManagerSidebar;
