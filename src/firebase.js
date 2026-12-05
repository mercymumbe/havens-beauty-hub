import { initializeApp } from "firebase/app";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, updateProfile, sendPasswordResetEmail,
} from "firebase/auth";
import {
  getFirestore, doc, getDoc, collection, writeBatch, runTransaction,
  serverTimestamp, increment,
} from "firebase/firestore";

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

/* ---------- date helpers (YYYY-MM-DD, local time) ---------- */
export const today = () => new Date().toLocaleDateString("en-CA");
export const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString("en-CA"); };
export const byNewest = (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);

/* ---------- auth ---------- */
export const authMessage = (e) => ({
  "auth/invalid-credential": "Wrong email or password.",
  "auth/user-not-found": "No account with that email.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/email-already-in-use": "That email is already registered. Log in instead.",
  "auth/weak-password": "Password must be at least 6 characters.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/too-many-requests": "Too many attempts. Try again later.",
  "permission-denied": "You don't have permission to do that.",
}[e.code] || e.message);

/**
 * The FIRST account ever registered becomes the manager (active immediately).
 * Everyone after that registers as staff and stays inactive until a manager approves them in Settings.
 */
export async function registerUser({ name, email, phone, password }) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  try {
    await updateProfile(cred.user, { displayName: name });
    const setup = await getDoc(doc(db, "meta", "setup"));
    const role = setup.exists() ? "staff" : "manager";
    const batch = writeBatch(db);
    batch.set(doc(db, "users", cred.user.uid), {
      name, email, phone: phone || "", role, active: role === "manager",
      prefs: { theme: "light", lowStockAlerts: true }, createdAt: serverTimestamp(),
    });
    if (role === "manager") batch.set(doc(db, "meta", "setup"), { managerUid: cred.user.uid, createdAt: serverTimestamp() });
    await batch.commit();
    if (role === "staff") await signOut(auth); // wait for approval
    return role;
  } catch (e) {
    await cred.user.delete().catch(() => {}); // don't leave an orphan auth account
    throw e;
  }
}

export async function loginUser(email, password) {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  const snap = await getDoc(doc(db, "users", user.uid));
  if (!snap.exists()) { await signOut(auth); throw new Error("Account profile not found. Contact your manager."); }
  if (!snap.data().active) { await signOut(auth); throw new Error("Your account is waiting for manager approval."); }
  return { id: snap.id, ...snap.data() };
}

export const logout = () => signOut(auth);
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);

/* ---------- stock operations (all atomic, all write a stock movement) ---------- */
const movement = (tx, ref, m) =>
  tx.set(doc(collection(db, "stockMovements")), { ...m, ref, date: today(), createdAt: serverTimestamp() });

export async function addProduct(data, user) {
  const ref = doc(collection(db, "products"));
  const batch = writeBatch(db);
  batch.set(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  if (data.stock > 0)
    batch.set(doc(collection(db, "stockMovements")), {
      productId: ref.id, productName: data.name, type: "in", reason: "opening stock", qty: data.stock,
      balanceAfter: data.stock, ref: ref.id, by: user.id, byName: user.name, date: today(), createdAt: serverTimestamp(),
    });
  await batch.commit();
}

export async function adjustStock(productId, delta, reason, user) {
  await runTransaction(db, async (tx) => {
    const ref = doc(db, "products", productId);
    const s = await tx.get(ref);
    const after = s.data().stock + delta;
    if (after < 0) throw new Error("Stock cannot go below zero.");
    tx.update(ref, { stock: increment(delta), updatedAt: serverTimestamp() });
    movement(tx, productId, {
      productId, productName: s.data().name, type: delta >= 0 ? "in" : "out", reason: reason || "adjustment",
      qty: Math.abs(delta), balanceAfter: after, by: user.id, byName: user.name,
    });
  });
}

export async function recordSale(items, user, paymentMethod = "cash") {
  const saleRef = doc(collection(db, "sales"));
  let sale;
  await runTransaction(db, async (tx) => {
    const snaps = await Promise.all(items.map((i) => tx.get(doc(db, "products", i.productId)))); // reads first
    let total = 0, cost = 0;
    const lines = snaps.map((s, k) => {
      if (!s.exists()) throw new Error("A product in the cart no longer exists.");
      const p = s.data(), qty = items[k].qty;
      if (p.stock < qty) throw new Error(`Only ${p.stock} of ${p.name} left in stock.`);
      total += p.price * qty; cost += p.costPrice * qty;
      return { productId: s.id, name: p.name, qty, price: p.price, cost: p.costPrice, before: p.stock };
    });
    lines.forEach((l) => {
      tx.update(doc(db, "products", l.productId), { stock: increment(-l.qty), updatedAt: serverTimestamp() });
      movement(tx, saleRef.id, {
        productId: l.productId, productName: l.name, type: "out", reason: "sale", qty: l.qty,
        balanceAfter: l.before - l.qty, by: user.id, byName: user.name,
      });
    });
    sale = {
      items: lines.map(({ before, ...rest }) => rest), total, cost, profit: total - cost,
      paymentMethod, date: today(), staffId: user.id, staffName: user.name,
    };
    tx.set(saleRef, { ...sale, createdAt: serverTimestamp() });
  });
  return { id: saleRef.id, ...sale, createdAt: new Date() }; // used for the receipt
}

export async function recordPurchase({ supplier, productId, qty, unitCost }, user) {
  const ref = doc(collection(db, "purchases"));
  await runTransaction(db, async (tx) => {
    const pRef = doc(db, "products", productId);
    const s = await tx.get(pRef);
    const p = s.data();
    tx.update(pRef, { stock: increment(qty), costPrice: unitCost, updatedAt: serverTimestamp() });
    movement(tx, ref.id, {
      productId, productName: p.name, type: "in", reason: "purchase", qty,
      balanceAfter: p.stock + qty, by: user.id, byName: user.name,
    });
    tx.set(ref, {
      supplierId: supplier.id, supplierName: supplier.name, productId, productName: p.name,
      qty, unitCost, total: qty * unitCost, date: today(), by: user.id, byName: user.name, createdAt: serverTimestamp(),
    });
  });
}