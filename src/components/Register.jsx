
import { useState } from "react";
import { Link } from "react-router-dom";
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

// ==========================================
// REUSABLE INPUT FIELD
// ==========================================

function Field({ label, icon: Icon, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-[#32104F]">
        {label}
      </label>

      <div className="flex items-center rounded-lg border border-purple-100 px-4 focus-within:border-[#6D28A8]">
        <Icon size={18} className="shrink-0 text-[#A855C9]" />
        {children}
      </div>
    </div>
  );
}

const inputClass =
  "w-full min-w-0 bg-transparent px-3 py-3 text-sm outline-none";

// ==========================================
// REGISTER COMPONENT
// ==========================================

function Register() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
    role: "staff",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const set = (key) => (e) => {
    setForm((prev) => ({
      ...prev,
      [key]: e.target.value,
    }));
  };

  // ==========================================
  // HANDLE REGISTRATION
  // ==========================================

  const handleRegister = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();
    const password = form.password;
    const role = form.role;

    if (!name || !email || !password) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!["manager", "staff"].includes(role)) {
      setError("Invalid registration role.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const registeredRole = await registerUser({
        name,
        email,
        phone,
        password,
        role,
      });

      if (!["manager", "staff"].includes(registeredRole)) {
        throw new Error("Unexpected account role returned.");
      }

      // Registration successful.
      // The account remains pending until Admin approval.
      setSubmitted(true);

    } catch (err) {
      console.error("Registration error:", err);

      if (err.code === "auth/network-request-failed") {
        setError(
          "Network error. Please check your internet connection."
        );
      } else {
        setError(
          authMessage(err) ||
          err.message ||
          "Registration failed. Please try again."
        );
      }

    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // REGISTER PAGE
  // ==========================================

  return (
    <main className="min-h-screen bg-[#FAF7FC] px-4 py-8 sm:px-6 sm:py-12">

      {/* LOGO */}
      <div className="mx-auto mb-8 max-w-md text-center sm:mb-10">
        <Link to="/" className="inline-block">
          <div className="mb-3 inline-block rounded-xl bg-[#32104F] p-3 text-[#D6A84F]">
            <Sparkles size={30} />
          </div>

          <h1 className="text-xl font-bold tracking-wide text-[#32104F]">
            HAVENS BEAUTY HUB
          </h1>
        </Link>
      </div>

      {/* REGISTRATION CARD */}
      <section className="mx-auto w-full max-w-md rounded-2xl border border-purple-100 bg-white p-5 shadow-lg sm:p-8 md:p-10">

        {submitted ? (

          // ==========================================
          // REGISTRATION SUCCESS / PENDING APPROVAL
          // ==========================================

          <div className="py-6 text-center">

            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-50">
              <CheckCircle
                size={36}
                className="text-green-600"
              />
            </div>

            <h2 className="text-lg font-bold text-[#32104F]">
              REGISTRATION SUCCESSFUL
            </h2>

            <p className="mt-4 text-sm leading-6 text-gray-600">
              Your {form.role} account has been successfully
              submitted.
            </p>

            <div className="mt-6 rounded-lg border border-purple-100 bg-[#FAF7FC] p-4">
              <p className="text-sm font-semibold text-[#6D28A8]">
                Awaiting Admin Approval
              </p>

              <p className="mt-2 text-sm leading-6 text-gray-600">
                Your account is currently pending approval.
                You will be able to log in and access the system
                once an Admin approves your registration.
              </p>
            </div>

            <Link
              to="/login"
              className="mt-7 inline-flex w-full items-center justify-center rounded-lg bg-[#6D28A8] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#32104F]"
            >
              Go to Login
              <ArrowRight className="ml-2" size={18} />
            </Link>

          </div>

        ) : (

          // ==========================================
          // REGISTRATION FORM
          // ==========================================

          <>
            {/* HEADING */}
            <div className="text-center">
              <h2 className="text-sm font-semibold text-[#D6A84F]">
                CREATE YOUR ACCOUNT
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Register to access the Havens Beauty Hub inventory management system.
              </p>
            </div>

            {/* ERROR MESSAGE */}
            {error && (
              <div
                role="alert"
                className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-600"
              >
                {error}
              </div>
            )}

            {/* FORM */}
            <form onSubmit={handleRegister} className="mt-7 space-y-5">

              {/* FULL NAME */}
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

              {/* EMAIL */}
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

              {/* PHONE */}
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

              {/* ACCOUNT ROLE */}
              <div>
                <label className="mb-2 block text-sm font-medium text-[#32104F]">
                  Select Account Role
                </label>

                <select
                  value={form.role}
                  onChange={set("role")}
                  required
                  className="w-full appearance-none rounded-lg border border-purple-100 bg-white px-4 py-3 text-sm text-gray-700 outline-none transition focus:border-[#6D28A8]"
                >
                  <option value="staff">Staff</option>
                  <option value="manager">Manager</option>
                </select>

                <p className="mt-2 text-xs text-gray-500">
                  {form.role === "manager"
                    ? "Manager accounts can manage business operations, inventory, purchases and reports."
                    : "Staff accounts can record sales and view permitted product and sales information."}
                </p>
              </div>

              {/* PASSWORD */}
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
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="shrink-0 text-gray-400 hover:text-[#6D28A8]"
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </Field>

              {/* CONFIRM PASSWORD */}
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

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#6D28A8] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#32104F] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  "Creating Account..."
                ) : (
                  <>
                    Create Account
                    <ArrowRight className="ml-2 inline" size={18} />
                  </>
                )}
              </button>

            </form>

            {/* LOGIN LINK */}
            <p className="mt-7 text-center text-sm text-gray-500">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-[#6D28A8] hover:text-[#32104F]"
              >
                Login
              </Link>
            </p>

            {/* ADMIN INFORMATION */}
            <div className="mt-6 border-t border-purple-50 pt-5 text-center">
              <p className="text-xs text-gray-400">
                Admin accounts are securely provisioned and cannot be created through public registration.
              </p>
            </div>
          </>
        )}

      </section>
    </main>
  );
}

export default Register;
