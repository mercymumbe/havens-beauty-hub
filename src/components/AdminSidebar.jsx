;
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  ShoppingCart,
  CalendarDays,
  TrendingUp,
  ShoppingBag,
  Truck,
  FileText,
  Settings,
  Users,
  UserCircle,
  LogOut,
  Store,
  X,
} from "lucide-react";

import { logout } from "../firebase";

function AdminSidebar() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
      alert("Unable to log out. Please try again.");
    }
  };

  const menuItems = [
    {
      name: "Dashboard",
      path: "/admin/dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "Products",
      path: "/admin/products",
      icon: Package,
    },
    {
      name: "Stock Movements",
      path: "/admin/stock-movements",
      icon: ArrowLeftRight,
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
      icon: TrendingUp,
    },
    {
      name: "Purchases",
      path: "/admin/purchases",
      icon: ShoppingBag,
    },
    {
      name: "Suppliers",
      path: "/admin/suppliers",
      icon: Truck,
    },
    {
      name: "Reports",
      path: "/admin/reports",
      icon: FileText,
    },
    {
      name: "Staff Management",
      path: "/admin/staff",
      icon: Users,
    },
    {
      name: "Settings",
      path: "/admin/settings",
      icon: Settings,
    },
    {
      name: "My Profile",
      path: "/admin/profile",
      icon: UserCircle,
    },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 min-h-screen bg-white border-r border-gray-200 shrink-0">
      {/* Brand */}
      <div className="flex items-center gap-3 px-6 py-6 border-b border-gray-100">
        <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-purple-100 text-purple-700">
          <Store size={23} />
        </div>

        <div>
          <h2 className="font-bold text-gray-900 text-lg">
            Havens Beauty Hub
          </h2>
          <p className="text-xs text-gray-500">Admin Panel</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-5 space-y-1 overflow-y-auto">
        <p className="px-3 mb-3 text-xs font-semibold tracking-wider text-gray-400 uppercase">
          Main Menu
        </p>

        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-purple-100 text-purple-700"
                    : "text-gray-600 hover:bg-gray-50 hover:text-purple-700"
                }`
              }
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="p-4 border-t border-gray-100">
        <button
          onClick={handleLogout}
          className="flex items-center w-full gap-3 px-3 py-3 text-sm font-medium text-red-600 rounded-lg hover:bg-red-50 transition-colors"
        >
          <LogOut size={19} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

export default AdminSidebar;
