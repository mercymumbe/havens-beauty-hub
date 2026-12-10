
import { useEffect, useRef, useState } from "react";

import { sendAIMessage } from "../services/aiService";

import {
  Bot,
  MessageCircle,
  Send,
  X,
  Loader2,
  User,
  Trash2,
} from "lucide-react";

const AIChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);

  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hello! Welcome to Havens Beauty Hub. How can I help you today?",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, [messages, loading, isOpen]);

  const handleSend = async (e) => {
    e.preventDefault();

    const message = input.trim();

    if (!message || loading) return;

    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content: message,
      },
    ]);

    setInput("");
    setLoading(true);

    try {
      const result = await sendAIMessage(message);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            result.reply || "I couldn't generate a response.",
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Sorry, something went wrong: ${error.message}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    if (loading) return;

    setMessages([
      {
        role: "assistant",
        content:
          "Hello! Welcome to Havens Beauty Hub. How can I help you today?",
      },
    ]);
  };

  return (
    <>
      {/* FLOATING AI BUTTON */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          title="Chat with Havens AI"
          className="fixed bottom-6 right-6 z-[100] flex h-14 w-14 items-center justify-center rounded-full bg-[#7135A0] text-white shadow-xl transition hover:scale-105 hover:bg-[#5B2785]"
        >
          <MessageCircle size={25} />

          <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-green-400" />
        </button>
      )}

      {/* CHAT WINDOW */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-[100] flex h-[min(600px,calc(100vh-48px))] w-[min(380px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-2xl">

          {/* HEADER */}
          <div className="flex shrink-0 items-center justify-between bg-[#321047] px-4 py-4 text-white">

            <div className="flex items-center gap-3">
            

              <div>
               <h2 className="text-base font-bold tracking-wide text-white">
            HAVENS{" "}
            <span className="text-[#D6A84F]">
              BEAUTY HUB
            </span>
          </h2>

                
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={clearChat}
                disabled={loading}
                title="Clear conversation"
                className="rounded-lg p-2 text-purple-200 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
              >
                <Trash2 size={17} />
              </button>

              <button
                onClick={() => setIsOpen(false)}
                title="Close chat"
                className="rounded-lg p-2 text-purple-200 transition hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* MESSAGES */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-[#FAF8FC] p-4">

            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex items-start gap-2 ${
                  message.role === "user"
                    ? "flex-row-reverse"
                    : ""
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    message.role === "user"
                      ? "bg-purple-700 text-white"
                      : "bg-purple-100 text-purple-700"
                  }`}
                >
                  {message.role === "user" ? (
                    <User size={16} />
                  ) : (
                    <Bot size={17} />
                  )}
                </div>

                <div
                  className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2.5 text-sm leading-6 ${
                    message.role === "user"
                      ? "rounded-tr-sm bg-purple-700 text-white"
                      : "rounded-tl-sm border border-purple-100 bg-white text-gray-800 shadow-sm"
                  }`}
                >
                  {message.content}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2">
               

                <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs text-gray-500 shadow-sm">
                  <Loader2 size={15} className="animate-spin" />
                  Havens AI is thinking...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* MESSAGE INPUT */}
          <form
            onSubmit={handleSend}
            className="shrink-0 border-t border-purple-100 bg-white p-3"
          >
            <div className="flex items-center gap-2 rounded-xl border border-purple-200 bg-gray-50 p-2 focus-within:border-purple-500 focus-within:ring-2 focus-within:ring-purple-100">

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Havens anything..."
                disabled={loading}
                className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-gray-800 outline-none placeholder:text-gray-400"
              />

              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#7135A0] text-white transition hover:bg-[#5B2785] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send size={17} />
              </button>
            </div>
          </form>

        </div>
      )}
    </>
  );
};

export default AIChatWidget;
