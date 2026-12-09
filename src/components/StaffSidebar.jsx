
import { useState, useEffect } from "react";
import {
  NavLink,
  useNavigate,
  useLocation,
} from "react-router-dom";

import { signOut } from "firebase/auth";
import { auth } from "../firebase";

import {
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

const AdminSidebar = ({ currentUser }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);

  const adminName =
    currentUser?.fullName ||
    currentUser?.name ||
    currentUser?.displayName ||
    "Administrator";

  const menuItems = [
    {
      name: "Admin Dashboard",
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

  // Close mobile sidebar after navigating to another page.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <>
      {/* Mobile Menu Header */}
      <header className="fixed left-0 top-0 z-40 flex h-16 w-full items-center justify-between bg-[#321047] px-4 shadow-md lg:hidden">

        <div>
          <h1 className="text-sm font-bold tracking-wide text-white">
            HAVENS <span className="text-[#D6A84F]">BEAUTY HUB</span>
          </h1>
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-white hover:bg-white/10"
          aria-label="Toggle navigation"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={25} /> : <Menu size={25} />}
        </button>
      </header>

      {/* Mobile Overlay */}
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
          lg:sticky lg:top-0 lg:z-auto lg:translate-x-0
          lg:shadow-none
          ${
            mobileOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          }
        `}
      >

        {/* Mobile Close Button */}
        <div className="flex justify-end p-3 lg:hidden">
          <button
            onClick={closeSidebar}
            className="rounded-lg p-2 text-white hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X size={22} />
          </button>
        </div>

        {/* Branding */}
        <div className="border-b border-white/10 px-5 py-6">
          <h2 className="text-lg font-bold tracking-wide">
            HAVENS <span className="text-[#D6A84F]">BEAUTY HUB</span>
          </h2>

          <p className="mt-1 text-xs text-purple-300">
            Administration Panel
          </p>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-2 overflow-y-auto px-4 py-6">

          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/admin/dashboard"}
                onClick={closeSidebar}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ${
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

        {/* Administrator Profile and Logout */}
        <div className="border-t border-white/10 p-4">

          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D6A84F] text-sm font-bold text-[#321047]">
              {adminName.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {adminName}
              </p>

              <p className="text-xs text-purple-300">
                Administrator
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-purple-200 hover:bg-white/10 hover:text-white"
          >
            Log Out
          </button>

        </div>
      </aside>
    </>
  );
};

export default AdminSidebar;
