
import { useEffect, useState } from "react";

import { onAuthStateChanged } from "firebase/auth";

import {
  doc,
  getDoc,
  updateDoc,
} from "firebase/firestore";

import { auth, db, BUSINESS_ID } from "../firebase";

import {
  User,
  Mail,
  Phone,
  Camera,
  Pencil,
  Save,
  X,
  ShieldCheck,
  CalendarDays,
  Building2,
  Loader2,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

const Profile = () => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    photoURL: "",
  });

  // ==========================================
  // LOAD PROFILE
  // ==========================================

  useEffect(() => {
    let mounted = true;

    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        if (!mounted) return;

        setLoading(true);
        setError("");

        if (!firebaseUser) {
          setUser(null);
          setProfile(null);
          setLoading(false);
          return;
        }

        try {
          const profileRef = doc(
            db,
            "users",
            firebaseUser.uid
          );

          const snapshot = await getDoc(profileRef);

          if (!snapshot.exists()) {
            throw new Error("User profile not found.");
          }

          const data = snapshot.data();

          if (
            data.businessId !== BUSINESS_ID ||
            data.active !== true ||
            data.status !== "active" ||
            !["admin", "manager", "staff"].includes(data.role)
          ) {
            throw new Error(
              "Your account is inactive or does not belong to this business."
            );
          }

          if (!mounted) return;

          setUser(firebaseUser);
          setProfile(data);

          setFormData({
            name: data.name || data.fullName || "",
            phone: data.phone || "",
            photoURL: data.photoURL || "",
          });
        } catch (err) {
          console.error("Profile error:", err);

          if (mounted) {
            setError(
              err.message || "Unable to load your profile."
            );
          }
        } finally {
          if (mounted) {
            setLoading(false);
          }
        }
      }
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // ==========================================
  // INPUT HANDLER
  // ==========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // ==========================================
  // SAVE PROFILE
  // ==========================================

  const handleSave = async (e) => {
    e.preventDefault();

    if (!user || !profile) return;

    setError("");
    setSuccess("");

    const name = formData.name.trim();
    const phone = formData.phone.trim();
    const photoURL = formData.photoURL.trim();

    if (!name) {
      setError("Please enter your full name.");
      return;
    }

    if (
      photoURL &&
      !/^https?:\/\/\S+$/i.test(photoURL)
    ) {
      setError("Please enter a valid photo URL.");
      return;
    }

    try {
      setSaving(true);

      const profileRef = doc(
        db,
        "users",
        user.uid
      );

      const updates = {
        phone,
        photoURL,
      };

      // Preserve the existing Firestore name field.
      if (
        Object.prototype.hasOwnProperty.call(
          profile,
          "fullName"
        )
      ) {
        updates.fullName = name;
      } else {
        updates.name = name;
      }

      await updateDoc(profileRef, updates);

      setProfile((prev) => ({
        ...prev,
        ...updates,
      }));

      setSuccess("Profile updated successfully.");
      setEditing(false);
    } catch (err) {
      console.error("Profile update error:", err);

      setError(
        err.message || "Unable to update your profile."
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // CANCEL EDITING
  // ==========================================

  const handleCancel = () => {
    setFormData({
      name: profile?.name || profile?.fullName || "",
      phone: profile?.phone || "",
      photoURL: profile?.photoURL || "",
    });

    setEditing(false);
    setError("");
    setSuccess("");
  };

  // ==========================================
  // HELPERS
  // ==========================================

  const displayName =
    profile?.name ||
    profile?.fullName ||
    "User";

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0))
    .join("")
    .substring(0, 2)
    .toUpperCase();

  const formatRole = (role) => {
    if (!role) return "User";

    return role.charAt(0).toUpperCase() + role.slice(1);
  };

  const formatDate = (value) => {
    if (!value) return "Not available";

    const date = value?.toDate
      ? value.toDate()
      : new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Not available";
    }

    return date.toLocaleDateString("en-KE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7FC]">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#6D28A8]" />

          <p className="mt-3 text-sm text-gray-500">
            Loading profile...
          </p>
        </div>
      </div>
    );
  }

  // ==========================================
  // PROFILE ERROR
  // ==========================================

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#FAF7FC] p-5">
        <div className="mx-auto max-w-lg rounded-xl border border-purple-100 bg-white p-8 text-center">

          <AlertCircle className="mx-auto h-10 w-10 text-red-500" />

          <h2 className="mt-4 text-lg font-semibold text-[#32104F]">
            Profile Unavailable
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            {error || "Unable to retrieve your account information."}
          </p>

        </div>
      </div>
    );
  }

  // ==========================================
  // MAIN PAGE
  // ==========================================

  return (
    <div className="min-h-screen bg-[#FAF7FC] px-4 py-6 sm:px-6 lg:px-8">

      <div className="mx-auto max-w-4xl">

        {/* PAGE TITLE */}

        <div className="mb-7">
          <h1 className="text-2xl font-bold text-[#32104F]">
            My Profile
          </h1>
        </div>

        {/* NOTIFICATIONS */}

        {error && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            <CheckCircle size={17} />
            {success}
          </div>
        )}

        {/* PROFILE SUMMARY */}

        <div className="rounded-xl border border-purple-100 bg-white p-5 sm:p-7">

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex items-center gap-4">

              {/* AVATAR */}

              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#32104F] text-2xl font-semibold text-white">

                {profile.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt="Profile"
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  initials
                )}

              </div>

              <div className="min-w-0">

                <h2 className="truncate text-xl font-semibold text-[#32104F]">
                  {displayName}
                </h2>

                <p className="mt-1 break-all text-sm text-gray-500">
                  {user?.email}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2">

                  <span className="rounded-md bg-purple-50 px-2.5 py-1 text-xs font-medium text-[#6D28A8]">
                    {formatRole(profile.role)}
                  </span>

                  <span className="flex items-center gap-1 text-xs font-medium text-green-700">
                    <span className="h-2 w-2 rounded-full bg-green-500" />
                    Active
                  </span>

                </div>

              </div>

            </div>

            {!editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setError("");
                  setSuccess("");
                }}
                className="flex items-center justify-center gap-2 rounded-lg border border-purple-200 px-4 py-2.5 text-sm font-semibold text-[#6D28A8] transition hover:bg-purple-50"
              >
                <Pencil size={16} />
                Edit Profile
              </button>
            )}

          </div>

        </div>

        {/* PERSONAL INFORMATION */}

        <div className="mt-5 rounded-xl border border-purple-100 bg-white p-5 sm:p-7">

          <div className="mb-6 flex items-center justify-between border-b border-gray-100 pb-4">

            <div>
              <h3 className="font-semibold text-[#32104F]">
                Personal Information
              </h3>

              <p className="mt-1 text-xs text-gray-400">
                Your personal contact details
              </p>
            </div>

            <User size={20} className="text-[#6D28A8]" />

          </div>

          {editing ? (

            <form onSubmit={handleSave}>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                {/* NAME */}

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-600">
                    Full Name
                  </label>

                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    disabled={saving}
                    placeholder="Enter your name"
                    className="w-full rounded-lg border border-purple-100 px-4 py-3 text-sm text-[#32104F] outline-none focus:border-[#6D28A8] focus:ring-2 focus:ring-purple-100 disabled:bg-gray-50"
                  />
                </div>

                {/* PHONE */}

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-600">
                    Phone Number
                  </label>

                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    disabled={saving}
                    placeholder="Enter phone number"
                    className="w-full rounded-lg border border-purple-100 px-4 py-3 text-sm text-[#32104F] outline-none focus:border-[#6D28A8] focus:ring-2 focus:ring-purple-100 disabled:bg-gray-50"
                  />
                </div>

                {/* PHOTO URL */}

                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-gray-600">
                    Profile Photo URL
                  </label>

                  <input
                    type="url"
                    name="photoURL"
                    value={formData.photoURL}
                    onChange={handleChange}
                    disabled={saving}
                    placeholder="https://example.com/photo.jpg"
                    className="w-full rounded-lg border border-purple-100 px-4 py-3 text-sm text-[#32104F] outline-none focus:border-[#6D28A8] focus:ring-2 focus:ring-purple-100 disabled:bg-gray-50"
                  />

                  <p className="mt-1 text-xs text-gray-400">
                    Use a publicly accessible image URL.
                  </p>
                </div>

              </div>

              {/* ACTIONS */}

              <div className="mt-6 flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  <X size={16} />
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#6D28A8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#32104F] disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      Save Changes
                    </>
                  )}
                </button>

              </div>

            </form>

          ) : (

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">

              {/* NAME */}

              <div className="flex items-start gap-3">
                <User size={18} className="mt-0.5 text-[#6D28A8]" />

                <div>
                  <p className="text-xs text-gray-400">
                    Full Name
                  </p>

                  <p className="mt-1 text-sm font-medium text-[#32104F]">
                    {displayName}
                  </p>
                </div>
              </div>

              {/* EMAIL */}

              <div className="flex min-w-0 items-start gap-3">
                <Mail size={18} className="mt-0.5 shrink-0 text-[#6D28A8]" />

                <div className="min-w-0">
                  <p className="text-xs text-gray-400">
                    Email Address
                  </p>

                  <p className="mt-1 break-all text-sm font-medium text-[#32104F]">
                    {user?.email || "Not available"}
                  </p>
                </div>
              </div>

              {/* PHONE */}

              <div className="flex items-start gap-3">
                <Phone size={18} className="mt-0.5 text-[#6D28A8]" />

                <div>
                  <p className="text-xs text-gray-400">
                    Phone Number
                  </p>

                  <p className="mt-1 text-sm font-medium text-[#32104F]">
                    {profile.phone || "Not provided"}
                  </p>
                </div>
              </div>

              {/* PHOTO */}

              <div className="flex items-start gap-3">
                <Camera size={18} className="mt-0.5 text-[#6D28A8]" />

                <div>
                  <p className="text-xs text-gray-400">
                    Profile Photo
                  </p>

                  <p className="mt-1 text-sm font-medium text-[#32104F]">
                    {profile.photoURL ? "Photo added" : "No photo added"}
                  </p>
                </div>
              </div>

            </div>

          )}

        </div>

        {/* ACCOUNT INFORMATION */}

        <div className="mt-5 rounded-xl border border-purple-100 bg-white p-5 sm:p-7">

          <div className="mb-6 flex items-center justify-between border-b border-gray-100 pb-4">

            <div>
              <h3 className="font-semibold text-[#32104F]">
                Account Information
              </h3>

              <p className="mt-1 text-xs text-gray-400">
                Your business account details
              </p>
            </div>

            <ShieldCheck size={20} className="text-[#6D28A8]" />

          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">

            {/* ROLE */}

            <div className="flex items-start gap-3">
              <ShieldCheck size={19} className="mt-0.5 text-[#6D28A8]" />

              <div>
                <p className="text-xs text-gray-400">
                  Account Role
                </p>

                <p className="mt-1 text-sm font-medium text-[#32104F]">
                  {formatRole(profile.role)}
                </p>
              </div>
            </div>

            {/* BUSINESS */}

            <div className="flex items-start gap-3">
              <Building2 size={19} className="mt-0.5 text-[#6D28A8]" />

              <div>
                <p className="text-xs text-gray-400">
                  Business
                </p>

                <p className="mt-1 text-sm font-medium text-[#32104F]">
                  Havens Beauty Hub
                </p>
              </div>
            </div>

            {/* JOINED DATE */}

            <div className="flex items-start gap-3">
              <CalendarDays size={19} className="mt-0.5 text-[#6D28A8]" />

              <div>
                <p className="text-xs text-gray-400">
                  Date Joined
                </p>

                <p className="mt-1 text-sm font-medium text-[#32104F]">
                  {formatDate(
                    profile.createdAt || profile.joinedAt
                  )}
                </p>
              </div>
            </div>

            {/* STATUS */}

            <div className="flex items-start gap-3">
              <CheckCircle size={19} className="mt-0.5 text-green-600" />

              <div>
                <p className="text-xs text-gray-400">
                  Account Status
                </p>

                <p className="mt-1 text-sm font-medium text-green-700">
                  Active
                </p>
              </div>
            </div>

          </div>

        </div>


      </div>

    </div>
  );
};

export default Profile;
