
import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../../firebase";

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
  UserCheck,
  Settings,
  UserRound,
  LogOut,
} from "lucide-react";

const menuItems = [
  {
    name: "Dashboard",
    path: "/manager/dashboard",
    icon: LayoutDashboard,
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
    name: "Purchases",
    path: "/manager/purchases",
    icon: ShoppingBag,
  },
  {
    name: "Suppliers",
    path: "/manager/suppliers",
    icon: Truck,
  },
  {
    name: "Reports",
    path: "/manager/reports",
    icon: FileBarChart,
  },
  {
    name: "Staff Management",
    path: "/manager/staff",
    icon: Users,
  },
  {
    name: "Account Approvals",
    path: "/manager/approvals",
    icon: UserCheck,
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

  return (
    <aside className="flex h-full w-[245px] flex-col bg-[#321047] text-white">

      {/* Branding */}
      <div className="flex h-[65px] shrink-0 items-center gap-2 border-b border-white/10 px-5">
        <Sparkles className="h-6 w-6 text-[#E9C46A]" />

        <span className="text-sm font-bold">
          Havens Beauty Hub
        </span>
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
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-purple-200 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut size={17} />
          Sign Out
        </button>
      </div>

    </aside>
  );
}

export default ManagerSidebar;
