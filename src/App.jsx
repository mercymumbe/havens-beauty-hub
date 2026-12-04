import { useEffect, useState } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation
} from "react-router-dom";

// Firebase helpers
import {
  listenToAuthChanges,
  getUserProfile,
  logoutUser
} from "./firebase";

// Public pages
import Login from "./components/Login";
import Register from "./components/Register";
import LandingPage from "./pages/LandingPage";

// Dashboard and application pages
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import StockMovements from "./pages/StockMovements";
import Sales from "./pages/Sales";
import DailySales from "./pages/DailySales";
import ProfitAnalysis from "./pages/ProfitAnalysis";
import Purchases from "./pages/Purchases";
import Suppliers from "./pages/Suppliers";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Profile from "./pages/Profile";


function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Listen for Firebase authentication changes
  useEffect(() => {
    let isMounted = true;

    const unsubscribe = listenToAuthChanges(async (user) => {
      if (!user) {
        if (isMounted) {
          setCurrentUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        // Get the user's Firestore profile
        const userProfile = await getUserProfile(user.uid);

        if (!userProfile || !["manager", "staff"].includes(userProfile.role)) {
          await logoutUser();

          if (isMounted) {
            setCurrentUser(null);
          }

          return;
        }

        if (isMounted) {
          setCurrentUser({
            uid: user.uid,
            email: user.email,
            ...userProfile
          });
        }
      } catch (error) {
        console.error("Authentication error:", error);

        if (isMounted) {
          setCurrentUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Show loading while Firebase checks authentication
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-emerald-700 font-medium">
          Checking authentication...
        </p>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>

        {/* Public Routes */}
        <Route
          path="/"
          element={
            currentUser
              ? <Navigate to="/dashboard" replace />
              : <LandingPage />
          }
        />

        <Route
          path="/login"
          element={
            currentUser
              ? <Navigate to="/dashboard" replace />
              : <Login />
          }
        />

        <Route
          path="/register"
          element={
            currentUser
              ? <Navigate to="/dashboard" replace />
              : <Register />
          }
        />

        {/* Protected Routes */}
        <Route
          element={
            <ProtectedRoute currentUser={currentUser} />
          }
        >

          {/* Pages available to both roles */}
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/stock-movements" element={<StockMovements />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/daily-sales" element={<DailySales />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/profile" element={<Profile />} />

          {/* Manager-only pages */}
          <Route
            element={
              <RoleRoute
                currentUser={currentUser}
                allowedRoles={["manager"]}
              />
            }
          >
            <Route path="/profit-analysis" element={<ProfitAnalysis />} />
            <Route path="/purchases" element={<Purchases />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/reports" element={<Reports />} />
          </Route>

        </Route>

        {/* Unknown routes */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

// Manager-only pages
import ProfitAnalysis from "./pages/ProfitAnalysis";
import Purchases from "./pages/Purchases";
import Suppliers from "./pages/Suppliers";
import Reports from "./pages/Reports";


function ProtectedRoute({ currentUser }) {
  const location = useLocation();

  if (!currentUser) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return <Outlet />;
}


function RoleRoute({ currentUser, allowedRoles }) {
  if (!currentUser || !allowedRoles.includes(currentUser.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export default App;