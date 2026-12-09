
import { useEffect, useState } from "react";

import {
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db, BUSINESS_ID } from "../firebase";

import {
  Settings as SettingsIcon,
  Building2,
  Package,
  Receipt,
  Monitor,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle,
} from "lucide-react";

const defaultSettings = {
  businessName: "Havens Beauty Hub",
  email: "",
  phone: "",
  address: "",
  currency: "KES",
  lowStockThreshold: 5,
  stockAlerts: true,
  receiptFooter: "Thank you for shopping with us!",
  dateFormat: "DD/MM/YYYY",
  notifications: true,
};

function Settings() {
  const [settings, setSettings] = useState(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const settingsRef = doc(db, "settings", BUSINESS_ID);

    const unsubscribe = onSnapshot(
      settingsRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setSettings({
            ...defaultSettings,
            ...snapshot.data(),
          });
        } else {
          setSettings(defaultSettings);
        }

        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Settings loading error:", err);
        setError("Unable to load settings. Please check your permissions.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setSettings((prev) => ({
      ...prev,
      [name]:
        type === "checkbox"
          ? checked
          : name === "lowStockThreshold"
          ? value === ""
            ? ""
            : Number(value)
          : value,
    }));

    setSuccess("");
  };

  const handleSave = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (
        !Number.isFinite(Number(settings.lowStockThreshold)) ||
        Number(settings.lowStockThreshold) < 0
      ) {
        throw new Error("Please enter a valid low-stock threshold.");
      }

      const settingsRef = doc(db, "settings", BUSINESS_ID);

      await setDoc(
        settingsRef,
        {
          ...settings,
          lowStockThreshold: Number(settings.lowStockThreshold),
          businessId: BUSINESS_ID,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setSuccess("Settings saved successfully.");
    } catch (err) {
      console.error("Settings saving error:", err);
      setError(err.message || "Unable to save settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const Section = ({ icon: Icon, title, description, children }) => (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">

      <div className="mb-6 flex items-start gap-3 border-b border-gray-100 pb-4">
        <div className="rounded-lg bg-purple-100 p-2.5 text-[#7135A0]">
          <Icon size={21} />
        </div>

        <div>
          <h2 className="text-base font-bold text-gray-800">
            {title}
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            {description}
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {children}
      </div>
    </section>
  );

  const Field = ({ label, name, type = "text", placeholder, ...props }) => (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-medium text-gray-700"
      >
        {label}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        value={settings[name]}
        onChange={handleChange}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#7135A0] focus:ring-2 focus:ring-purple-100"
        {...props}
      />
    </div>
  );

  const Toggle = ({ name, label, description }) => (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-gray-100 p-4">

      <div>
        <p className="text-sm font-medium text-gray-800">
          {label}
        </p>

        <p className="mt-1 text-xs text-gray-500">
          {description}
        </p>
      </div>

      <label className="relative inline-flex shrink-0 cursor-pointer items-center">
        <input
          type="checkbox"
          name={name}
          checked={settings[name]}
          onChange={handleChange}
          className="peer sr-only"
        />

        <div className="h-6 w-11 rounded-full bg-gray-300 after:absolute after:left-[3px] after:top-[3px] after:h-[18px] after:w-[18px] after:rounded-full after:bg-white after:content-[''] peer-checked:bg-[#7135A0] peer-checked:after:translate-x-5 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-purple-200" />
      </label>
    </div>
  );

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-[#7135A0]" size={35} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">

      {/* Page Header */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div className="flex items-center gap-3">

          <div>
            <h1 className="text-2xl font-bold text-[#32104F] md:text-3xl">
              System Settings
            </h1>

          </div>
        </div>

        <span className="w-fit rounded-full bg-purple-100 px-4 py-2 text-xs font-semibold text-[#7135A0]">
          Administrator Access
        </span>
      </div>

      {/* Notifications */}
      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={19} />
          {error}
        </div>
      )}

      {success && (
        <div className="mb-5 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle size={19} />
          {success}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">

        {/* Business Information */}
        <Section
          icon={Building2}
          title="Business Information"
          description="Manage your business contact and identification details."
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

            <Field
              label="Business Name"
              name="businessName"
              placeholder="Havens Beauty Hub"
              required
            />

            <Field
              label="Business Email"
              name="email"
              type="email"
              placeholder="business@example.com"
            />

            <Field
              label="Phone Number"
              name="phone"
              type="tel"
              placeholder="+254..."
            />

            <Field
              label="Business Address"
              name="address"
              placeholder="Enter business address"
            />

          </div>
        </Section>

        {/* Inventory Settings */}
        <Section
          icon={Package}
          title="Inventory Settings"
          description="Control stock monitoring and inventory alerts."
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

            <Field
              label="Low Stock Threshold"
              name="lowStockThreshold"
              type="number"
              min="0"
              placeholder="5"
              required
            />

          </div>

          <Toggle
            name="stockAlerts"
            label="Low Stock Alerts"
            description="Enable alerts when product quantities reach the threshold."
          />
        </Section>

        {/* Sales and Receipts */}
        <Section
          icon={Receipt}
          title="Sales & Receipts"
          description="Configure your sales currency and customer receipt details."
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Business Currency
              </label>

              <select
                name="currency"
                value={settings.currency}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#7135A0] focus:ring-2 focus:ring-purple-100"
              >
                <option value="KES">KES - Kenyan Shilling</option>
                <option value="USD">USD - US Dollar</option>
                <option value="EUR">EUR - Euro</option>
                <option value="GBP">GBP - British Pound</option>
                <option value="UGX">UGX - Ugandan Shilling</option>
                <option value="TZS">TZS - Tanzanian Shilling</option>
              </select>
            </div>

            <Field
              label="Receipt Footer Message"
              name="receiptFooter"
              placeholder="Thank you for shopping with us!"
            />

          </div>
        </Section>

        {/* System Preferences */}
        <Section
          icon={Monitor}
          title="System Preferences"
          description="Manage general application preferences."
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Date Format
              </label>

              <select
                name="dateFormat"
                value={settings.dateFormat}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#7135A0] focus:ring-2 focus:ring-purple-100"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>

          </div>

          <Toggle
            name="notifications"
            label="System Notifications"
            description="Enable system notification preferences."
          />
        </Section>

        {/* Save Settings */}
        <div className="flex flex-col justify-end gap-3 sm:flex-row">

          <button
            type="submit"
            disabled={saving}
            className="flex items-center justify-center gap-2 rounded-lg bg-[#7135A0] px-6 py-3 text-sm font-semibold text-white hover:bg-[#5d2887] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save size={18} />
                Save Settings
              </>
            )}
          </button>

        </div>

      </form>
    </div>
  );
}

export default Settings;
