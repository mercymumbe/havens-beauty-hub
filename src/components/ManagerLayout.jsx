
import { Outlet, useLocation } from "react-router-dom";
import { Bell, Search, UserCircle } from "lucide-react";

import ManagerSidebar from "../components/ManagerSidebar";

function ManagerLayout({ currentUser }) {
  const location = useLocation();

  const pageTitles = {
    "/manager/dashboard": "Dashboard",
    "/manager/products": "Products",
    "/manager/sales": "Sales",
    "/manager/purchases": "Purchases",
    "/manager/suppliers": "Suppliers",
    "/manager/inventory": "Inventory",
    "/manager/staff": "Staff Management",
    "/manager/reports": "Reports",
    "/manager/settings": "Settings",
  };

  const pageTitle =
    pageTitles[location.pathname] || "Manager Portal";

  return (
    <div className="flex min-h-screen bg-[#FAF7FC]">

      {/* Manager Sidebar */}
      <ManagerSidebar currentUser={currentUser} />

      {/* Main Dashboard Area */}
      <div className="flex min-w-0 flex-1 flex-col">

        {/* Top Header */}
        <header className="flex h-20 items-center justify-between border-b border-purple-100 bg-white px-6 md:px-8">

          {/* Page Title */}
          <div>
            <h1 className="text-xl font-bold text-[#32104F]">
              {pageTitle}
            </h1>

            <p className="mt-1 text-xs text-gray-400">
              Havens Beauty Hub Management Portal
            </p>
          </div>

          {/* Header Actions */}
          <div className="flex items-center gap-5">

            <button
              type="button"
              aria-label="Search"
              className="text-gray-500 hover:text-[#6D28A8]"
            >
              <Search size={20} />
            </button>

            <button
              type="button"
              aria-label="Notifications"
              className="relative text-gray-500 hover:text-[#6D28A8]"
            >
              <Bell size={20} />
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-purple-600"></span>
            </button>

            {/* Manager Profile */}
            <div className="flex items-center gap-3 border-l border-purple-100 pl-5">

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-100 text-[#6D28A8]">
                <UserCircle size={25} />
              </div>

              <div className="hidden sm:block">
                <p className="text-sm font-semibold text-[#32104F]">
                  {currentUser?.fullName ||
                    currentUser?.displayName ||
                    "Manager"}
                </p>

                <p className="text-xs text-gray-400">
                  Manager
                </p>
              </div>

            </div>
          </div>
        </header>

        {/* Dynamic Page Content */}
        <main className="flex-1 p-5 md:p-8">
          <Outlet />
        </main>

      </div>
    </div>
  );
}

export default ManagerLayout;
