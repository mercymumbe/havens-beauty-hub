
import { auth } from "../firebase";

const API_URL = import.meta.env.VITE_AI_API_URL;

export const sendAIMessage = async (message) => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in first.");
  }

  const token = await user.getIdToken();

  const response = await fetch(`${API_URL}/api/ai/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ message }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "AI request failed.");
  }

  return data;
};
