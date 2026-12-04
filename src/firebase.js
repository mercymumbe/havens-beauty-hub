// ==========================================
// 1. IMPORT FIREBASE FUNCTIONS
// ==========================================

import { initializeApp } from "firebase/app";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "firebase/auth";

import {
  getFirestore,
  doc,
  getDoc,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  setDoc,
  serverTimestamp
} from "firebase/firestore";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "firebase/storage";


// ==========================================
// 2. FIREBASE CONFIGURATION
// ==========================================

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};


// ==========================================
// 3. INITIALIZE FIREBASE
// ==========================================

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);


// ==========================================
// 4. AUTHENTICATION HELPERS
// ==========================================

// Register user in Firebase Authentication
export const registerUser = async (email, password, fullName) => {
  const userCredential = await createUserWithEmailAndPassword(
    auth,
    email,
    password
  );

  await updateProfile(userCredential.user, {
    displayName: fullName
  });

  return userCredential.user;
};


// Login user
export const loginUser = async (email, password) => {
  const userCredential = await signInWithEmailAndPassword(
    auth,
    email,
    password
  );

  const user = userCredential.user;

  // Retrieve user profile from Firestore
  const userDoc = await getDoc(doc(db, "users", user.uid));

  if (!userDoc.exists()) {
    await signOut(auth);
    throw new Error("User profile not found.");
  }

  const userData = userDoc.data();

  if (!["manager", "staff"].includes(userData.role)) {
    await signOut(auth);
    throw new Error("Invalid user role.");
  }

  return {
    uid: user.uid,
    ...userData
  };
};


// Logout user
export const logoutUser = async () => {
  await signOut(auth);
};


// Get currently logged-in user
export const getCurrentUser = () => auth.currentUser;


// Listen for authentication changes
export const listenToAuthChanges = (callback) => {
  return onAuthStateChanged(auth, callback);
};


// Get user profile
export const getUserProfile = async (uid) => {
  const userDoc = await getDoc(doc(db, "users", uid));

  if (!userDoc.exists()) {
    return null;
  }

  return {
    uid: userDoc.id,
    ...userDoc.data()
  };
};


// ==========================================
// 5. FIRESTORE COLLECTION HELPER
// ==========================================

// All business records are stored under businesses/{businessId}
const businessCollection = (businessId, collectionName) => {
  return collection(db, "businesses", businessId, collectionName);
};


// ==========================================
// 6. PRODUCTS HELPERS
// ==========================================

// Get all products
export const getProducts = async (businessId) => {
  const snapshot = await getDocs(
    businessCollection(businessId, "products")
  );

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));
};


// Add product
export const addProduct = async (businessId, productData) => {
  return addDoc(
    businessCollection(businessId, "products"),
    {
      ...productData,
      businessId,
      createdAt: serverTimestamp()
    }
  );
};


// Update product
export const updateProduct = async (businessId, productId, productData) => {
  return updateDoc(
    doc(db, "businesses", businessId, "products", productId),
    {
      ...productData,
      updatedAt: serverTimestamp()
    }
  );
};


// Delete product
export const deleteProduct = async (businessId, productId) => {
  return deleteDoc(
    doc(db, "businesses", businessId, "products", productId)
  );
};


// ==========================================
// 7. STOCK MOVEMENTS HELPERS
// ==========================================

// Get stock movements
export const getStockMovements = async (businessId) => {
  const snapshot = await getDocs(
    query(
      businessCollection(businessId, "stockMovements"),
      orderBy("createdAt", "desc")
    )
  );

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));
};


// Add stock movement
export const addStockMovement = async (businessId, movementData) => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in first.");
  }

  return addDoc(
    businessCollection(businessId, "stockMovements"),
    {
      ...movementData,
      businessId,
      createdBy: user.uid,
      createdAt: serverTimestamp()
    }
  );
};


// ==========================================
// 8. SALES HELPERS
// ==========================================

// Get sales based on user role
export const getSales = async (businessId, role) => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in first.");
  }

  const salesRef = businessCollection(businessId, "sales");

  const salesQuery =
    role === "manager"
      ? query(salesRef, orderBy("createdAt", "desc"))
      : query(
          salesRef,
          where("createdBy", "==", user.uid),
          orderBy("createdAt", "desc")
        );

  const snapshot = await getDocs(salesQuery);

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));
};


// Add sale record
export const addSale = async (businessId, saleData) => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in first.");
  }

  return addDoc(
    businessCollection(businessId, "sales"),
    {
      ...saleData,
      businessId,
      createdBy: user.uid,
      createdAt: serverTimestamp()
    }
  );
};


// ==========================================
// 9. DAILY SALES HELPERS
// ==========================================

// Get daily sales
export const getDailySales = async (businessId, role) => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in first.");
  }

  const dailySalesRef = businessCollection(businessId, "dailySales");

  const dailySalesQuery =
    role === "manager"
      ? query(dailySalesRef, orderBy("date", "desc"))
      : query(
          dailySalesRef,
          where("createdBy", "==", user.uid),
          orderBy("date", "desc")
        );

  const snapshot = await getDocs(dailySalesQuery);

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));
};


// ==========================================
// 10. PURCHASES HELPERS
// ==========================================

export const getPurchases = async (businessId) => {
  const snapshot = await getDocs(
    businessCollection(businessId, "purchases")
  );

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));
};


// Add purchase record
export const addPurchase = async (businessId, purchaseData) => {
  return addDoc(
    businessCollection(businessId, "purchases"),
    {
      ...purchaseData,
      businessId,
      createdAt: serverTimestamp()
    }
  );
};


// ==========================================
// 11. SUPPLIERS HELPERS
// ==========================================

export const getSuppliers = async (businessId) => {
  const snapshot = await getDocs(
    businessCollection(businessId, "suppliers")
  );

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));
};


export const addSupplier = async (businessId, supplierData) => {
  return addDoc(
    businessCollection(businessId, "suppliers"),
    {
      ...supplierData,
      businessId,
      createdAt: serverTimestamp()
    }
  );
};


// ==========================================
// 12. CATEGORIES HELPERS
// ==========================================

export const getCategories = async (businessId) => {
  const snapshot = await getDocs(
    businessCollection(businessId, "categories")
  );

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));
};


export const addCategory = async (businessId, categoryData) => {
  return addDoc(
    businessCollection(businessId, "categories"),
    {
      ...categoryData,
      businessId,
      createdAt: serverTimestamp()
    }
  );
};


// ==========================================
// 13. PROFILE & SETTINGS HELPERS
// ==========================================

// Update user profile
export const updateUserProfile = async (uid, profileData) => {
  return updateDoc(doc(db, "users", uid), {
    ...profileData,
    updatedAt: serverTimestamp()
  });
};


// Update personal preferences
export const updateUserPreferences = async (
  businessId,
  uid,
  preferences
) => {
  if (auth.currentUser?.uid !== uid) {
    throw new Error("You can only update your own preferences.");
  }

  return setDoc(
    doc(db, "businesses", businessId, "userPreferences", uid),
    {
      ...preferences,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
};


// ==========================================
// 14. STORAGE HELPERS
// ==========================================

// Upload product image
export const uploadProductImage = async (file, businessId) => {
  if (!file) {
    throw new Error("Please select an image.");
  }

  const imageRef = ref(
    storage,
    `businesses/${businessId}/products/${Date.now()}-${file.name}`
  );

  await uploadBytes(imageRef, file);

  return getDownloadURL(imageRef);
};


// Upload profile image
export const uploadProfileImage = async (file, uid) => {
  if (!file) {
    throw new Error("Please select an image.");
  }

  const imageRef = ref(
    storage,
    `users/${uid}/profile-${Date.now()}-${file.name}`
  );

  await uploadBytes(imageRef, file);

  return getDownloadURL(imageRef);
};


// Delete image
export const deleteImage = async (imagePath) => {
  return deleteObject(ref(storage, imagePath));
};