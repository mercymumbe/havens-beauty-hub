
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

import { auth, db, BUSINESS_ID } from "./firebase";

// ==========================================
// LAYOUTS
// ==========================================

import AdminLayout from "./Layouts/AdminLayout";
import ManagerLayout from "./Layouts/ManagerLayout";
import StaffLayout from "./Layouts/StaffLayout";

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
import Profile from "./pages/Profile";

// ==========================================
// STAFF DASHBOARD
// ==========================================

const StaffDashboard = () => (
  <main className="min-h-screen bg-[#FAF7FC] p-4 sm:p-6">
    <h1 className="text-2xl font-bold text-[#32104F]">
      Staff Dashboard
    </h1>

    <p className="mt-2 text-gray-500">
      Welcome to the Havens Beauty Hub staff portal.
    </p>
  </main>
);

// ==========================================
// LOADING SCREEN
// ==========================================

const LoadingScreen = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#FAF7FC] px-4">
    <div className="text-center">
      <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-purple-200 border-t-[#6D28A8]" />

      <p className="text-sm font-medium text-[#32104F]">
        Loading your account...
      </p>
    </div>
  </div>
);

// ==========================================
// DASHBOARD REDIRECTION
// ==========================================

const getDashboardPath = (user) => {
  if (user?.role === "admin") return "/admin/dashboard";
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

    // Wait for the server-confirmed user profile.
    const fetchConfirmedProfile = async (uid) => {
      for (let attempt = 0; attempt < 10; attempt++) {
        const snapshot = await getDoc(
          doc(db, "users", uid)
        );

        if (
          snapshot.exists() &&
          !snapshot.metadata.hasPendingWrites
        ) {
          return snapshot.data();
        }

        await wait(500);

        // Check whether the user has signed out or switched accounts.
        if (auth.currentUser?.uid !== uid) {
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

        // No authenticated user.
        if (!firebaseUser) {
          setCurrentUser(null);
          setLoading(false);
          return;
        }

        try {
          const profile = await fetchConfirmedProfile(
            firebaseUser.uid
          );

          // A newer authentication event has taken over.
          if (
            !isMounted ||
            auth.currentUser?.uid !== firebaseUser.uid
          ) {
            return;
          }

          if (!profile) {
            throw new Error(
              "Account profile not found. Please check your registration or contact the administrator."
            );
          }

          const validRole = [
            "admin",
            "manager",
            "staff",
          ].includes(profile.role);

          const accountActive =
            profile.active === true &&
            profile.status === "active";

          const correctBusiness =
            profile.businessId === BUSINESS_ID;

          if (
            !validRole ||
            !accountActive ||
            !correctBusiness
          ) {
            throw new Error(
              "Your account is inactive or its permissions are invalid. Please contact your administrator."
            );
          }

          setCurrentUser({
            ...profile,
            id: firebaseUser.uid,
            uid: firebaseUser.uid,
            email: firebaseUser.email,
          });

          setLoading(false);
        } catch (error) {
          console.error(
            "Authentication verification error:",
            error
          );

          if (
            !isMounted ||
            auth.currentUser?.uid !== firebaseUser.uid
          ) {
            return;
          }

          await signOut(auth).catch(() => {});

          if (isMounted) {
            setCurrentUser(null);

            setAuthError(
              error.message ||
                "Unable to verify your account. Please try again."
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
              await signOut(auth).catch(() => {});
              setAuthError("");
              setCurrentUser(null);
            }}
            className="mt-3 block w-full text-sm font-medium text-gray-500 hover:text-[#6D28A8]"
          >
            Return to Login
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
            <Navigate to="/admin/dashboard" replace />
          }
        />

        <Route
          path="/manager"
          element={
            <Navigate to="/manager/dashboard" replace />
          }
        />

        <Route
          path="/staff"
          element={
            <Navigate to="/staff/dashboard" replace />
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
