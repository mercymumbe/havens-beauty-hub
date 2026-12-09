
import { initializeApp } from "firebase/app";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
} from "firebase/auth";

import {
  getFirestore,
  doc,
  getDoc,
  collection,
  writeBatch,
  runTransaction,
  serverTimestamp,
  increment,
  setDoc,
} from "firebase/firestore";


/* =====================================================
   FIREBASE INITIALIZATION
===================================================== */

const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
});

export const auth = getAuth(app);
export const db = getFirestore(app);


/* =====================================================
   BUSINESS CONFIGURATION
===================================================== */

export const BUSINESS_ID = "havens-beauty-hub";


/* =====================================================
   DATE HELPERS
===================================================== */

export const today = () =>
  new Date().toLocaleDateString("en-CA");

export const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);

  return d.toLocaleDateString("en-CA");
};

export const byNewest = (a, b) =>
  (b.createdAt?.seconds || 0) -
  (a.createdAt?.seconds || 0);


/* =====================================================
   AUTHENTICATION ERROR MESSAGES
===================================================== */

export const authMessage = (e) => ({
  "auth/invalid-credential":
    "Wrong email or password.",

  "auth/user-not-found":
    "No account with that email.",

  "auth/wrong-password":
    "Wrong email or password.",

  "auth/email-already-in-use":
    "That email is already registered. Log in instead.",

  "auth/weak-password":
    "Password must be at least 6 characters.",

  "auth/invalid-email":
    "Enter a valid email address.",

  "auth/too-many-requests":
    "Too many attempts. Try again later.",

  "auth/network-request-failed":
    "Network connection failed. Please try again.",

  "permission-denied":
    "You don't have permission to access this information.",

}[e.code] || e.message || "Something went wrong.");


/* =====================================================
   USER ROLE VALIDATION
===================================================== */

const validRoles = ["admin", "manager", "staff"];

const validateActiveProfile = (profile) => {
  return (
    profile &&
    profile.active === true &&
    profile.status === "active" &&
    validRoles.includes(profile.role) &&
    profile.businessId === BUSINESS_ID
  );
};


/* =====================================================
   ACCOUNT STATUS VALIDATION
===================================================== */

const validateLoginProfile = (profile) => {

  if (!profile) {
    throw new Error(
      "Your user profile could not be found. Please contact the administrator."
    );
  }

  if (profile.status === "pending" && profile.active === false) {
    throw new Error(
      "Your registration is awaiting Admin approval. You will be able to log in once your account has been approved."
    );
  }

  if (
    profile.status === "disabled" ||
    profile.active === false
  ) {
    throw new Error(
      "Your account is currently disabled. Please contact the administrator."
    );
  }

  if (!validateActiveProfile(profile)) {
    throw new Error(
      "Your account permissions are invalid. Please contact the administrator."
    );
  }

  return true;
};


/* =====================================================
   REGISTRATION WITH ADMIN APPROVAL
===================================================== */

/*
  PUBLIC REGISTRATION:

  - Manager
  - Staff

  Admin cannot register publicly.

  NEW ACCOUNTS RECEIVE:

  - role: manager or staff
  - status: pending
  - active: false
  - businessId: havens-beauty-hub

  IMPORTANT:

  - Admin must approve the account.
  - New users are signed out after registration.
  - Pending accounts cannot access dashboards.
  - No Cloud Functions or custom claims are used.
*/

export async function registerUser({
  name,
  email,
  phone,
  password,
  role,
}) {

  // Validate role.
  if (!["manager", "staff"].includes(role)) {
    throw new Error(
      "Only Manager and Staff registration is permitted."
    );
  }

  // Validate name.
  if (!name || name.trim().length < 2) {
    throw new Error("Please enter your full name.");
  }

  // Validate email.
  if (!email || !email.trim()) {
    throw new Error("Please enter your email address.");
  }

  // Validate password.
  if (!password || password.length < 6) {
    throw new Error(
      "Password must contain at least 6 characters."
    );
  }

  let credential;

  try {

    // STEP 1: Create Firebase Authentication account.

    credential = await createUserWithEmailAndPassword(
      auth,
      email.trim().toLowerCase(),
      password
    );

    // STEP 2: Save display name.

    await updateProfile(credential.user, {
      displayName: name.trim(),
    });

    // STEP 3: Create PENDING Firestore user profile.

    await setDoc(
      doc(db, "users", credential.user.uid),
      {
        name: name.trim(),
        email: credential.user.email,
        phone: phone?.trim() || "",
        role,

        // WAITING FOR ADMIN APPROVAL
        status: "pending",
        active: false,

        businessId: BUSINESS_ID,
        createdAt: serverTimestamp(),
      }
    );

    // STEP 4: Sign out the newly registered user.

    await signOut(auth);

    // STEP 5: Return registered role.
    // The Register.jsx page should display an
    // approval-pending confirmation instead of
    // redirecting to a dashboard.

    return role;

  } catch (error) {

    console.error("Registration error:", error);

    /*
      If registration fails after Firebase Authentication
      creates the account, sign out safely.

      Do not automatically delete the account.
    */

    if (
      credential?.user &&
      auth.currentUser?.uid === credential.user.uid
    ) {
      await signOut(auth).catch(() => {});
    }

    throw error;
  }
}


/* =====================================================
   LOGIN WITH ADMIN APPROVAL CHECK
===================================================== */

export async function loginUser(email, password) {

  // STEP 1: Authenticate with Firebase.

  const { user } = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );

  try {

    // STEP 2: Retrieve Firestore profile.

    const snapshot = await getDoc(
      doc(db, "users", user.uid)
    );

    // STEP 3: Confirm profile exists.

    if (!snapshot.exists()) {
      throw new Error(
        "Your Firebase account exists, but its user profile is missing. Please contact the administrator."
      );
    }

    const profile = snapshot.data();

    // STEP 4: Check Admin approval and account status.

    validateLoginProfile(profile);

    // STEP 5: Return approved authenticated user.

    return {
      id: user.uid,
      uid: user.uid,
      ...profile,
    };

  } catch (error) {

    console.error("Login profile verification error:", error);

    // Pending, disabled or invalid accounts
    // must not remain authenticated.

    await signOut(auth).catch(() => {});

    throw error;
  }
}


/* =====================================================
   GET CURRENT USER PROFILE
===================================================== */

export async function getCurrentUser() {

  const user = auth.currentUser;

  if (!user) return null;

  const snapshot = await getDoc(
    doc(db, "users", user.uid)
  );

  if (!snapshot.exists()) return null;

  const profile = snapshot.data();

  if (!validateActiveProfile(profile)) {
    return null;
  }

  return {
    id: user.uid,
    uid: user.uid,
    ...profile,
  };
}


/* =====================================================
   LOGOUT AND PASSWORD RESET
===================================================== */

export const logout = () =>
  signOut(auth);

export const resetPassword = (email) =>
  sendPasswordResetEmail(
    auth,
    email.trim().toLowerCase()
  );


/* =====================================================
   STOCK MOVEMENT HELPER
===================================================== */

const movement = (tx, ref, data) => {

  tx.set(
    doc(collection(db, "stockMovements")),
    {
      ...data,
      businessId: BUSINESS_ID,
      ref,
      date: today(),
      createdAt: serverTimestamp(),
    }
  );

};


/* =====================================================
   ADD PRODUCT
===================================================== */

export async function addProduct(data, user) {

  const initialStock = Number(data.stock || 0);

  if (
    !Number.isInteger(initialStock) ||
    initialStock < 0
  ) {
    throw new Error("Enter a valid opening stock quantity.");
  }

  const ref = doc(collection(db, "products"));

  const batch = writeBatch(db);

  batch.set(ref, {
    ...data,
    stock: initialStock,
    businessId: BUSINESS_ID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Record opening stock.

  if (initialStock > 0) {

    batch.set(
      doc(collection(db, "stockMovements")),
      {
        productId: ref.id,
        productName: data.name,
        businessId: BUSINESS_ID,
        type: "in",
        reason: "opening stock",
        qty: initialStock,
        balanceAfter: initialStock,
        ref: ref.id,
        by: user.id || user.uid,
        byName: user.name,
        date: today(),
        createdAt: serverTimestamp(),
      }
    );

  }

  await batch.commit();

}


/* =====================================================
   ADJUST STOCK
===================================================== */

export async function adjustStock(
  productId,
  delta,
  reason,
  user
) {

  if (
    !Number.isInteger(Number(delta)) ||
    Number(delta) === 0
  ) {
    throw new Error(
      "Enter a valid stock adjustment quantity."
    );
  }

  await runTransaction(db, async (tx) => {

    const ref = doc(db, "products", productId);

    const snapshot = await tx.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Product not found.");
    }

    const product = snapshot.data();

    const after =
      Number(product.stock || 0) + Number(delta);

    if (after < 0) {
      throw new Error("Stock cannot go below zero.");
    }

    tx.update(ref, {
      stock: increment(Number(delta)),
      updatedAt: serverTimestamp(),
    });

    movement(tx, productId, {
      productId,
      productName: product.name,
      type: delta >= 0 ? "in" : "out",
      reason: reason || "adjustment",
      qty: Math.abs(Number(delta)),
      balanceAfter: after,
      by: user.id || user.uid,
      byName: user.name,
    });

  });

}


/* =====================================================
   RECORD SALE
===================================================== */

export async function recordSale(
  items,
  user,
  paymentMethod = "cash"
) {

  if (!items || items.length === 0) {
    throw new Error("Your cart is empty.");
  }

  const saleRef = doc(collection(db, "sales"));

  let sale;

  await runTransaction(db, async (tx) => {

    // Read all products before writing.

    const snapshots = await Promise.all(
      items.map((item) =>
        tx.get(doc(db, "products", item.productId))
      )
    );

    let total = 0;
    let cost = 0;

    const lines = snapshots.map((snapshot, index) => {

      if (!snapshot.exists()) {
        throw new Error(
          "A product in the cart no longer exists."
        );
      }

      const product = snapshot.data();
      const qty = Number(items[index].qty);

      if (!Number.isInteger(qty) || qty <= 0) {
        throw new Error("Invalid product quantity.");
      }

      if (Number(product.stock || 0) < qty) {
        throw new Error(
          `Only ${product.stock} of ${product.name} left in stock.`
        );
      }

      total += Number(product.price) * qty;
      cost += Number(product.costPrice || 0) * qty;

      return {
        productId: snapshot.id,
        name: product.name,
        qty,
        price: Number(product.price),
        cost: Number(product.costPrice || 0),
        before: Number(product.stock || 0),
      };

    });

    // Update stock and record stock movements.

    lines.forEach((line) => {

      tx.update(
        doc(db, "products", line.productId),
        {
          stock: increment(-line.qty),
          updatedAt: serverTimestamp(),
        }
      );

      movement(tx, saleRef.id, {
        productId: line.productId,
        productName: line.name,
        type: "out",
        reason: "sale",
        qty: line.qty,
        balanceAfter: line.before - line.qty,
        by: user.id || user.uid,
        byName: user.name,
      });

    });

    sale = {
      businessId: BUSINESS_ID,
      items: lines.map(({ before, ...rest }) => rest),
      total,
      cost,
      profit: total - cost,
      paymentMethod,
      date: today(),
      staffId: user.id || user.uid,
      staffName: user.name,
    };

    tx.set(saleRef, {
      ...sale,
      createdAt: serverTimestamp(),
    });

  });

  return {
    id: saleRef.id,
    ...sale,
    createdAt: new Date(),
  };

}


/* =====================================================
   RECORD PURCHASE
===================================================== */

export async function recordPurchase(
  { supplier, productId, qty, unitCost },
  user
) {

  if (!supplier?.id || !supplier?.name) {
    throw new Error("Please select a valid supplier.");
  }

  const quantity = Number(qty);
  const cost = Number(unitCost);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error(
      "Purchase quantity must be greater than zero."
    );
  }

  if (!Number.isFinite(cost) || cost < 0) {
    throw new Error("Invalid purchase unit cost.");
  }

  const purchaseRef = doc(collection(db, "purchases"));

  await runTransaction(db, async (tx) => {

    const productRef = doc(db, "products", productId);

    const snapshot = await tx.get(productRef);

    if (!snapshot.exists()) {
      throw new Error("Product not found.");
    }

    const product = snapshot.data();

    const newBalance =
      Number(product.stock || 0) + quantity;

    tx.update(productRef, {
      stock: increment(quantity),
      costPrice: cost,
      updatedAt: serverTimestamp(),
    });

    movement(tx, purchaseRef.id, {
      productId,
      productName: product.name,
      type: "in",
      reason: "purchase",
      qty: quantity,
      balanceAfter: newBalance,
      by: user.id || user.uid,
      byName: user.name,
    });

    tx.set(purchaseRef, {
      businessId: BUSINESS_ID,
      supplierId: supplier.id,
      supplierName: supplier.name,
      productId,
      productName: product.name,
      qty: quantity,
      unitCost: cost,
      total: quantity * cost,
      date: today(),
      by: user.id || user.uid,
      byName: user.name,
      createdAt: serverTimestamp(),
    });

  });

}
