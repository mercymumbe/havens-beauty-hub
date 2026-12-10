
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
import StaffDashboard from "./pages/StaffDashboard";

// ==========================================
// SHARED PAGES
// ==========================================

import Products from "./pages/Products";
import StockMovements from "./pages/StockMovements";
import Sales from "./pages/Sales";
import DailySales from "./pages/DailySales";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Purchases from "./pages/Purchases";
import Suppliers from "./pages/Suppliers";
import StaffManagement from "./pages/StaffManagement";
import Expenses from "./pages/Expenses";
import Profile from "./pages/Profile";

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
// ACCOUNT VALIDATION
// ==========================================

const validateUserProfile = (profile) => {
  const validRole = [
    "admin",
    "manager",
    "staff",
  ].includes(profile?.role);

  const accountActive =
    profile?.active === true &&
    profile?.status === "active";

  const correctBusiness =
    profile?.businessId === BUSINESS_ID;

  return (
    validRole &&
    accountActive &&
    correctBusiness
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

  // ==========================================
  // FIREBASE AUTHENTICATION LISTENER
  // ==========================================

  useEffect(() => {
    let isMounted = true;

    const wait = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    // Wait for the server-confirmed Firestore profile.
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

        // Check whether the user has signed out
        // or switched to another account.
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

        // No authenticated user.
        if (!firebaseUser) {
          setCurrentUser(null);
          setLoading(false);
          return;
        }

        // Prevent protected pages from rendering
        // while the new account is being verified.
        setCurrentUser(null);
        setLoading(true);

        try {
          const profile = await fetchConfirmedProfile(
            firebaseUser.uid
          );

          // Ignore outdated authentication events.
          if (
            !isMounted ||
            auth.currentUser?.uid !== firebaseUser.uid
          ) {
            return;
          }

          // Profile does not exist.
          if (!profile) {
            throw new Error(
              "Account profile not found. Please contact the administrator."
            );
          }

          // ==========================================
          // VERIFY ROLE, STATUS AND BUSINESS
          // ==========================================

          if (!validateUserProfile(profile)) {
            throw new Error(
              "Your account is not active or has invalid permissions. Please contact the administrator."
            );
          }

          // ==========================================
          // ACCOUNT VERIFIED SUCCESSFULLY
          // ==========================================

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

          // Reject invalid or disabled accounts.
          await signOut(auth).catch((signOutError) => {
            console.error(
              "Sign out error:",
              signOutError
            );
          });

          if (isMounted) {
            setCurrentUser(null);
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
              path="/admin/reports"
              element={<Reports />}
            />

            <Route
              path="/admin/expenses"
              element={<Expenses />}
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
              path="/manager/reports"
              element={<Reports />}
            />

            <Route
              path="/manager/expenses"
              element={<Expenses />}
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
