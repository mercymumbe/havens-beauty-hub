
import express from "express";
import { verifyUser } from "../middleware/authMiddleware.js";
import openai from "../config/openai.js";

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

// AI chat endpoint
router.post("/chat", verifyUser, async (req, res) => {
  try {
    const { message } = req.body;

    if (
      typeof message !== "string" ||
      !message.trim()
    ) {
      return res.status(400).json({
        error: "Please enter a message.",
      });
    }

    if (message.length > 4000) {
      return res.status(400).json({
        error: "Your message is too long. Maximum is 4000 characters.",
      });
    }

    const response = await openai.responses.create({
      model: "gpt-6.2-sol",
      instructions:
        "You are the AI assistant for Havens Beauty Hub, a beauty products business. Be friendly, professional, clear and helpful. Help users with general questions about beauty products, customer service, business operations and using the inventory system. Do not claim to have accessed inventory, sales or customer records unless data has actually been provided.",
      input: message.trim(),
    });

    return res.json({
      success: true,
      reply: response.output_text,
    });

  } catch (error) {
    console.error("AI chat error:", error);

    return res.status(500).json({
      error: "The AI assistant could not process your message. Please try again.",
    });
  }
});

export default router;
