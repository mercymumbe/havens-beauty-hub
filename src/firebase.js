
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
} from "firebase/firestore";

import {
  getFunctions,
  httpsCallable,
} from "firebase/functions";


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

export const functions = getFunctions(
  app,
  "us-central1"
);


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
    "You don't have permission to do that.",

  "functions/permission-denied":
    "You are not permitted to perform this action.",

}[e.code] || e.message || "Something went wrong.");


/* =====================================================
   OPEN REGISTRATION
===================================================== */

/*
  PUBLIC REGISTRATION:

  - Manager
  - Staff

  ADMIN:

  - Cannot register publicly.
  - Must be provisioned securely.

  The Cloud Function must:
  1. Validate the selected role.
  2. Use the authenticated user's UID.
  3. Assign the correct business ID.
  4. Set Firebase custom claims.
  5. Create the Firestore user profile.
  6. Set active: true.

  The Cloud Function must never accept an Admin
  role from public registration.
*/

const registerOpenUserFunction = httpsCallable(
  functions,
  "registerOpenUser"
);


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
    throw new Error(
      "Please enter your full name."
    );
  }

  // Validate email.
  if (!email || !email.trim()) {
    throw new Error(
      "Please enter your email address."
    );
  }

  // Validate password.
  if (!password || password.length < 6) {
    throw new Error(
      "Password must contain at least 6 characters."
    );
  }

  let credential;

  try {

    // Create Firebase Authentication account.
    credential = await createUserWithEmailAndPassword(
      auth,
      email.trim().toLowerCase(),
      password
    );

    // Save user's display name.
    await updateProfile(credential.user, {
      displayName: name.trim(),
    });

    // Call the trusted Cloud Function.
    const response = await registerOpenUserFunction({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || "",
      role,
    });

    // Read the role returned by the server.
    const registeredRole = response.data?.role;

    if (!["manager", "staff"].includes(registeredRole)) {
      throw new Error(
        "The server returned an invalid registration role."
      );
    }

    if (registeredRole !== role) {
      throw new Error(
        "The registered role does not match your selected role."
      );
    }

    // Refresh token to receive the server-assigned claims.
    await credential.user.getIdToken(true);

    // Return role to Register.jsx for dashboard redirection.
    return registeredRole;

  } catch (error) {

    /*
      Do not automatically delete the Firebase account here.

      A network failure could happen after the Cloud Function
      has already created the user profile. Deleting the Auth
      account at that point could leave an inconsistent profile.

      Sign out so an incomplete registration cannot access
      protected pages. The Cloud Function should support safe
      retries and handle incomplete registrations.
    */

    await signOut(auth).catch(() => {});

    throw error;
  }
}


/* =====================================================
   LOGIN
===================================================== */

export async function loginUser(email, password) {

  const { user } = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );

  try {

    // Get the latest Firebase custom claims.
    const tokenResult = await user.getIdTokenResult(true);

    // Get Firestore user profile.
    const snapshot = await getDoc(
      doc(db, "users", user.uid)
    );

    if (!snapshot.exists()) {
      throw new Error(
        "Account profile not found. Contact your administrator."
      );
    }

    const profile = snapshot.data();

    // Check whether account is active.
    if (profile.active !== true) {
      throw new Error(
        "Your account is inactive. Contact your administrator."
      );
    }

    // Validate account role.
    if (
      !["admin", "manager", "staff"].includes(profile.role)
    ) {
      throw new Error(
        "Invalid account role. Contact your administrator."
      );
    }

    // Verify role and business ID against trusted claims.
    if (
      tokenResult.claims.role !== profile.role ||
      tokenResult.claims.businessId !== profile.businessId
    ) {
      throw new Error(
        "Account permissions could not be verified."
      );
    }

    return {
      id: user.uid,
      uid: user.uid,
      ...profile,
    };

  } catch (error) {

    await signOut(auth);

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

  if (
    profile.active !== true ||
    !["admin", "manager", "staff"].includes(profile.role)
  ) {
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

  const ref = doc(collection(db, "products"));

  const batch = writeBatch(db);

  batch.set(ref, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Record opening stock.
  if (Number(data.stock) > 0) {

    batch.set(
      doc(collection(db, "stockMovements")),
      {
        productId: ref.id,
        productName: data.name,
        type: "in",
        reason: "opening stock",
        qty: Number(data.stock),
        balanceAfter: Number(data.stock),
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

  if (!Number.isInteger(Number(delta)) || Number(delta) === 0) {
    throw new Error("Enter a valid stock adjustment quantity.");
  }

  await runTransaction(db, async (tx) => {

    const ref = doc(db, "products", productId);

    const snapshot = await tx.get(ref);

    if (!snapshot.exists()) {
      throw new Error("Product not found.");
    }

    const product = snapshot.data();

    const after = Number(product.stock) + Number(delta);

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

    // Read products before writing.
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

      if (Number(product.stock) < qty) {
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
        before: Number(product.stock),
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
      balanceAfter: Number(product.stock) + quantity,
      by: user.id || user.uid,
      byName: user.name,
    });

    tx.set(purchaseRef, {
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
