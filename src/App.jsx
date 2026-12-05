import { useEffect, useState } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

// Only `auth` and `db` are needed from your firebase.js (firebase.js stays unchanged)
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase";

// Public pages
import LandingPage from "./pages/LandingPage";
import Login from "./components/Login";
import Register from "./components/Register";

// ==========================================
// DASHBOARDS (placeholders until the real pages are wired in)
// ==========================================

function ManagerDashboard() {
  return (
    <main className="min-h-screen bg-[#FAF7FC] p-8">
      <h1 className="text-2xl font-bold text-[#32104F]">Manager Dashboard</h1>
      <p className="mt-2 text-gray-500">
        Welcome to the Havens Beauty Hub management portal.
      </p>
    </main>
  );
}

function StaffDashboard() {
  return (
    <main className="min-h-screen bg-[#FAF7FC] p-8">
      <h1 className="text-2xl font-bold text-[#32104F]">Staff Dashboard</h1>
      <p className="mt-2 text-gray-500">
        Welcome to the Havens Beauty Hub staff portal.
      </p>
    </main>
  );
}

// ==========================================
// LOADING SCREEN
// ==========================================

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF7FC]">
      <div className="text-center">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-purple-200 border-t-[#6D28A8]"></div>
        <p className="text-sm font-medium text-[#32104F]">
          Loading your account...
        </p>
      </div>
    </div>
  );
}

// ==========================================
// DASHBOARD REDIRECTION
// ==========================================

const getDashboardPath = (user) => {
  if (user?.role === "manager") return "/manager/dashboard";
  if (user?.role === "staff") return "/staff/dashboard";
  return "/login";
};

// ==========================================
// PUBLIC ROUTE PROTECTION (login / register)
// Logged-in users are sent to their own dashboard
// ==========================================

function PublicRoute({ currentUser, loading }) {
  if (loading) return <LoadingScreen />;

  if (currentUser) {
    return <Navigate to={getDashboardPath(currentUser)} replace />;
  }

  return <Outlet />;
}

// ==========================================
// ROLE-BASED ROUTE PROTECTION
// ==========================================

function RoleRoute({ currentUser, loading, allowedRole }) {
  if (loading) return <LoadingScreen />;

  if (!currentUser) return <Navigate to="/login" replace />;

  if (currentUser.role !== allowedRole) {
    return <Navigate to={getDashboardPath(currentUser)} replace />;
  }

  return <Outlet />;
}

// ==========================================
// MAIN APP
// ==========================================

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  // ==========================================
  // FIREBASE AUTHENTICATION LISTENER
  // ==========================================

  useEffect(() => {
    let isMounted = true;

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    // The profile is written just AFTER the auth account is created during
    // registration, so retry briefly instead of logging the user out at once.
    const fetchProfile = async (u) => {
      for (let i = 0; i < 6; i++) {
        const snap = await getDoc(doc(db, "users", u.uid));
        if (snap.exists()) return snap.data();
        await wait(500);
        if (auth.currentUser?.uid !== u.uid) return null; // signed out meanwhile
      }
      return null;
    };

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!isMounted) return;

      setAuthError("");

      // No authenticated user
      if (!firebaseUser) {
        setCurrentUser(null);
        setLoading(false);
        return;
      }

      try {
        const profile = await fetchProfile(firebaseUser);

        // A newer auth change (e.g. sign-out) has taken over
        if (!isMounted || auth.currentUser?.uid !== firebaseUser.uid) return;

        // Works with either field style: active: true  OR  status: "active"
        const approved = profile?.active === true || profile?.status === "active";

        if (!profile || !["manager", "staff"].includes(profile.role) || !approved) {
          await signOut(auth);
          setCurrentUser(null);
          setLoading(false);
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
    });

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

          <p className="mt-3 text-sm text-gray-500">{authError}</p>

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

        {/* Landing Page */}
        <Route path="/" element={<LandingPage />} />

        {/* Public Routes */}
        <Route
          element={
            <PublicRoute currentUser={currentUser} loading={loading} />
          }
        >
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* Manager Routes */}
        <Route
          element={
            <RoleRoute
              currentUser={currentUser}
              loading={loading}
              allowedRole="manager"
            />
          }
        >
          <Route path="/manager/dashboard" element={<ManagerDashboard />} />
        </Route>

        {/* Staff Routes */}
        <Route
          element={
            <RoleRoute
              currentUser={currentUser}
              loading={loading}
              allowedRole="staff"
            />
          }
        >
          <Route path="/staff/dashboard" element={<StaffDashboard />} />
        </Route>

        {/* General Dashboard Redirect */}
        <Route
          path="/dashboard"
          element={
            loading ? (
              <LoadingScreen />
            ) : currentUser ? (
              <Navigate to={getDashboardPath(currentUser)} replace />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* Unknown Routes */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;