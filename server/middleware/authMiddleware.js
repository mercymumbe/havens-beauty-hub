
import { auth, db } from "../config/firebase.js";

const ALLOWED_ROLES = ["admin", "manager", "staff"];

export const verifyUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Please log in to use the AI assistant.",
      });
    }

    const token = authHeader.split(" ")[1];

    // Verify Firebase login token
    const decodedToken = await auth.verifyIdToken(token);

    // Retrieve user profile from Firestore
    const userRef = await db
      .collection("users")
      .doc(decodedToken.uid)
      .get();

    if (!userRef.exists) {
      return res.status(403).json({
        error: "User profile not found.",
      });
    }

    const user = userRef.data();

    // Check account status
    if (user.active !== true || user.status !== "active") {
      return res.status(403).json({
        error: "Your account is not active.",
      });
    }

    // Check user role
    if (!ALLOWED_ROLES.includes(user.role)) {
      return res.status(403).json({
        error: "You are not authorized to use the AI assistant.",
      });
    }

    // Check business access
    if (user.businessId !== process.env.BUSINESS_ID) {
      return res.status(403).json({
        error: "Business access denied.",
      });
    }

    req.user = {
      uid: decodedToken.uid,
      name: user.name,
      email: user.email,
      role: user.role,
      businessId: user.businessId,
    };

    next();
  } catch (error) {
    console.error("Authentication error:", error.message);

    return res.status(401).json({
      error: "Invalid or expired login session.",
    });
  }
};
