
import express from "express";
import { verifyUser } from "../middleware/authMiddleware.js";

const router = express.Router();

// Test authenticated AI access
router.get("/test", verifyUser, (req, res) => {
  res.json({
    success: true,
    message: "Havens Beauty Hub AI backend is connected!",
    user: {
      name: req.user.name,
      role: req.user.role,
    },
  });
});

export default router;
