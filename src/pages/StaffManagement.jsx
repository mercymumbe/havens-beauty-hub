
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from "firebase/firestore";

import {
  Users,
  UserCheck,
  UserX,
  Clock,
  Search,
  Pencil,
  CheckCircle,
  XCircle,
  Phone,
  Mail,
  CalendarDays,
  Loader2,
  AlertCircle,
  RefreshCw,
  X,
  Save,
  ShieldCheck,
} from "lucide-react";

import { auth, db, BUSINESS_ID } from "../firebase";

const StaffManagement = () => {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [processingId, setProcessingId] = useState(null);

  const [currentRole, setCurrentRole] = useState("");

  // Tabs: staff or manager
  const [activeTab, setActiveTab] = useState("staff");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
  });

  const PURPLE = "#7135A0";
  const DARK_PURPLE = "#321047";
  const ACCENT = "#E9C46A";

  const isAdmin = currentRole === "admin";

  const accountRole = activeTab === "staff" ? "staff" : "manager";
  const accountLabel = activeTab === "staff" ? "Staff" : "Manager";
  const accountLabelLower = activeTab === "staff" ? "staff" : "manager";

  // --------------------------------------------------
  // LOAD AND VERIFY CURRENT USER
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const verifyAdmin = async () => {
      try {
        const currentUser = auth.currentUser;

        if (!currentUser) {
          throw new Error("Your session has expired. Please log in again.");
        }

        const profileRef = doc(db, "users", currentUser.uid);
        const profileSnapshot = await getDoc(profileRef);

        if (!profileSnapshot.exists()) {
          throw new Error("Your user profile could not be found.");
        }

        const profile = profileSnapshot.data();

        if (
          profile.role !== "admin" ||
          profile.status !== "active" ||
          profile.active !== true ||
          profile.businessId !== BUSINESS_ID
        ) {
          throw new Error(
            "Access denied. Only an active Admin can access Staff Management."
          );
        }

        if (!cancelled) {
          setCurrentRole("admin");
          setError("");
        }
      } catch (err) {
        console.error("Admin verification error:", err);

        if (!cancelled) {
          setError(err.message || "Unable to verify Admin access.");
          setLoading(false);
        }
      }
    };

    verifyAdmin();

    return () => {
      cancelled = true;
    };
  }, []);

  // --------------------------------------------------
  // LOAD SELECTED ACCOUNT TYPE
  // --------------------------------------------------

  useEffect(() => {
    if (!isAdmin) return;

    setLoading(true);
    setError("");

    const accountsQuery = query(
      collection(db, "users"),
      where("businessId", "==", BUSINESS_ID),
      where("role", "==", accountRole)
    );

    const unsubscribe = onSnapshot(
      accountsQuery,
      (snapshot) => {
        const accountList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        accountList.sort((a, b) => {
          const dateA = a.createdAt?.toMillis?.() || 0;
          const dateB = b.createdAt?.toMillis?.() || 0;

          return dateB - dateA;
        });

        setAccounts(accountList);
        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Account loading error:", err);

        setError(
          `Unable to load ${accountLabelLower} accounts. Please check your Firestore permissions.`
        );

        setAccounts([]);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [isAdmin, activeTab, accountRole, accountLabelLower]);

  // --------------------------------------------------
  // ACCOUNT STATUS
  // --------------------------------------------------

  const getStatus = (person) => {
    if (person.status === "pending" && person.active === false) {
      return "pending";
    }

    if (person.status === "active" && person.active === true) {
      return "active";
    }

    return "disabled";
  };

  const statusStyles = {
    active: "bg-green-100 text-green-700",
    pending: "bg-amber-100 text-amber-700",
    disabled: "bg-red-100 text-red-700",
  };

  const StatusBadge = ({ person }) => {
    const status = getStatus(person);

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyles[status]}`}
      >
        {status === "active" && <CheckCircle size={13} />}
        {status === "pending" && <Clock size={13} />}
        {status === "disabled" && <UserX size={13} />}
        {status}
      </span>
    );
  };

  // --------------------------------------------------
  // ACCOUNT STATISTICS
  // --------------------------------------------------

  const stats = useMemo(() => ({
    total: accounts.length,

    active: accounts.filter(
      (person) => getStatus(person) === "active"
    ).length,

    pending: accounts.filter(
      (person) => getStatus(person) === "pending"
    ).length,

    disabled: accounts.filter(
      (person) => getStatus(person) === "disabled"
    ).length,
  }), [accounts]);

  // --------------------------------------------------
  // SEARCH AND FILTER
  // --------------------------------------------------

  const filteredAccounts = useMemo(() => {
    return accounts.filter((person) => {
      const status = getStatus(person);
      const searchTerm = search.toLowerCase();

      const name = (person.name || person.fullName || "").toLowerCase();
      const email = (person.email || "").toLowerCase();
      const phone = (person.phone || "").toLowerCase();

      const matchesSearch =
        name.includes(searchTerm) ||
        email.includes(searchTerm) ||
        phone.includes(searchTerm);

      const matchesFilter =
        filter === "all" || status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [accounts, search, filter]);

  // --------------------------------------------------
  // CHANGE ACCOUNT STATUS - ADMIN ONLY
  // --------------------------------------------------

  const updateAccountStatus = async (person, action) => {
    if (!isAdmin) {
      setError("Only Admin can change account permissions.");
      return;
    }

    if (!auth.currentUser) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    const actionMessages = {
      approve: `approve this ${accountLabelLower} account`,
      reject: `reject this ${accountLabelLower} registration`,
      deactivate: `deactivate this ${accountLabelLower} account`,
      reactivate: `reactivate this ${accountLabelLower} account`,
    };

    const confirmation = window.confirm(
      `Are you sure you want to ${actionMessages[action]}?`
    );

    if (!confirmation) return;

    setProcessingId(person.id);
    setError("");
    setSuccess("");

    try {
      const shouldActivate =
        action === "approve" || action === "reactivate";

      // These fields match the current Firestore Admin update rule.
      await updateDoc(doc(db, "users", person.id), {
        active: shouldActivate,
        status: shouldActivate ? "active" : "disabled",
      });

      const messages = {
        approve: `${accountLabel} account approved successfully.`,
        reject: `${accountLabel} registration rejected successfully.`,
        deactivate: `${accountLabel} account deactivated successfully.`,
        reactivate: `${accountLabel} account reactivated successfully.`,
      };

      setSuccess(messages[action]);
    } catch (err) {
      console.error("Account status update error:", err);

      setError(
        `Unable to update ${accountLabelLower} account. Please check your Firestore permissions.`
      );
    } finally {
      setProcessingId(null);
    }
  };

  // --------------------------------------------------
  // OPEN EDIT MODAL
  // --------------------------------------------------

  const openEditModal = (person) => {
    setSelectedAccount(person);

    setFormData({
      name: person.name || person.fullName || "",
      phone: person.phone || "",
    });

    setShowEditModal(true);
    setError("");
    setSuccess("");
  };

  // --------------------------------------------------
  // SAVE ACCOUNT DETAILS
  // --------------------------------------------------

  const handleEditSubmit = async (e) => {
    e.preventDefault();

    if (!isAdmin) {
      setError("Only Admin can edit account details.");
      return;
    }

    if (!selectedAccount || !auth.currentUser) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    if (!formData.name.trim()) {
      setError(`Please enter the ${accountLabelLower}'s name.`);
      return;
    }

    setProcessingId(selectedAccount.id);
    setError("");
    setSuccess("");

    try {
      await updateDoc(doc(db, "users", selectedAccount.id), {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
      });

      setShowEditModal(false);
      setSelectedAccount(null);

      setSuccess(`${accountLabel} details updated successfully.`);
    } catch (err) {
      console.error("Account edit error:", err);

      setError(
        `Unable to update ${accountLabelLower} details. Please check your Firestore permissions.`
      );
    } finally {
      setProcessingId(null);
    }
  };

  // --------------------------------------------------
  // FORMAT DATE
  // --------------------------------------------------

  const formatDate = (timestamp) => {
    if (!timestamp) return "Not available";

    const date = timestamp.toDate
      ? timestamp.toDate()
      : new Date(timestamp);

    if (Number.isNaN(date.getTime())) {
      return "Not available";
    }

    return date.toLocaleDateString("en-KE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // --------------------------------------------------
  // STAT CARD
  // --------------------------------------------------

  const StatCard = ({
    title,
    value,
    icon: Icon,
    color,
    bg,
  }) => (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">
            {title}
          </p>

          <h3 className="mt-2 text-2xl font-bold text-gray-900">
            {value}
          </h3>
        </div>

        <div className={`rounded-xl p-3 ${bg}`}>
          <Icon size={23} className={color} />
        </div>
      </div>
    </div>
  );

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <Loader2
            className="mx-auto animate-spin"
            size={38}
            style={{ color: PURPLE }}
          />

          <p className="mt-3 text-sm text-gray-500">
            Loading account records...
          </p>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // ACCESS DENIED
  // --------------------------------------------------

  if (!isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <div className="max-w-md rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
          <ShieldCheck
            size={42}
            className="mx-auto mb-4 text-red-500"
          />

          <h2 className="text-xl font-bold text-gray-900">
            Access Restricted
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Only an active Admin account can access Staff and Manager Management.
          </p>

          {error && (
            <p className="mt-4 text-sm text-red-600">{error}</p>
          )}
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // MAIN PAGE
  // --------------------------------------------------

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-4 md:p-6">

      {/* PAGE HEADER */}

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <p className="mb-1 text-sm font-medium text-[#8B65A5]">
            Admin Workspace
          </p>

          <h1 className="text-2xl font-bold text-gray-900">
            Staff Management
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Manage Staff and Manager accounts, registrations and access to Havens Beauty Hub.
          </p>
        </div>

        <button
          onClick={() => {
            setSearch("");
            setFilter("all");
            setError("");
            setSuccess("");
          }}
          className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100"
        >
          <RefreshCw size={16} />
          Reset filters
        </button>
      </div>

      {/* ALERT MESSAGES */}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle size={18} className="mt-0.5 shrink-0" />
          {success}
        </div>
      )}

      {/* ACCOUNT TABS */}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          onClick={() => {
            setActiveTab("staff");
            setFilter("all");
            setSearch("");
            setError("");
            setSuccess("");
          }}
          className={`flex flex-1 items-center justify-center gap-3 rounded-xl border px-5 py-4 text-sm font-semibold transition ${
            activeTab === "staff"
              ? "border-purple-700 bg-purple-50 text-purple-800"
              : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
          }`}
        >
          <Users size={20} />
          Staff Accounts
        </button>

        <button
          onClick={() => {
            setActiveTab("manager");
            setFilter("all");
            setSearch("");
            setError("");
            setSuccess("");
          }}
          className={`flex flex-1 items-center justify-center gap-3 rounded-xl border px-5 py-4 text-sm font-semibold transition ${
            activeTab === "manager"
              ? "border-purple-700 bg-purple-50 text-purple-800"
              : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
          }`}
        >
          <ShieldCheck size={20} />
          Manager Accounts
        </button>
      </div>

      {/* STATISTICS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={`Total ${accountLabel}`}
          value={stats.total}
          icon={Users}
          color="text-purple-700"
          bg="bg-purple-100"
        />

        <StatCard
          title={`Active ${accountLabel}`}
          value={stats.active}
          icon={UserCheck}
          color="text-green-700"
          bg="bg-green-100"
        />

        <StatCard
          title="Pending Approval"
          value={stats.pending}
          icon={Clock}
          color="text-amber-700"
          bg="bg-amber-100"
        />

        <StatCard
          title={`Disabled ${accountLabel}`}
          value={stats.disabled}
          icon={UserX}
          color="text-red-700"
          bg="bg-red-100"
        />
      </div>

      {/* ACCOUNT LIST */}

      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">

        {/* TABLE HEADER */}

        <div className="border-b border-gray-100 p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {accountLabel} Directory
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Review registrations and manage {accountLabelLower} accounts.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${accountLabelLower}...`}
                  className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-purple-500 sm:w-64"
                />
              </div>

              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-purple-500"
              >
                <option value="all">All {accountLabel}</option>
                <option value="pending">Pending</option>
                <option value="active">Active</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
          </div>
        </div>

        {/* ACCOUNT TABLE */}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left">
            <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-5 py-4 font-semibold">
                  {accountLabel} Member
                </th>

                <th className="px-5 py-4 font-semibold">
                  Contact
                </th>

                <th className="px-5 py-4 font-semibold">
                  Date Registered
                </th>

                <th className="px-5 py-4 font-semibold">
                  Status
                </th>

                <th className="px-5 py-4 text-right font-semibold">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredAccounts.map((person) => {
                const status = getStatus(person);
                const isProcessing = processingId === person.id;

                return (
                  <tr
                    key={person.id}
                    className="hover:bg-purple-50/30"
                  >
                    {/* ACCOUNT MEMBER */}

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-full font-bold text-white"
                          style={{ backgroundColor: PURPLE }}
                        >
                          {(person.name || person.fullName || person.email || accountLabel)
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div>
                          <p className="font-semibold text-gray-900">
                            {person.name || person.fullName || `Unnamed ${accountLabel}`}
                          </p>

                          <p className="text-xs capitalize text-gray-500">
                            {accountLabel} Member
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* CONTACT */}

                    <td className="px-5 py-4">
                      <div className="space-y-1">
                        <p className="flex items-center gap-2 text-sm text-gray-700">
                          <Mail size={14} className="text-gray-400" />
                          {person.email || "No email"}
                        </p>

                        <p className="flex items-center gap-2 text-sm text-gray-500">
                          <Phone size={14} className="text-gray-400" />
                          {person.phone || "No phone"}
                        </p>
                      </div>
                    </td>

                    {/* REGISTRATION DATE */}

                    <td className="px-5 py-4">
                      <p className="flex items-center gap-2 text-sm text-gray-600">
                        <CalendarDays size={15} className="text-gray-400" />
                        {formatDate(person.createdAt)}
                      </p>
                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">
                      <StatusBadge person={person} />
                    </td>

                    {/* ACTIONS */}

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">

                        {/* EDIT */}

                        <button
                          onClick={() => openEditModal(person)}
                          title={`Edit ${accountLabelLower} details`}
                          className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:border-purple-300 hover:bg-purple-50 hover:text-purple-700"
                        >
                          <Pencil size={16} />
                        </button>

                        {/* PENDING: APPROVE OR REJECT */}

                        {status === "pending" && (
                          <>
                            <button
                              onClick={() =>
                                updateAccountStatus(person, "approve")
                              }
                              disabled={isProcessing}
                              title={`Approve ${accountLabelLower}`}
                              className="rounded-lg bg-green-50 p-2 text-green-700 hover:bg-green-100 disabled:opacity-50"
                            >
                              {isProcessing ? (
                                <Loader2 size={16} className="animate-spin" />
                              ) : (
                                <CheckCircle size={16} />
                              )}
                            </button>

                            <button
                              onClick={() =>
                                updateAccountStatus(person, "reject")
                              }
                              disabled={isProcessing}
                              title={`Reject ${accountLabelLower} registration`}
                              className="rounded-lg bg-red-50 p-2 text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              <XCircle size={16} />
                            </button>
                          </>
                        )}

                        {/* ACTIVE: DEACTIVATE */}

                        {status === "active" && (
                          <button
                            onClick={() =>
                              updateAccountStatus(person, "deactivate")
                            }
                            disabled={isProcessing}
                            title={`Deactivate ${accountLabelLower}`}
                            className="rounded-lg bg-red-50 p-2 text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            {isProcessing ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <UserX size={16} />
                            )}
                          </button>
                        )}

                        {/* DISABLED: REACTIVATE */}

                        {status === "disabled" && (
                          <button
                            onClick={() =>
                              updateAccountStatus(person, "reactivate")
                            }
                            disabled={isProcessing}
                            title={`Reactivate ${accountLabelLower}`}
                            className="rounded-lg bg-green-50 p-2 text-green-700 hover:bg-green-100 disabled:opacity-50"
                          >
                            {isProcessing ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <RefreshCw size={16} />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {/* EMPTY STATE */}

              {filteredAccounts.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-5 py-16 text-center">
                    <Users
                      size={38}
                      className="mx-auto mb-3 text-gray-300"
                    />

                    <p className="font-semibold text-gray-700">
                      No {accountLabelLower} accounts found
                    </p>

                    <p className="mt-1 text-sm text-gray-400">
                      {accountLabel} accounts will appear here when they register.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* TABLE FOOTER */}

        <div className="border-t border-gray-100 px-5 py-4">
          <p className="text-sm text-gray-500">
            Showing{" "}
            <span className="font-semibold text-gray-800">
              {filteredAccounts.length}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-gray-800">
              {accounts.length}
            </span>{" "}
            {accountLabelLower} accounts
          </p>
        </div>
      </div>

      {/* EDIT ACCOUNT MODAL */}

      {showEditModal && selectedAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">

            <div
              className="flex items-center justify-between px-6 py-5 text-white"
              style={{ backgroundColor: DARK_PURPLE }}
            >
              <div>
                <h2 className="text-lg font-bold">
                  Edit {accountLabel} Details
                </h2>

                <p className="mt-1 text-xs text-purple-200">
                  Update {accountLabelLower} contact information
                </p>
              </div>

              <button
                onClick={() => {
                  setShowEditModal(false);
                  setSelectedAccount(null);
                }}
                className="rounded-lg p-2 hover:bg-white/10"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleEditSubmit}
              className="space-y-5 p-6"
            >
              {/* FULL NAME */}

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Full Name
                </label>

                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      name: e.target.value,
                    })
                  }
                  required
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-purple-500"
                  placeholder={`Enter ${accountLabelLower} name`}
                />
              </div>

              {/* PHONE NUMBER */}

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Phone Number
                </label>

                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      phone: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-purple-500"
                  placeholder="Enter phone number"
                />
              </div>

              {/* EMAIL */}

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Email Address
                </label>

                <input
                  type="email"
                  value={selectedAccount.email || ""}
                  disabled
                  className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-100 px-4 py-3 text-sm text-gray-500"
                />

                <p className="mt-1 text-xs text-gray-400">
                  Email addresses cannot be changed from this page.
                </p>
              </div>

              {/* BUTTONS */}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedAccount(null);
                  }}
                  className="flex-1 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={processingId === selectedAccount.id}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  style={{ backgroundColor: PURPLE }}
                >
                  {processingId === selectedAccount.id ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}

                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BRAND ACCENT */}

      <div
        className="h-1 w-full rounded-full"
        style={{ backgroundColor: ACCENT }}
      />
    </div>
  );
};

export default StaffManagement;
