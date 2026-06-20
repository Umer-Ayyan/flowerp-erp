"use client";
import { useState, useRef, useEffect } from "react";
import { MessageCircle, X, Send, Bot, User, Minimize2 } from "lucide-react";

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
  "how do i add a new product": "Go to Inventory → Products → click 'Add Product'. Fill in name, SKU, category, and price. You can also set reorder levels and attach images.",
  "how to create a sales order": "Navigate to Sales → Orders → New Order. Select a customer, add products, set quantities and prices, then click Confirm Order.",
  "how to add employees to payroll": "Go to HR → Employees → Add Employee. After adding, go to HR → Payroll to run payroll for any month.",
  "how to set up a new warehouse": "Go to Inventory → Warehouses → Add Warehouse. Set the name, location, and assign it to your team.",
  "what industries does flowerp support": "FlowERP supports 18 industries including Textile, Pharmaceutical, Freight Forwarding, Manufacturing, Restaurant, Steel, Trading, Real Estate, Rice/Commodity, Paint, Indenting, and more.",
};

function getBotReply(text: string): string {
  const lower = text.toLowerCase().replace(/[?!.]/g, "");
  for (const [key, answer] of Object.entries(BOT_ANSWERS)) {
    if (lower.includes(key) || key.includes(lower.substring(0, 10))) return answer;
  }
  return "Thanks for reaching out! Our team will get back to you shortly. For urgent help, email support@flowerp.com or check our documentation.";
}

function now() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const INITIAL: Message[] = [
  { role: "bot", text: "Hi! 👋 I'm FlowERP Support. How can I help you today?", time: now() },
];

export function SupportChat() {
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>(INITIAL);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && !minimized) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, minimized]);

  const send = (text: string) => {
    if (!text.trim()) return;
    setMessages(m => [...m, { role: "user", text, time: now() }]);
    setInput("");
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMessages(m => [...m, { role: "bot", text: getBotReply(text), time: now() }]);
    }, 1000 + Math.random() * 800);
  };

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => { setOpen(true); setMinimized(false); }}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-2xl shadow-violet-500/30 flex items-center justify-center transition-all duration-300 ${open ? "scale-0 opacity-0" : "scale-100 opacity-100"}`}
        style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}
        aria-label="Open support chat"
      >
        <MessageCircle className="w-6 h-6 text-white" />
        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-green-400 border-2 border-[#0f1117]" />
      </button>

      {/* Chat window */}
      {open && (
        <div className={`fixed bottom-6 right-6 z-50 w-80 sm:w-96 rounded-2xl shadow-2xl shadow-black/50 border border-white/10 overflow-hidden transition-all duration-300 ${minimized ? "h-14" : "h-[520px]"}`}
          style={{ background: "#111827" }}>
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10"
            style={{ background: "linear-gradient(135deg, #7c3aed22, #6d28d911)" }}>
            <div className="w-8 h-8 rounded-full bg-violet-600 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-white">FlowERP Support</p>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-xs text-gray-400">Online</span>
              </div>
            </div>
            <button onClick={() => setMinimized(m => !m)} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors">
              <Minimize2 className="w-3.5 h-3.5 text-gray-400" />
            </button>
            <button onClick={() => setOpen(false)} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors">
              <X className="w-3.5 h-3.5 text-gray-400" />
            </button>
          </div>

          {!minimized && (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3" style={{ height: "340px" }}>
                {messages.map((msg, i) => (
                  <div key={i} className={`flex gap-2 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                    <div className={`w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center ${msg.role === "bot" ? "bg-violet-600" : "bg-gray-700"}`}>
                      {msg.role === "bot" ? <Bot className="w-3.5 h-3.5 text-white" /> : <User className="w-3.5 h-3.5 text-white" />}
                    </div>
                    <div className={`max-w-[75%] ${msg.role === "user" ? "items-end" : "items-start"} flex flex-col`}>
                      <div className={`px-3 py-2 rounded-2xl text-sm leading-relaxed ${msg.role === "bot" ? "bg-white/[0.06] text-gray-200 rounded-tl-sm" : "text-white rounded-tr-sm"}`}
                        style={msg.role === "user" ? { background: "linear-gradient(135deg, #7c3aed, #6d28d9)" } : {}}>
                        {msg.text}
                      </div>
                      <span className="text-[10px] text-gray-600 mt-1 px-1">{msg.time}</span>
                    </div>
                  </div>
                ))}
                {typing && (
                  <div className="flex gap-2">
                    <div className="w-7 h-7 rounded-full bg-violet-600 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-3.5 h-3.5 text-white" />
                    </div>
                    <div className="bg-white/[0.06] rounded-2xl rounded-tl-sm px-3 py-2.5 flex gap-1">
                      {[0, 1, 2].map(i => (
                        <span key={i} className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                      ))}
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Quick replies */}
              <div className="px-3 pb-2 flex gap-1.5 flex-wrap">
                {messages.length <= 1 && QUICK_REPLIES.slice(0, 3).map(q => (
                  <button key={q} onClick={() => send(q)}
                    className="text-xs px-2.5 py-1 rounded-full border border-violet-500/30 text-violet-300 hover:bg-violet-500/10 transition-colors truncate max-w-[160px]">
                    {q}
                  </button>
                ))}
              </div>

              {/* Input */}
              <div className="p-3 border-t border-white/10 flex gap-2">
                <input
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && send(input)}
                  placeholder="Type a message..."
                  className="flex-1 bg-white/[0.05] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                <button onClick={() => send(input)} disabled={!input.trim()}
                  className="w-9 h-9 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 flex items-center justify-center transition-colors">
                  <Send className="w-4 h-4 text-white" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
