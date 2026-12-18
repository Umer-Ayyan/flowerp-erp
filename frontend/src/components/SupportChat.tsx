"use client";
import { useState, useRef, useEffect } from "react";
import { MessageCircle, X, Send, LifeBuoy } from "lucide-react";

interface Message {
  role: "user" | "bot";
  text: string;
  time: string;
}

const QUICK_REPLIES = [
  "How do I add a new product?",
  "How to create a sales order?",
  "How to add employees to payroll?",
  "How to set up a new warehouse?",
  "What industries does FlowERP support?",
];

const BOT_ANSWERS: Record<string, string> = {
  "how do i add a new product": "Go to Inventory, then Products, then Add Product. Fill in name, SKU, category and price. You can also set reorder levels and attach images.",
  "how to create a sales order": "Go to Sales, then Orders, then New Order. Select a customer, add products, set quantities and prices, then confirm the order.",
  "how to add employees to payroll": "Go to HR, then Employees, then Add Employee. After adding, go to HR, then Payroll to run payroll for any month.",
  "how to set up a new warehouse": "Go to Inventory, then Warehouses, then Add Warehouse. Set the name and location, and assign it to your team.",
  "what industries does flowerp support": "FlowERP supports 18 industries including Textile, Pharmaceutical, Freight Forwarding, Manufacturing, Restaurant, Steel, Trading, Real Estate, Rice and Commodity, Paint, Indenting and more.",
};

function getBotReply(text: string): string {
  const lower = text.toLowerCase().replace(/[?!.]/g, "");
  for (const [key, answer] of Object.entries(BOT_ANSWERS)) {
    if (lower.includes(key) || key.includes(lower.substring(0, 10))) return answer;
  }
  return "Thanks for reaching out. Our team will get back to you shortly. For urgent help, email hello@codelabs.space.";
}

function now() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function SupportChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "bot", text: "Hello, this is FlowERP Support. How can we help you today?", time: now() },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const send = (text: string) => {
    if (!text.trim()) return;
    setMessages((m) => [...m, { role: "user", text, time: now() }]);
    setInput("");
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMessages((m) => [...m, { role: "bot", text: getBotReply(text), time: now() }]);
    }, 700);
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-[#101828] px-4 py-3 text-sm font-medium text-white shadow-lg transition hover:bg-[#1d2939]"
        aria-label="Open support chat"
      >
        <MessageCircle className="h-5 w-5" />
        Support
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 flex h-[520px] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
      <div className="flex items-center gap-3 bg-[#101828] px-4 py-3 text-white">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
          <LifeBuoy className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold">FlowERP Support</p>
          <p className="text-xs text-gray-300">Typically replies within a day</p>
        </div>
        <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 transition hover:bg-white/10" aria-label="Close support chat">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-gray-50 p-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className="max-w-[80%]">
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "rounded-br-sm bg-[#101828] text-white"
                    : "rounded-bl-sm border border-gray-200 bg-white text-gray-800"
                }`}
              >
                {msg.text}
              </div>
              <p className={`mt-1 px-1 text-[10px] text-gray-400 ${msg.role === "user" ? "text-right" : ""}`}>{msg.time}</p>
            </div>
          </div>
        ))}
        {typing && <p className="px-1 text-xs text-gray-400">Support is typing...</p>}
        <div ref={bottomRef} />
      </div>

      {messages.length <= 1 && (
        <div className="flex flex-wrap gap-1.5 border-t border-gray-100 bg-white px-3 py-2.5">
          {QUICK_REPLIES.slice(0, 3).map((q) => (
            <button
              key={q}
              onClick={() => send(q)}
              className="rounded-full border border-gray-200 px-2.5 py-1 text-xs text-gray-600 transition hover:border-gray-400 hover:text-gray-900"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-t border-gray-200 bg-white p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send(input)}
          placeholder="Type a message..."
          className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-400 focus:outline-none"
        />
        <button
          onClick={() => send(input)}
          disabled={!input.trim()}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF5A00] transition hover:bg-[#e04e00] disabled:opacity-40"
          aria-label="Send message"
        >
          <Send className="h-4 w-4 text-white" />
        </button>
      </div>
    </div>
  );
}
