
import { Outlet } from "react-router-dom";
import AdminSidebar from "../components/AdminSidebar";

function AdminLayout() {
  return (
    <div className="flex min-h-screen w-full min-w-0 overflow-x-hidden bg-gray-50">

      {/* Admin Sidebar */}
      <AdminSidebar />

      {/* Main Content */}
      <main className="min-h-screen min-w-0 w-full flex-1 overflow-x-hidden">
        <div className="w-full min-w-0">
          <Outlet />
        </div>
      </main>

    </div>
  );
}

export default AdminLayout;
