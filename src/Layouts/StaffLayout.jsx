
import { Outlet } from "react-router-dom";
import StaffSidebar from "../components/StaffSidebar";
import AIChatWidget from "../components/AIChatWidget";

const StaffLayout = ({ currentUser }) => {
  return (
    <div className="min-h-screen bg-gray-50">
      <StaffSidebar currentUser={currentUser} />

      {/* Main content */}
      <main className="min-h-screen pt-16 lg:ml-64 lg:pt-0">
        <div className="p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>

      {/* Floating AI Assistant */}
      <AIChatWidget />
    </div>
  );
};

export default StaffLayout;
