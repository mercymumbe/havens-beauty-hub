
import { Outlet } from "react-router-dom";
import ManagerSidebar from "../components/ManagerSidebar";

function ManagerLayout() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      <ManagerSidebar />

      <main className="min-h-screen min-w-0 w-full pt-16 lg:ml-[245px] lg:w-[calc(100%-245px)] lg:pt-0">
        <Outlet />
      </main>
    </div>
  );
}

export default ManagerLayout;
