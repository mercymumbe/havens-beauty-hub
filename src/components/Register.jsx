
import { useState } from "react";
import { Sparkles, User, Mail, Lock, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { registerStaff } from "../firebase";

function Register() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Handle Staff Registration
  const handleRegister = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    // Validate full name
    if (!trimmedName) {
      setError("Please enter your full name.");
      return;
    }

    // Validate email
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    // Validate password
    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    // Confirm password
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      // Register staff through Firebase Cloud Function.
      // Role and status are assigned securely by the backend.
      await registerStaff({
        fullName: trimmedName,
        email: trimmedEmail,
        password
      });

      setSuccess(
        "Registration submitted successfully! Your account is awaiting manager approval."
      );

      // Clear form after successful registration
      setFullName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");

    } catch (err) {
      console.error("Registration error:", err);

      if (err.code === "functions/already-exists") {
        setError("This email address is already registered.");
      } else if (err.code === "functions/invalid-argument") {
        setError("Please check your registration details.");
      } else if (err.code === "functions/resource-exhausted") {
        setError("Too many registration attempts. Please try again later.");
      } else if (err.code === "auth/email-already-in-use") {
        setError("This email address is already registered.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else {
        setError(
          err.message || "Registration failed. Please try again."
        );
      }

    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF7FC] px-5 py-10">

      <section className="mx-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-xl">

        {/* Branding Section */}
        <div className="bg-[#32104F] p-8 text-center text-white sm:p-10">

          <div className="mb-5">
            <Sparkles size={32} className="mx-auto text-[#D6A84F]" />
          </div>

          <h1 className="text-xl font-bold tracking-wide">
            HAVENS BEAUTY HUB
          </h1>

        </div>

        {/* Registration Form */}
        <div className="p-7 sm:p-10">

          <h2 className="text-2xl font-bold text-[#32104F]">
            Create Account
          </h2>

          {/* Error Message */}
          {error && (
            <div className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="mt-5 rounded-lg bg-green-50 p-3 text-sm text-green-700">
              {success}
            </div>
          )}

          <form onSubmit={handleRegister} className="mt-7 space-y-5">

            {/* Full Name */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[#32104F]">
                Full Name
              </label>

              <div className="rounded-lg border border-purple-100 px-4 py-3 focus-within:border-[#6D28A8]">
                <User size={18} className="mb-2 text-[#A855C9]" />

                <input
                  type="text"
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  autoComplete="name"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[#32104F]">
                Email Address
              </label>

              <div className="rounded-lg border border-purple-100 px-4 py-3 focus-within:border-[#6D28A8]">
                <Mail size={18} className="mb-2 text-[#A855C9]" />

                <input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[#32104F]">
                Password
              </label>

              <div className="rounded-lg border border-purple-100 px-4 py-3 focus-within:border-[#6D28A8]">
                <Lock size={18} className="mb-2 text-[#A855C9]" />

                <input
                  type="password"
                  placeholder="Create a password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[#32104F]">
                Confirm Password
              </label>

              <div className="rounded-lg border border-purple-100 px-4 py-3 focus-within:border-[#6D28A8]">
                <Lock size={18} className="mb-2 text-[#A855C9]" />

                <input
                  type="password"
                  placeholder="Confirm your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            </div>

            {/* Register Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#6D28A8] py-3 text-sm font-semibold text-white transition hover:bg-[#32104F] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Creating Account..." : "Create Account"}

              {!loading && (
                <ArrowRight size={18} className="ml-2 inline" />
              )}
            </button>

          </form>

          {/* Login Link */}
          <p className="mt-7 text-center text-sm text-gray-500">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-semibold text-[#6D28A8] hover:text-[#32104F]"
            >
              Login
            </Link>
          </p>

        </div>
      </section>
    </main>
  );
}

export default Register;
