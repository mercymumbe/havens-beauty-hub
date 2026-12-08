
import { useEffect, useState } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "./firebase";

// ==========================================
// LAYOUTS
// ==========================================

import AdminLayout from "./layouts/AdminLayout";
import ManagerLayout from "./layouts/ManagerLayout";
import StaffLayout from "./layouts/StaffLayout";

// ==========================================
// PUBLIC PAGES
// ==========================================

import LandingPage from "./pages/LandingPage";
import Login from "./components/Login";
import Register from "./components/Register";

// ==========================================
// DASHBOARDS
// ==========================================

import AdminDashboard from "./pages/AdminDashboard";
import ManagerDashboard from "./pages/ManagerDashboard";

// ==========================================
// SHARED PAGES
// ==========================================

import Products from "./pages/Products";
import StockMovements from "./pages/StockMovements";
import Sales from "./pages/Sales";
import DailySales from "./pages/DailySales";
import ProfitAnalysis from "./pages/ProfitAnalysis";
import Settings from "./pages/Settings";
import Purchases from "./pages/Purchases";
import Suppliers from "./pages/Suppliers";
import StaffManagement from "./pages/StaffManagement";

// ==========================================
// STAFF DASHBOARD
// ==========================================

const StaffDashboard = () => {
  return (
    <main className="min-h-screen bg-[#FAF7FC] p-4 sm:p-6">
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
// PROFILE PLACEHOLDER
// ==========================================

const Profile = () => {
  return (
    <main className="min-h-screen bg-[#FAF7FC] p-4 sm:p-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-[#32104F]">
          My Profile
        </h1>

        <p className="mt-2 text-gray-500">
          Your account information will appear here.
        </p>
      </div>
    </main>
  );
};

// ==========================================
// LOADING SCREEN
// ==========================================

const LoadingScreen = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF7FC] px-4">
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
  if (user?.role === "admin") {
    return "/admin/dashboard";
  }

  if (user?.role === "manager") {
    return "/manager/dashboard";
  }

  if (user?.role === "staff") {
    return "/staff/dashboard";
  }

  return "/login";
};

// ==========================================
// PUBLIC ROUTE PROTECTION
// ==========================================

const PublicRoute = ({ currentUser, loading }) => {
  if (loading) {
    return <LoadingScreen />;
  }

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

const RoleRoute = ({
  currentUser,
  loading,
  allowedRole,
}) => {
  if (loading) {
    return <LoadingScreen />;
  }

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
          // Get latest Firebase custom claims.
          const tokenResult =
            await firebaseUser.getIdTokenResult(true);

          // Fetch Firestore user profile.
          const snapshot = await getDoc(
            doc(db, "users", firebaseUser.uid)
          );

          if (
            !isMounted ||
            auth.currentUser?.uid !== firebaseUser.uid
          ) {
            return;
          }

          if (!snapshot.exists()) {
            throw new Error(
              "Account profile not found. Please contact your administrator."
            );
          }

          const profile = snapshot.data();

          // Validate account role.
          const validRole = [
            "admin",
            "manager",
            "staff",
          ].includes(profile.role);

          if (!validRole || profile.active !== true) {
            await signOut(auth);

            if (isMounted) {
              setCurrentUser(null);
              setLoading(false);
            }

            return;
          }

          // Verify trusted Firebase custom claims.
          const claimsValid =
            tokenResult.claims.role === profile.role &&
            tokenResult.claims.businessId === profile.businessId;

          if (!claimsValid) {
            await signOut(auth);

            if (isMounted) {
              setCurrentUser(null);
              setLoading(false);
              setAuthError(
                "Your account permissions could not be verified. Please contact the administrator."
              );
            }

            return;
          }

          // Save authenticated user.
          setCurrentUser({
            id: firebaseUser.uid,
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            ...profile,
          });

          setLoading(false);

        } catch (error) {
          console.error(
            "Authentication verification error:",
            error
          );

          if (isMounted) {
            setCurrentUser(null);
            setAuthError(
              error.message ||
                "Unable to verify your account. Please check your connection."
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
  // AUTHENTICATION ERROR
  // ==========================================

  if (authError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FAF7FC] px-5">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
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

          <button
            onClick={async () => {
              await signOut(auth);
              setAuthError("");
              setCurrentUser(null);
            }}
            className="mt-3 block w-full text-sm font-medium text-gray-500 hover:text-[#6D28A8]"
          >
            Sign Out
          </button>
        </div>
      </main>
    );
  }

  // ==========================================
  // ROUTES
  // ==========================================

  return (
    <BrowserRouter>
      <Routes>

        {/* ==================================
            PUBLIC ROUTES
        ================================== */}

        <Route
          path="/"
          element={
            loading ? (
              <LoadingScreen />
            ) : (
              <LandingPage />
            )
          }
        />

        <Route
          element={
            <PublicRoute
              currentUser={currentUser}
              loading={loading}
            />
          }
        >
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* ==================================
            ADMIN ROUTES
        ================================== */}

        <Route
          element={
            <RoleRoute
              currentUser={currentUser}
              loading={loading}
              allowedRole="admin"
            />
          }
        >
          <Route element={<AdminLayout />}>
            <Route
              path="/admin/dashboard"
              element={<AdminDashboard />}
            />

            <Route
              path="/admin/products"
              element={<Products />}
            />

            <Route
              path="/admin/stock-movements"
              element={<StockMovements />}
            />

            <Route
              path="/admin/sales"
              element={<Sales />}
            />

            <Route
              path="/admin/daily-sales"
              element={<DailySales />}
            />

            <Route
              path="/admin/profit-analysis"
              element={<ProfitAnalysis />}
            />

            <Route
              path="/admin/purchases"
              element={<Purchases />}
            />

            <Route
              path="/admin/suppliers"
              element={<Suppliers />}
            />

            <Route
              path="/admin/staff-management"
              element={<StaffManagement />}
            />

            <Route
              path="/admin/settings"
              element={<Settings />}
            />

            <Route
              path="/admin/profile"
              element={<Profile />}
            />
          </Route>
        </Route>

        {/* ==================================
            MANAGER ROUTES
        ================================== */}

        <Route
          element={
            <RoleRoute
              currentUser={currentUser}
              loading={loading}
              allowedRole="manager"
            />
          }
        >
          <Route element={<ManagerLayout />}>
            <Route
              path="/manager/dashboard"
              element={<ManagerDashboard />}
            />

            <Route
              path="/manager/products"
              element={<Products />}
            />

            <Route
              path="/manager/stock-movements"
              element={<StockMovements />}
            />

            <Route
              path="/manager/sales"
              element={<Sales />}
            />

            <Route
              path="/manager/daily-sales"
              element={<DailySales />}
            />

            <Route
              path="/manager/profit-analysis"
              element={<ProfitAnalysis />}
            />

            <Route
              path="/manager/purchases"
              element={<Purchases />}
            />

            <Route
              path="/manager/suppliers"
              element={<Suppliers />}
            />

            <Route
              path="/manager/staff-management"
              element={<StaffManagement />}
            />

            <Route
              path="/manager/settings"
              element={<Settings />}
            />

            <Route
              path="/manager/profile"
              element={<Profile />}
            />
          </Route>
        </Route>

        {/* ==================================
            STAFF ROUTES
        ================================== */}

        <Route
          element={
            <RoleRoute
              currentUser={currentUser}
              loading={loading}
              allowedRole="staff"
            />
          }
        >
          <Route element={<StaffLayout />}>
            <Route
              path="/staff/dashboard"
              element={<StaffDashboard />}
            />

            <Route
              path="/staff/products"
              element={<Products />}
            />

            <Route
              path="/staff/sales"
              element={<Sales />}
            />

            <Route
              path="/staff/daily-sales"
              element={<DailySales />}
            />

            <Route
              path="/staff/profile"
              element={<Profile />}
            />
          </Route>
        </Route>

        {/* ==================================
            DASHBOARD REDIRECTION
        ================================== */}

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
              <Navigate to="/login" replace />
            )
          }
        />

        {/* ==================================
            ROLE ROOT REDIRECTION
        ================================== */}

        <Route
          path="/admin"
          element={
            <Navigate
              to="/admin/dashboard"
              replace
            />
          }
        />

        <Route
          path="/manager"
          element={
            <Navigate
              to="/manager/dashboard"
              replace
            />
          }
        />

        <Route
          path="/staff"
          element={
            <Navigate
              to="/staff/dashboard"
              replace
            />
          }
        />

        {/* ==================================
            UNKNOWN ROUTES
        ================================== */}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
};

export default App;
