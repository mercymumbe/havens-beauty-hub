
import { Outlet } from "react-router-dom";
import AdminSidebar from "../components/AdminSidebar";
import AIChatWidget from "../components/AIChatWidget";

function AdminLayout() {
  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-gray-50">

      {/* Admin Sidebar */}
      <AdminSidebar />

      {/* Main Content */}
      <main className="min-h-screen min-w-0 w-full overflow-x-hidden lg:pl-[245px]">
        <div className="w-full min-w-0">
          <Outlet />
        </div>
      </main>

      {/* Floating AI Assistant */}
      <AIChatWidget />

    </div>
  );
}

export default AdminLayout;
