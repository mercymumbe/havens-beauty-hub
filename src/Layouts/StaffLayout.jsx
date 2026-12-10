
import { Outlet } from "react-router-dom";
import StaffSidebar from "../components/StaffSidebar";
import AIChatWidget from "../components/AIChatWidget";

function StaffLayout() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      {/* Staff Sidebar */}
      <StaffSidebar />

      {/* Main Content */}
      <main className="min-h-screen min-w-0 w-full pt-16 lg:ml-[245px] lg:w-[calc(100%-245px)] lg:pt-0">
        <Outlet />
      </main>

      {/* Floating AI Assistant */}
      <AIChatWidget />
    </div>
  );
}

export default StaffLayout;
