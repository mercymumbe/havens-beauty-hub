
import { useEffect, useState } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

// Firebase
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase";

// Public pages
import LandingPage from "./pages/LandingPage";
import Login from "./components/Login";
import Register from "./components/Register";

// Manager layout and pages
import ManagerLayout from "./layouts/ManagerLayout";
import ManagerDashboard from "./pages/ManagerDashboard";
import Products from "./pages/Products";
import StockMovements from "./pages/StockMovements";
import Sales from "./pages/Sales";
import DailySales from "./pages/DailySales";
import ProfitAnalysis from "./pages/ProfitAnalysis";
import Settings from "./pages/Settings";
import Purchases from "./pages/Purchases";
import Suppliers from "./pages/Suppliers";
import StaffManagement from "./pages/StaffManagement";

// Staff layout (includes StaffSidebar)
import StaffLayout from "./Layouts/StaffLayout";

// ==========================================
// STAFF DASHBOARD
// ==========================================

const StaffDashboard = () => {
  return (
    <main className="min-h-screen bg-[#FAF7FC]">
      <h1 className="text-2xl font-bold text-[#32104F]">
        Staff Dashboard
      </h1>

      <p className="mt-2 text-gray-500">
        Welcome to the Havens Beauty Hub staff portal.
      </p>
    </main>
  );
};

// ==========================================
// STAFF PROFILE PLACEHOLDER
// ==========================================

const StaffProfile = () => {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold text-[#32104F]">
        My Profile
      </h1>

      <p className="mt-2 text-gray-500">
        Your staff profile information will appear here.
      </p>
    </div>
  );
};

// ==========================================
// STAFF SETTINGS PLACEHOLDER
// ==========================================

const StaffSettings = () => {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold text-[#32104F]">
        Staff Settings
      </h1>

      <p className="mt-2 text-gray-500">
        Staff account preferences and settings will appear here.
      </p>
    </div>
  );
};

// ==========================================
// LOADING SCREEN
// ==========================================

const LoadingScreen = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF7FC]">
      <div className="text-center">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-purple-200 border-t-[#6D28A8]" />

        <p className="text-sm font-medium text-[#32104F]">
          Loading your account...
        </p>
      </div>
    </div>
  );
};

// ==========================================
// DASHBOARD REDIRECTION
// ==========================================

const getDashboardPath = (user) => {
  if (user?.role === "manager") return "/manager/dashboard";

  if (user?.role === "staff") return "/staff/dashboard";

  return "/login";
};

// ==========================================
// PUBLIC ROUTE PROTECTION
// ==========================================

const PublicRoute = ({ currentUser, loading }) => {
  if (loading) return <LoadingScreen />;

  if (currentUser) {
    return (
      <Navigate
        to={getDashboardPath(currentUser)}
        replace
      />
    );
  }

  return <Outlet />;
};

// ==========================================
// ROLE-BASED ROUTE PROTECTION
// ==========================================

const RoleRoute = ({ currentUser, loading, allowedRole }) => {
  if (loading) return <LoadingScreen />;

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.role !== allowedRole) {
    return (
      <Navigate
        to={getDashboardPath(currentUser)}
        replace
      />
    );
  }

  return <Outlet />;
};

// ==========================================
// MAIN APP
// ==========================================

const App = () => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  // ==========================================
  // FIREBASE AUTHENTICATION LISTENER
  // ==========================================

  useEffect(() => {
    let isMounted = true;

    const wait = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    const fetchProfile = async (firebaseUser) => {
      for (let i = 0; i < 6; i++) {
        const snapshot = await getDoc(
          doc(db, "users", firebaseUser.uid)
        );

        if (snapshot.exists()) {
          return snapshot.data();
        }

        await wait(500);

        if (auth.currentUser?.uid !== firebaseUser.uid) {
          return null;
        }
      }

      return null;
    };

    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        if (!isMounted) return;

        setAuthError("");

        if (!firebaseUser) {
          setCurrentUser(null);
          setLoading(false);
          return;
        }

        setLoading(true);

        try {
          const profile = await fetchProfile(firebaseUser);

          if (
            !isMounted ||
            auth.currentUser?.uid !== firebaseUser.uid
          ) {
            return;
          }

          const approved =
            profile?.active === true ||
            profile?.status === "active";

          if (
            !profile ||
            !["manager", "staff"].includes(profile.role) ||
            !approved
          ) {
            await signOut(auth);

            if (isMounted) {
              setCurrentUser(null);
              setLoading(false);
            }

            return;
          }

          setCurrentUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            ...profile,
          });

          setLoading(false);
        } catch (error) {
          console.error("Authentication error:", error);

          if (isMounted) {
            setCurrentUser(null);

            setAuthError(
              "Unable to verify your account. Please check your connection and try again."
            );

            setLoading(false);
          }
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // ==========================================
  // AUTHENTICATION ERROR SCREEN
  // ==========================================

  if (authError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FAF7FC] px-5">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
          <h2 className="text-xl font-bold text-[#32104F]">
            Account Verification Failed
          </h2>

          <p className="mt-3 text-sm text-gray-500">
            {authError}
          </p>

          <button
            onClick={() => window.location.reload()}
            className="mt-6 rounded-lg bg-[#6D28A8] px-6 py-3 text-sm font-semibold text-white hover:bg-[#32104F]"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  // ==========================================
  // APPLICATION ROUTES
  // ==========================================

  return (
    <BrowserRouter>
      <Routes>

        {/* PUBLIC LANDING PAGE */}
        <Route
          path="/"
          element={<LandingPage />}
        />

        {/* PUBLIC AUTHENTICATION ROUTES */}
        <Route
          element={
            <PublicRoute
              currentUser={currentUser}
              loading={loading}
            />
          }
        >
          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/register"
            element={<Register />}
          />
        </Route>

        {/* ================================== */}
        {/* MANAGER ROUTES */}
        {/* ================================== */}

        <Route
          element={
            <RoleRoute
              currentUser={currentUser}
              loading={loading}
              allowedRole="manager"
            />
          }
        >
          <Route
            path="/manager"
            element={
              <ManagerLayout currentUser={currentUser} />
            }
          >
            <Route
              index
              element={
                <Navigate
                  to="/manager/dashboard"
                  replace
                />
              }
            />

            <Route
              path="dashboard"
              element={<ManagerDashboard />}
            />

            <Route
              path="products"
              element={<Products />}
            />

            <Route
              path="stock-movements"
              element={<StockMovements />}
            />

            <Route
              path="sales"
              element={<Sales />}
            />

            <Route
              path="daily-sales"
              element={<DailySales />}
            />

            <Route
              path="profit-analysis"
              element={<ProfitAnalysis />}
            />

            <Route
              path="purchases"
              element={<Purchases />}
            />

            <Route
              path="suppliers"
              element={<Suppliers />}
            />

            <Route
              path="staff-management"
              element={<StaffManagement />}
            />

            <Route
              path="settings"
              element={<Settings />}
            />
          </Route>
        </Route>

        {/* ================================== */}
        {/* STAFF ROUTES */}
        {/* ================================== */}

        <Route
          element={
            <RoleRoute
              currentUser={currentUser}
              loading={loading}
              allowedRole="staff"
            />
          }
        >
          <Route
            path="/staff"
            element={
              <StaffLayout currentUser={currentUser} />
            }
          >
            <Route
              index
              element={
                <Navigate
                  to="/staff/dashboard"
                  replace
                />
              }
            />

            <Route
              path="dashboard"
              element={<StaffDashboard />}
            />
            
            
            <Route
              path="products"
              element={<Products />}
            />
            
            <Route
              path="sales"
              element={<Sales />}
            />

            <Route
              path="daily-sales"
              element={<DailySales />}
            />

            


           

            <Route
              path="settings"
              element={<Settings />}
            />
          </Route>
        </Route>

        {/* ================================== */}
        {/* GENERAL DASHBOARD REDIRECT */}
        {/* ================================== */}

        <Route
          path="/dashboard"
          element={
            loading ? (
              <LoadingScreen />
            ) : currentUser ? (
              <Navigate
                to={getDashboardPath(currentUser)}
                replace
              />
            ) : (
              <Navigate
                to="/login"
                replace
              />
            )
          }
        />

        {/* UNKNOWN ROUTES */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
};

export default App;
