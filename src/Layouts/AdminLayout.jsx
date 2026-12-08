
import { Outlet } from "react-router-dom";
import AdminSidebar from "../components/AdminSidebar";

function AdminLayout() {
  return (
    <div className="flex min-h-screen w-full bg-gray-50">

      {/* Admin Sidebar */}
      <AdminSidebar />

      {/* Main Content */}
      <main className="min-w-0 flex-1 w-full overflow-x-hidden">
        <Outlet />
      </main>

    </div>
  );
}

export default AdminLayout;
