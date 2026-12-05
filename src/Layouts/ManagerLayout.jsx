import { Outlet } from "react-router-dom";
import ManagerSidebar from "../components/ManagerSidebar";

function ManagerLayout() {
  return (
    <div className="flex min-h-screen">
      <ManagerSidebar />

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}

export default ManagerLayout;