
import { Outlet } from "react-router-dom";
import ManagerSidebar from "../components/ManagerSidebar";
import AIChatWidget from "../components/AIChatWidget";

function ManagerLayout() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      {/* Manager Sidebar */}
      <ManagerSidebar />

      {/* Main Content */}
      <main className="min-h-screen min-w-0 w-full pt-16 lg:ml-[245px] lg:w-[calc(100%-245px)] lg:pt-0">
        <Outlet />
      </main>

      {/* Floating AI Assistant */}
      <AIChatWidget />
    </div>
  );
}

export default ManagerLayout;
