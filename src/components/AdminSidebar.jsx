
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
    name: "Daily Sales",
    path: "/admin/daily-sales",
    icon: CalendarDays,
  },
  {
    name: "Profit Analysis",
    path: "/admin/profit-analysis",
    icon: ChartNoAxesCombined,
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

  return (
    <aside className="flex h-full w-[245px] shrink-0 flex-col bg-[#321047] text-white">

      {/* Branding */}
      <div className="flex h-[65px] shrink-0 items-center gap-2 border-b border-white/10 px-5">
       
<h2 className="text-base font-bold tracking-wide text-white">
            HAVENS{" "}
            <span className="text-[#D6A84F]">
              BEAUTY HUB
            </span>
          </h2>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/admin/dashboard"}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition-colors ${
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

      {/* Admin Profile */}
      <div className="shrink-0 border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-3">

          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E9C46A] text-sm font-bold text-[#321047]">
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

        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-purple-200 transition hover:bg-white/10 hover:text-white"
        >
          Log Out
        </button>
      </div>

    </aside>
  );
}

export default AdminSidebar;
