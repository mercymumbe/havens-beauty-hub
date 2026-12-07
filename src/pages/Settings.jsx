
import { useEffect, useState } from "react";
import {
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "../firebase";

import {
  Sun,
  Moon,
  CheckCircle,
  Settings as SettingsIcon,
  RotateCcw,
  Loader2,
  AlertCircle,
  Check,
  Sparkles,
} from "lucide-react";

const DEFAULT_SETTINGS = {
  boutiqueName: "Havens Beauty Hub",
  currency: "KES",
  salesTax: 0,
  lowStockThreshold: 5,
  expiryWarningDays: 30,
  autoRestock: true,
  dailyDigest: true,
  theme: "light",
};

const currencyOptions = [
  { value: "KES", label: "Kenyan Shilling (KSh)" },
  { value: "USD", label: "US Dollar ($)" },
  { value: "GBP", label: "British Pound (£)" },
  { value: "EUR", label: "Euro (€)" },
];

function Settings() {
  const managerId = auth.currentUser?.uid;

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load this manager's settings from Firestore.
  useEffect(() => {
    if (!managerId) {
      setLoading(false);
      setError("Please sign in again to access settings.");
      return;
    }

    const settingsRef = doc(db, "managerSettings", managerId);

    const unsubscribe = onSnapshot(
      settingsRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setSettings({
            ...DEFAULT_SETTINGS,
            ...snapshot.data(),
          });
        } else {
          setSettings(DEFAULT_SETTINGS);
        }

        setLoading(false);
      },
      (err) => {
        console.error("Settings loading error:", err);
        setError(err.message || "Could not load settings.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [managerId]);

  // Apply selected theme to the application.
  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      settings.theme === "dark"
    );

    return () => {
      document.documentElement.classList.remove("dark");
    };
  }, [settings.theme]);

  const updateSetting = (field, value) => {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError("");
    setSuccess("");
  };

  const saveSettings = async () => {
    if (!managerId) {
      setError("Manager account not found. Please sign in again.");
      return;
    }

    if (!settings.boutiqueName.trim()) {
      setError("Please enter your boutique name.");
      return;
    }

    if (
      Number(settings.lowStockThreshold) < 0 ||
      !Number.isFinite(Number(settings.lowStockThreshold))
    ) {
      setError("Enter a valid low-stock threshold.");
      return;
    }

    if (
      Number(settings.expiryWarningDays) < 0 ||
      !Number.isFinite(Number(settings.expiryWarningDays))
    ) {
      setError("Enter a valid expiry warning period.");
      return;
    }

    if (
      Number(settings.salesTax) < 0 ||
      Number(settings.salesTax) > 100
    ) {
      setError("Sales tax must be between 0 and 100.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const settingsRef = doc(db, "managerSettings", managerId);

      await setDoc(
        settingsRef,
        {
          ...settings,
          boutiqueName: settings.boutiqueName.trim(),
          salesTax: Number(settings.salesTax),
          lowStockThreshold: Number(settings.lowStockThreshold),
          expiryWarningDays: Number(settings.expiryWarningDays),
          managerId,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setSuccess("Your preferences have been saved successfully.");
    } catch (err) {
      console.error("Settings save error:", err);
      setError(err.message || "Could not save your preferences.");
    } finally {
      setSaving(false);
    }
  };

  const restoreDefaults = async () => {
    if (!managerId) {
      setError("Please sign in again.");
      return;
    }

    const confirmed = window.confirm(
      "Restore all workspace preferences to their default values?"
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const settingsRef = doc(db, "managerSettings", managerId);

      await setDoc(settingsRef, {
        ...DEFAULT_SETTINGS,
        managerId,
        updatedAt: serverTimestamp(),
      });

      setSettings(DEFAULT_SETTINGS);
      setSuccess("Default preferences have been restored.");
    } catch (err) {
      setError(err.message || "Could not restore preferences.");
    } finally {
      setSaving(false);
    }
  };

  const dark = settings.theme === "dark";

  const cardClass = dark
    ? "border-[#493052] bg-[#251B2B]"
    : "border-purple-100 bg-white";

  const headingClass = dark
    ? "text-white"
    : "text-[#321047]";

  const mutedClass = dark
    ? "text-gray-400"
    : "text-gray-500";

  const inputClass = dark
    ? "border-[#57425F] bg-[#302337] text-white placeholder:text-gray-500"
    : "border-purple-100 bg-white text-[#321047]";

  const labelClass = dark
    ? "text-gray-300"
    : "text-[#321047]";

  const Toggle = ({ checked, onChange }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
        checked ? "bg-[#7135A0]" : "bg-gray-300"
      }`}
    >
      <span
        className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${
          checked ? "left-6" : "left-1"
        }`}
      />
    </button>
  );

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-gray-500">
        <Loader2 size={20} className="animate-spin" />
        Loading workspace preferences...
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen w-full min-w-0 max-w-full overflow-x-hidden p-3 sm:p-5 ${
        dark ? "bg-[#19131D]" : "bg-[#FAF7FC]"
      }`}
    >
      {/* Top workspace header */}
      <div className={`mb-6 flex items-center justify-between border-b pb-4 ${
        dark ? "border-[#493052]" : "border-purple-100"
      }`}>
        <div className={`text-sm font-medium ${headingClass}`}>
          Manager Workspace
        </div>

        <div className="flex items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-xs ${
            dark
              ? "bg-[#38273F] text-purple-200"
              : "bg-purple-100 text-[#7135A0]"
          }`}>
            {new Date().toLocaleDateString("en-KE", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>

          <button
            type="button"
            onClick={() => auth.signOut()}
            className="text-xs font-medium text-[#7135A0] hover:underline"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Page heading */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className={`text-2xl font-bold ${headingClass}`}>
            Settings
          </h1>

        </div>

        <button
          type="button"
          onClick={saveSettings}
          disabled={saving}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#7135A0] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5D2788] disabled:opacity-60"
        >
          {saving ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <CheckCircle size={17} />
          )}
          {saving ? "Saving..." : "Save Preferences"}
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <Check size={18} className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* System appearance */}
      <section className={`mb-6 rounded-2xl border p-4 sm:p-5 ${cardClass}`}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className={`font-bold ${headingClass}`}>
              System Appearance
            </h2>

          </div>

          <span className={`rounded-full px-3 py-1 text-xs font-medium ${
            dark
              ? "bg-[#38273F] text-purple-200"
              : "bg-purple-100 text-[#7135A0]"
          }`}>
            Active: {dark ? "Dark Mode" : "Light Mode"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Light mode */}
          <button
            type="button"
            onClick={() => updateSetting("theme", "light")}
            className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition ${
              !dark
                ? "border-[#7135A0] bg-purple-50"
                : "border-[#493052] bg-[#302337]"
            }`}
          >
            <div className="rounded-xl bg-purple-100 p-3 text-[#7135A0]">
              <Sun size={22} />
            </div>

            <div className="min-w-0 flex-1">
              <p className={`text-sm font-bold ${
                dark ? "text-white" : "text-[#321047]"
              }`}>
                Light Mode
              </p>
            </div>

            <span className="text-[#7135A0]">
              {!dark ? <CheckCircle size={17} /> : <span className="block h-3 w-3 rounded-full border-2 border-gray-400" />}
            </span>
          </button>

          {/* Dark mode */}
          <button
            type="button"
            onClick={() => updateSetting("theme", "dark")}
            className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition ${
              dark
                ? "border-[#7135A0] bg-[#211923]"
                : "border-gray-200 bg-white"
            }`}
          >
            <div className="rounded-xl bg-[#321047] p-3 text-[#E9C46A]">
              <Moon size={22} />
            </div>

            <div className="min-w-0 flex-1">
              <p className={`text-sm font-bold ${
                dark ? "text-white" : "text-[#321047]"
              }`}>
                Dark Mode
              </p>

            </div>

            <span className="text-[#7135A0]">
              {dark ? <CheckCircle size={17} /> : <span className="block h-3 w-3 rounded-full border-2 border-gray-400" />}
            </span>
          </button>
        </div>
      </section>

      {/* Business and inventory settings */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">

        {/* Business preferences */}
        <section className={`rounded-2xl border p-4 sm:p-5 ${cardClass}`}>
          <div className="mb-5 flex items-center gap-2">
            <Sparkles size={19} className="text-[#7135A0]" />
            <h2 className={`font-bold ${headingClass}`}>
              Business Preferences
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className={`mb-2 block text-xs font-medium ${labelClass}`}>
                Boutique Name
              </label>

              <input
                type="text"
                value={settings.boutiqueName}
                onChange={(e) =>
                  updateSetting("boutiqueName", e.target.value)
                }
                placeholder="Enter your boutique name"
                className={`w-full rounded-xl border px-3 py-3 text-sm outline-none focus:border-[#7135A0] ${inputClass}`}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={`mb-2 block text-xs font-medium ${labelClass}`}>
                  Currency
                </label>

                <select
                  value={settings.currency}
                  onChange={(e) =>
                    updateSetting("currency", e.target.value)
                  }
                  className={`w-full rounded-xl border px-3 py-3 text-sm outline-none focus:border-[#7135A0] ${inputClass}`}
                >
                  {currencyOptions.map((currency) => (
                    <option
                      key={currency.value}
                      value={currency.value}
                    >
                      {currency.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={`mb-2 block text-xs font-medium ${labelClass}`}>
                  Default Sales Tax (%)
                </label>

                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={settings.salesTax}
                  onChange={(e) =>
                    updateSetting("salesTax", e.target.value)
                  }
                  className={`w-full rounded-xl border px-3 py-3 text-sm outline-none focus:border-[#7135A0] ${inputClass}`}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Inventory and alert rules */}
        <section className={`rounded-2xl border p-4 sm:p-5 ${cardClass}`}>
          <div className="mb-5 flex items-center gap-2">
            <SettingsIcon size={19} className="text-[#7135A0]" />
            <h2 className={`font-bold ${headingClass}`}>
              Inventory & Alert Rules
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={`mb-2 block text-xs font-medium ${labelClass}`}>
                Low-Stock Threshold (pieces)
              </label>

              <input
                type="number"
                min="0"
                step="1"
                value={settings.lowStockThreshold}
                onChange={(e) =>
                  updateSetting("lowStockThreshold", e.target.value)
                }
                className={`w-full rounded-xl border px-3 py-3 text-sm outline-none focus:border-[#7135A0] ${inputClass}`}
              />
            </div>

            <div>
              <label className={`mb-2 block text-xs font-medium ${labelClass}`}>
                Expiry Warning Window (days)
              </label>

              <input
                type="number"
                min="0"
                step="1"
                value={settings.expiryWarningDays}
                onChange={(e) =>
                  updateSetting("expiryWarningDays", e.target.value)
                }
                className={`w-full rounded-xl border px-3 py-3 text-sm outline-none focus:border-[#7135A0] ${inputClass}`}
              />
            </div>
          </div>

          <div className={`mt-5 space-y-4 border-t pt-4 ${
            dark ? "border-[#493052]" : "border-gray-100"
          }`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className={`text-xs font-medium ${headingClass}`}>
                  Auto-restock inventory when PO is marked received
                </p>
                <p className={`mt-1 text-xs ${mutedClass}`}>
                  Preference for the future purchases workflow
                </p>
              </div>

              <Toggle
                checked={settings.autoRestock}
                onChange={(value) =>
                  updateSetting("autoRestock", value)
                }
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className={`text-xs font-medium ${headingClass}`}>
                  Send daily sales & low-stock digest at 8:00 PM
                </p>
                <p className={`mt-1 text-xs ${mutedClass}`}>
                  Saves your preferred digest setting
                </p>
              </div>

              <Toggle
                checked={settings.dailyDigest}
                onChange={(value) =>
                  updateSetting("dailyDigest", value)
                }
              />
            </div>
          </div>
        </section>
      </div>

      {/* Restore defaults */}
      <section className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:p-5 ${cardClass}`}>
        <div>
          <h2 className={`font-bold ${headingClass}`}>
            Reset Workspace Preferences
          </h2>

          <p className={`mt-1 text-xs ${mutedClass}`}>
            Restore default Light Mode, thresholds, and notification settings.
          </p>
        </div>

        <button
          type="button"
          onClick={restoreDefaults}
          disabled={saving}
          className="flex items-center justify-center gap-2 rounded-xl border border-red-300 px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
        >
          <RotateCcw size={16} />
          Restore Defaults
        </button>
      </section>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={saveSettings}
          disabled={saving}
          className="flex items-center gap-2 rounded-xl bg-[#7135A0] px-6 py-3 text-sm font-semibold text-white hover:bg-[#5D2788] disabled:opacity-50"
        >
          {saving ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <CheckCircle size={17} />
          )}
          Save Preferences
        </button>
      </div>
    </div>
  );
}

export default Settings;
