
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import "./config/firebase.js";
import aiRoutes from "./routes/aiRoutes.js";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 5000;

// Allow communication with React
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Read JSON requests
app.use(express.json({ limit: "1mb" }));

// Test backend
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Havens Beauty Hub AI Server is running!",
  });
});

// AI routes
app.use("/api/ai", aiRoutes);

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found.",
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Havens AI Server running on port ${PORT}`);
});
