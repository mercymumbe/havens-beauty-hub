
import { useEffect, useState } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

// Firebase helpers
import {
  listenToAuthChanges,
  getUserProfile,
  logoutUser,
} from "./firebase";

// Public pages
import LandingPage from "./pages/LandingPage";
import Login from "./components/Login";
import Register from "./components/Register";

// Temporary dashboard placeholders
function ManagerDashboard() {
  return (
    <main className="min-h-screen bg-[#FAF7FC] p-8">
      <h1 className="text-2xl font-bold text-[#32104F]">
        Manager Dashboard
      </h1>
      <p className="mt-2 text-gray-500">
        Welcome to the Havens Beauty Hub management portal.
      </p>
    </main>
  );
}

function StaffDashboard() {
  return (
    <main className="min-h-screen bg-[#FAF7FC] p-8">
      <h1 className="text-2xl font-bold text-[#32104F]">
        Staff Dashboard
      </h1>
      <p className="mt-2 text-gray-500">
        Welcome to the Havens Beauty Hub staff portal.
      </p>
    </main>
  );
}

// Loading Screen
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

// Determine user's dashboard
const getDashboardPath = (user) => {
  if (user?.role === "manager") {
    return "/manager/dashboard";
  }

  if (user?.role === "staff") {
    return "/staff/dashboard";
  }

  return "/login";
};

// Protect public pages
function PublicRoute({ currentUser, loading }) {
  if (loading) {
    return <LoadingScreen />;
  }

  if (currentUser) {
    return <Navigate to={getDashboardPath(currentUser)} replace />;
  }

  return <Outlet />;
}

// Protect role-specific pages
function RoleRoute({ currentUser, loading, allowedRole }) {
  if (loading) {
    return <LoadingScreen />;
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.role !== allowedRole) {
    return (
      <Navigate to={getDashboardPath(currentUser)} replace />
    );
  }

  return <Outlet />;
}

// Main App
function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  // Listen to Firebase authentication changes
  useEffect(() => {
    let isMounted = true;

    const unsubscribe = listenToAuthChanges(async (firebaseUser) => {
      if (!isMounted) return;

      setLoading(true);
      setAuthError("");

      // No user is logged in
      if (!firebaseUser) {
        setCurrentUser(null);
        setLoading(false);
        return;
      }

      try {
        // Retrieve Firestore user profile
        const profile = await getUserProfile(firebaseUser.uid);

        // Validate user profile and role
        if (
          !profile ||
          !["manager", "staff"].includes(profile.role) ||
          !profile.businessId
        ) {
          await logoutUser();

          if (isMounted) {
            setCurrentUser(null);
            setLoading(false);
          }

          return;
        }

        // Save authenticated user and profile
        if (isMounted) {
          setCurrentUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            ...profile,
          });

          setLoading(false);
        }
      } catch (error) {
        console.error("Authentication error:", error);

        if (isMounted) {
          setCurrentUser(null);
          setAuthError(
            "Unable to verify your account. Please refresh the page and try again."
          );
          setLoading(false);
        }
      }
    });

    // Clean up authentication listener
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Display authentication errors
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

  return (
    <BrowserRouter>
      <Routes>

        {/* Public Landing Page */}
        <Route path="/" element={<LandingPage />} />

        {/* Public Routes */}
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
          <Route
            path="/manager/dashboard"
            element={<ManagerDashboard />}
          />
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
          <Route
            path="/staff/dashboard"
            element={<StaffDashboard />}
          />
        </Route>

        {/* General Dashboard Redirect */}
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

        {/* Unknown Routes */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
