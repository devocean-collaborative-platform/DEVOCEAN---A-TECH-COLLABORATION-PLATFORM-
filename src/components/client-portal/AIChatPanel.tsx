"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, Bot, Shield, Loader2, BadgeCheck } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Link from "next/link";
import { toast } from "react-hot-toast";

// ── Types ────────────────────────────────────────────────────────

interface AIChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
  postTitle: string;
  postId: string;
  proposals: {
    id: string;
    developer_id: string;
    developer_name: string;
    developer_avatar: string | null;
    developer_domain: string | null;
  }[];
  onApproveProposal: (proposalId: string, developerName: string) => void;
}

interface ChatMessage {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

const PRE_BUILT_QUERIES = [
  { label: "Filter Top 10 Proposals", query: "Filter top 10", color: "cyan" },
  { label: "Filter Top 5 Proposals", query: "Filter top 5", color: "cyan" },
  { label: "Rate All Proposals", query: "Rate all proposals", color: "purple" },
  { label: "Most Relevant Experience", query: "Who has most relevant experience?", color: "blue" },
  { label: "Best Budget Match", query: "Compare budget matches", color: "amber" },
  { label: "Fastest Timeline", query: "Who has the fastest timeline?", color: "green" },
];

const COLOR_MAP: Record<string, string> = {
  cyan: "border-cyan-500/30 bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20",
  purple: "border-purple-500/30 bg-purple-500/10 text-purple-400 hover:bg-purple-500/20",
  blue: "border-blue-500/30 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20",
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20",
  green: "border-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20",
};

// ── Component ────────────────────────────────────────────────────

export default function AIChatPanel({
  isOpen,
  onClose,
  postTitle,
  postId,
  proposals,
  onApproveProposal,
}: AIChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Prevent background scrolling when open
  useEffect(() => {
    if (isOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  // Handle AI Submission
  const handleSend = async (query: string) => {
    if (!query.trim() || isLoading) return;

    const userMsg: ChatMessage = { role: "user", parts: [{ text: query }] };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/ai/analyze-proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_id: postId,
          query: query,
          session_id: sessionId,
          session_messages: messages,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to analyze proposals.");
      }

      const aiMsg: ChatMessage = { role: "model", parts: [{ text: data.response }] };
      setMessages((prev) => [...prev, aiMsg]);
      
      if (data.session_id) setSessionId(data.session_id);

    } catch (err: any) {
      toast.error(err.message || "Error communicating with AI.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input);
    }
  };

  // Helper to find developer ID from mentioned name in AI text
  // This powers the approval button shown underneath AI messages
  const getMentionedDevelopers = (text: string) => {
    return proposals.filter((p) => 
      text.toLowerCase().includes(p.developer_name.toLowerCase())
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          />

          {/* Panel */}
          <motion.div
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-x-0 bottom-0 z-50 flex flex-col w-full h-[95vh] md:h-auto md:max-h-[85vh] md:w-[700px] md:mx-auto md:top-1/2 md:-translate-y-1/2 md:bottom-auto bg-gradient-to-b from-[#161616] via-[#0A0A0A] to-[#111111] border border-cyan-500/30 md:rounded-2xl rounded-t-2xl shadow-2xl overflow-hidden font-openSans"
          >
            {/* ── HEADER ── */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-black/40">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-cyan-400" />
                  <h2 className="font-openSans font-bold text-lg text-white">Gemini AI</h2>
                </div>
                <p className="font-openSans text-xs text-cyan-500/80 mt-0.5 truncate max-w-[250px] md:max-w-[400px]">
                  Analyzing proposals for: {postTitle}
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* ── PRE-BUILT QUERIES ── */}
            <div className="px-6 py-3 border-b border-white/5 bg-black/20 flex gap-2 overflow-x-auto no-scrollbar whitespace-nowrap">
              {PRE_BUILT_QUERIES.map((q) => (
                <button
                  key={q.label}
                  onClick={() => handleSend(q.query)}
                  disabled={isLoading}
                  className={`px-3 py-1.5 rounded-full border text-xs font-openSans transition-all ${COLOR_MAP[q.color]} disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {q.label}
                </button>
              ))}
            </div>

            {/* ── CHAT MESSAGES ── */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 min-h-[300px]">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-gray-500 space-y-4">
                  <Bot className="w-12 h-12 text-cyan-500/30" />
                  <p className="font-openSans text-sm max-w-sm">
                    Select a quick query above or ask a specific question to start analyzing developer proposals.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isUser = msg.role === "user";
                  const text = msg.parts[0].text;
                  const mentionedDevs = !isUser ? getMentionedDevelopers(text) : [];

                  return (
                    <div key={idx} className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
                      {/* Message Bubble */}
                      <div
                        className={`max-w-[90%] md:max-w-[85%] p-4 rounded-2xl ${
                          isUser
                            ? "bg-[#7B2FFF]/18 border border-[#7B2FFF]/30 text-white rounded-br-none"
                            : "bg-white/5 border border-cyan-500/15 text-[#C0C0C0] rounded-bl-none"
                        }`}
                      >
                        {!isUser && (
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-6 h-6 rounded-full bg-cyan-500/20 flex items-center justify-center border border-cyan-500/30">
                              <Bot className="w-3.5 h-3.5 text-cyan-400" />
                            </div>
                            <span className="font-openSans font-medium text-xs text-cyan-400">DEVOCEAN AI</span>
                          </div>
                        )}

                        <div className={`font-openSans text-sm leading-relaxed ${!isUser && "prose prose-invert prose-p:my-1 prose-a:text-cyan-400 prose-strong:text-white max-w-none"}`}>
                          {isUser ? (
                            text
                          ) : (
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
                          )}
                        </div>
                      </div>

                      {/* Developer Mini-Cards & Approval (Only for AI messages) */}
                      {!isUser && mentionedDevs.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-3 max-w-[90%]">
                          {mentionedDevs.map((dev) => (
                            <div key={dev.id} className="flex flex-col gap-2 p-3 bg-black/40 border border-white/10 rounded-xl w-[240px]">
                              <div className="flex items-center gap-3">
                                {dev.developer_avatar ? (
                                  <img src={dev.developer_avatar} alt={dev.developer_name} className="w-8 h-8 rounded-full object-cover border border-white/10" />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center border border-white/10 text-white text-xs font-bold">
                                    {dev.developer_name.charAt(0)}
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <p className="font-openSans text-xs text-white truncate flex items-center gap-1">
                                    {dev.developer_name}
                                    <BadgeCheck className="w-3 h-3 text-blue-400 shrink-0" />
                                  </p>
                                  <p className="font-openSans text-[10px] text-gray-400 truncate">{dev.developer_domain || "Developer"}</p>
                                </div>
                              </div>
                              <div className="flex gap-2 mt-1">
                                <Link 
                                  href={`/profile/developer/${dev.developer_id}`} 
                                  target="_blank"
                                  className="flex-1 text-center py-1.5 px-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-openSans text-gray-300 transition-colors"
                                >
                                  View Profile
                                </Link>
                                <button
                                  onClick={() => onApproveProposal(dev.id, dev.developer_name)}
                                  className="flex-1 text-center py-1.5 px-2 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg text-xs font-openSans text-cyan-400 transition-colors"
                                >
                                  Approve
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              
              {/* Loading State */}
              {isLoading && (
                <div className="flex items-start">
                  <div className="bg-white/5 border border-cyan-500/15 rounded-2xl rounded-bl-none p-4 flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-cyan-500/20 flex items-center justify-center border border-cyan-500/30">
                      <Bot className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <div className="flex items-center gap-1">
                      <motion.div className="w-1.5 h-1.5 rounded-full bg-cyan-500" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0 }} />
                      <motion.div className="w-1.5 h-1.5 rounded-full bg-cyan-500" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }} />
                      <motion.div className="w-1.5 h-1.5 rounded-full bg-cyan-500" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }} />
                    </div>
                    <span className="font-openSans text-xs text-cyan-500/70 ml-2">DEVOCEAN AI is analyzing...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* ── INPUT AREA ── */}
            <div className="p-4 border-t border-white/5 bg-black/40">
              <div className="relative flex items-end gap-2 bg-[#1A1A1A] border border-white/10 rounded-xl p-2 focus-within:border-cyan-500/50 transition-colors">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value.slice(0, 500))}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about proposals... e.g. 'Who has React experience?'"
                  className="flex-1 max-h-[100px] min-h-[44px] bg-transparent border-none text-white placeholder-gray-500 text-sm font-openSans resize-none py-2 px-3 focus:outline-none focus:ring-0"
                  rows={1}
                />
                <div className="flex flex-col items-center gap-1 px-2 pb-1">
                  <span className={`text-[10px] font-openSans ${input.length >= 500 ? "text-red-400" : "text-gray-500"}`}>
                    {input.length}/500
                  </span>
                  <button
                    onClick={() => handleSend(input)}
                    disabled={!input.trim() || isLoading}
                    className="w-8 h-8 rounded-lg bg-cyan-500 text-black flex items-center justify-center hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* ── DISCLAIMER ── */}
              <div className="mt-3 flex items-center justify-center gap-1.5 text-[#444444]">
                <Shield className="w-3 h-3 text-green-500" />
                <span className="font-openSans text-[10px]">
                  AI analysis uses only public profile data. No personal info shared.
                </span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
