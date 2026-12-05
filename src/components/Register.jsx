import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerUser, authMessage } from "../firebase";

import {
  Sparkles,
  User,
  Mail,
  Phone,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle,
} from "lucide-react";

// Shared input wrapper so every field looks the same as the Login page
function Field({ label, icon: Icon, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-[#32104F]">
        {label}
      </label>
      <div className="flex items-center rounded-lg border border-purple-100 px-4 focus-within:border-[#6D28A8]">
        <Icon size={18} className="text-[#A855C9]" />
        {children}
      </div>
    </div>
  );
}

const inputClass = "w-full bg-transparent px-3 py-3 text-sm outline-none";

function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  // ==========================================
  // HANDLE REGISTRATION
  // First account ever registered = manager (active immediately).
  // Every later account = staff, inactive until a manager approves it.
  // ==========================================

  const handleRegister = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();

    if (!name || !email || !form.password) {
      setError("Please fill in your name, email and password.");
      return;
    }

    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const role = await registerUser({
        name,
        email,
        phone: form.phone.trim(),
        password: form.password,
      });

      if (role === "manager") {
        navigate("/manager/dashboard", { replace: true });
      } else {
        setPending(true); // staff must wait for approval
      }
    } catch (err) {
      console.error("Registration error:", err);

      if (err.code === "auth/network-request-failed") {
        setError("Network error. Please check your internet connection.");
      } else {
        setError(authMessage(err) || "Registration failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // STAFF: WAITING FOR APPROVAL SCREEN
  // ==========================================

  if (pending) {
    return (
      <main className="min-h-screen bg-[#FAF7FC] px-5 py-12">
        <section className="mx-auto max-w-md rounded-2xl border border-purple-100 bg-white p-7 text-center shadow-lg sm:p-10">
          <CheckCircle size={44} className="mx-auto text-[#D6A84F]" />

          <h2 className="mt-4 text-lg font-bold text-[#32104F]">
            Account Created
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Your account is awaiting manager approval. You will be able to log
            in once a manager activates it.
          </p>

          <Link
            to="/login"
            className="mt-8 inline-block w-full rounded-lg bg-[#6D28A8] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#32104F]"
          >
            Back to Login
          </Link>
        </section>
      </main>
    );
  }

  // ==========================================
  // REGISTER PAGE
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

      {/* Register Card */}
      <section className="mx-auto max-w-md rounded-2xl border border-purple-100 bg-white p-7 shadow-lg sm:p-10">

        <div className="text-center">
          <h2 className="text-sm font-semibold text-[#D6A84F]">
            CREATE YOUR ACCOUNT
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            The first account registered becomes the manager. Other accounts
            are staff and need manager approval before logging in.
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

        <form onSubmit={handleRegister} className="mt-8 space-y-5">

          <Field label="Full Name" icon={User}>
            <input
              type="text"
              placeholder="Enter your full name"
              value={form.name}
              onChange={set("name")}
              required
              autoComplete="name"
              className={inputClass}
            />
          </Field>

          <Field label="Email Address" icon={Mail}>
            <input
              type="email"
              placeholder="Enter your email"
              value={form.email}
              onChange={set("email")}
              required
              autoComplete="email"
              className={inputClass}
            />
          </Field>

          <Field label="Phone Number (optional)" icon={Phone}>
            <input
              type="tel"
              placeholder="Enter your phone number"
              value={form.phone}
              onChange={set("phone")}
              autoComplete="tel"
              className={inputClass}
            />
          </Field>

          <Field label="Password" icon={Lock}>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="At least 6 characters"
              value={form.password}
              onChange={set("password")}
              required
              minLength={6}
              autoComplete="new-password"
              className={inputClass}
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-gray-400 hover:text-[#6D28A8]"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </Field>

          <Field label="Confirm Password" icon={Lock}>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Re-enter your password"
              value={form.confirm}
              onChange={set("confirm")}
              required
              autoComplete="new-password"
              className={inputClass}
            />
          </Field>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#6D28A8] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#32104F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Creating Account..." : "Create Account"}

            {!loading && <ArrowRight className="ml-2 inline" size={18} />}
          </button>
        </form>

        {/* Login Link */}
        <p className="mt-8 text-center text-sm text-gray-500">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-[#6D28A8] hover:text-[#32104F]"
          >
            Login
          </Link>
        </p>
      </section>
    </main>
  );
}

export default Register;