
import { useState } from "react";
import { loginUser } from "../firebase";
import { useNavigate, Link } from "react-router-dom";

import {
  Sparkles,
  Mail,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
} from "lucide-react";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // ==========================================
  // HANDLE LOGIN
  // ==========================================

  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");

    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      // Authenticate user and retrieve Firestore profile
      const user = await loginUser(trimmedEmail, password);

      // Redirect according to the user's role
      if (user.role === "manager") {
        navigate("/manager/dashboard", {
          replace: true,
        });
      } else if (user.role === "staff") {
        navigate("/staff/dashboard", {
          replace: true,
        });
      } else {
        setError(
          "Your account does not have a valid role. Please contact your manager."
        );
      }

    } catch (err) {
      console.error("Login error:", err);

      // Firebase Authentication errors
      if (
        [
          "auth/invalid-credential",
          "auth/wrong-password",
          "auth/user-not-found",
          "auth/invalid-login-credentials",
        ].includes(err.code)
      ) {
        setError("Incorrect email or password.");

      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");

      } else if (err.code === "auth/too-many-requests") {
        setError(
          "Too many login attempts. Please try again later."
        );

      } else if (err.code === "auth/network-request-failed") {
        setError(
          "Network error. Please check your internet connection."
        );

      // Firestore profile errors
      } else if (err.message === "User profile not found.") {
        setError(
          "Your account profile has not been set up. Please contact your manager."
        );

      } else if (err.message === "Invalid user role.") {
        setError(
          "Your account role is invalid. Please contact your manager."
        );

      } else if (
        err.message ===
        "Your account is awaiting manager approval."
      ) {
        setError(
          "Your account is awaiting manager approval."
        );

      } else if (
        err.message ===
        "Your account registration was rejected."
      ) {
        setError(
          "Your registration was rejected. Please contact your manager."
        );

      } else if (
        err.message === "Your account is not active."
      ) {
        setError(
          "Your account is inactive. Please contact your manager."
        );

      } else if (
        err.message ===
        "Your account has not been assigned to a business."
      ) {
        setError(
          "Your account has not been assigned to a business. Please contact your manager."
        );

      } else {
        setError(
          err.message || "Login failed. Please try again."
        );
      }

    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // LOGIN PAGE
  // ==========================================

  return (
    <main className="min-h-screen bg-[#FAF7FC] px-5 py-12">

      {/* Logo */}
      <div className="mx-auto mb-10 max-w-md text-center">
        <Link to="/" className="inline-block">
          <div className="mb-3 inline-block rounded-xl bg-[#32104F] p-3 text-[#D6A84F]">
            <Sparkles size={30} />
          </div>

          <h1 className="text-xl font-bold tracking-wide text-[#32104F]">
            HAVENS BEAUTY HUB
          </h1>
        </Link>
      </div>

      {/* Login Card */}
      <section className="mx-auto max-w-md rounded-2xl border border-purple-100 bg-white p-7 shadow-lg sm:p-10">

        <div className="text-center">
          <h2 className="text-sm font-semibold text-[#D6A84F]">
            STAFF AND MANAGEMENT PORTAL
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Login to access your inventory dashboard.
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div
            role="alert"
            className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-600"
          >
            {error}
          </div>
        )}

        {/* Login Form */}
        <form
          onSubmit={handleLogin}
          className="mt-8 space-y-5"
        >

          {/* Email */}
          <div>
            <label className="mb-2 block text-sm font-medium text-[#32104F]">
              Email Address
            </label>

            <div className="flex items-center rounded-lg border border-purple-100 px-4 focus-within:border-[#6D28A8]">
              <Mail
                size={18}
                className="text-[#A855C9]"
              />

              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="w-full bg-transparent px-3 py-3 text-sm outline-none"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="mb-2 block text-sm font-medium text-[#32104F]">
              Password
            </label>

            <div className="flex items-center rounded-lg border border-purple-100 px-4 focus-within:border-[#6D28A8]">
              <Lock
                size={18}
                className="text-[#A855C9]"
              />

              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full bg-transparent px-3 py-3 text-sm outline-none"
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword(!showPassword)
                }
                className="text-gray-400 hover:text-[#6D28A8]"
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>
          </div>

          {/* Forgot Password */}
          <div className="text-right">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#6D28A8] hover:text-[#32104F]"
            >
              Forgot Password?
            </Link>
          </div>

          {/* Login Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#6D28A8] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#32104F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing In..." : "Login"}

            {!loading && (
              <ArrowRight
                className="ml-2 inline"
                size={18}
              />
            )}
          </button>
        </form>

        {/* Register Link */}
        <p className="mt-8 text-center text-sm text-gray-500">
          Don't have an account?{" "}
          <Link
            to="/register"
            className="font-semibold text-[#6D28A8] hover:text-[#32104F]"
          >
            Create Account
          </Link>
        </p>
      </section>
    </main>
  );
}

export default Login;
