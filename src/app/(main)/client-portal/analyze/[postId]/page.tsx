"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Bot, ChevronLeft, Loader2, Send, Sparkles, User, Trash2, 
  Search, LayoutGrid, FileText, Users, History, Settings, 
  HelpCircle, Sun, Moon, Paperclip, ChevronRight,
  Briefcase, Zap, BarChart3, Star, PanelLeftClose, PanelLeft,
  Filter, Target, ZapOff, DollarSign, MessageSquare, Lightbulb, ExternalLink
} from "lucide-react";
import { analyzeProposalsWithAI } from "@/app/actions/ai-analyzer";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { useUserStore } from "@/store/useUserStore";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function AIAnalysisPage() {
  const params = useParams();
  const router = useRouter();
  const postId = params?.postId as string;
  const { profile } = useUserStore();
  
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isAnalyzing]);

  // Handle mobile responsive sidebar
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setIsSidebarOpen(false);
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleAnalyze = async (e?: React.FormEvent, customQuery?: string) => {
    e?.preventDefault();
    const finalQuery = customQuery || query;
    
    if (!postId) {
      toast.error("Project ID not found.");
      return;
    }

    if (!finalQuery.trim()) return;

    const userMessage: Message = { role: "user", content: finalQuery };
    setMessages((prev) => [...prev, userMessage]);
    setQuery("");
    setIsAnalyzing(true);

    try {
      const result = await analyzeProposalsWithAI(postId, finalQuery, messages);
      if (result.error) {
        toast.error(result.error);
        setMessages((prev) => [...prev, { role: "assistant", content: `Error: ${result.error}` }]);
      } else if (result.response) {
        setMessages((prev) => [...prev, { role: "assistant", content: result.response! }]);
      }
    } catch (err: any) {
      toast.error("Analysis failed.");
      setMessages((prev) => [...prev, { role: "assistant", content: "I encountered an error while analyzing the proposals." }]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleClearChat = () => {
    if (window.confirm("Are you sure you want to clear your chat history? This cannot be undone.")) {
      setMessages([{
        role: "assistant",
        content: "Hello! I'm your DevOcean Analyst. I've indexed the top 50 proposals for your project. How can I help you analyze them today?"
      }]);
      if (postId) {
        localStorage.removeItem(`devocean_chat_${postId}`);
      }
      toast.success("Chat history cleared.");
    }
  };

  const [hasPostIdError, setHasPostIdError] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!postId) {
        setHasPostIdError(true);
      }
    }, 5000); // 5 seconds safety
    return () => clearTimeout(timer);
  }, [postId]);
  
  // ─── CHAT PERSISTENCE (Local Storage 3-Day TTL) ───
  useEffect(() => {
    if (!postId) return;
    
    const STORAGE_KEY = `devocean_chat_${postId}`;
    const stored = localStorage.getItem(STORAGE_KEY);
    
    if (stored) {
      try {
        const { messages: savedMessages, timestamp } = JSON.parse(stored);
        const ageInMs = Date.now() - timestamp;
        const threeDaysInMs = 3 * 24 * 60 * 60 * 1000;
        
        if (ageInMs < threeDaysInMs && Array.isArray(savedMessages) && savedMessages.length > 0) {
          setMessages(savedMessages);
          return;
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch (e) {
        console.error("Failed to parse stored chat:", e);
      }
    }
    
    // Default greeting if no valid history found
    setMessages([{
      role: "assistant",
      content: "Hello! I'm your DevOcean Analyst. I've indexed the top 50 proposals for your project. How can I help you analyze them today?"
    }]);
  }, [postId]);

  useEffect(() => {
    if (postId && messages.length > 0) {
      const STORAGE_KEY = `devocean_chat_${postId}`;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        messages,
        timestamp: Date.now()
      }));
    }
  }, [postId, messages]);

  if (!postId || hasPostIdError) {
    return (
      <div className="fixed inset-0 bg-black flex flex-col items-center justify-center text-white p-6 text-center">
        {hasPostIdError ? (
          <>
            <Bot className="w-12 h-12 text-red-500 mb-4" />
            <h2 className="text-xl font-bold mb-2">Project ID missing</h2>
            <p className="text-slate-400 text-sm mb-6">We couldn't identify which proposals to analyze.</p>
            <button onClick={() => router.push('/client-portal')} className="px-6 py-2 bg-brand-purple rounded-full font-bold">
              Return to Portal
            </button>
          </>
        ) : (
          <>
            <Loader2 className="w-8 h-8 animate-spin text-brand-cyan mb-4" />
            <p className="text-xs uppercase tracking-widest opacity-40">Initializing Analyst...</p>
          </>
        )}
      </div>
    );
  }

  const smartPrompts = [
    "Hello!",
    "Why hire the top candidate?",
    "Identify common weaknesses",
    "Draft interview questions",
    "Check stack compatibility"
  ];

  return (
    <div 
      suppressHydrationWarning
      className={`fixed inset-0 flex font-openSans transition-colors duration-300 ${isDarkMode ? 'bg-[#0A0A0A] text-white' : 'bg-[#F9FAFB] text-slate-900'}`}
    >
      
      {/* ═══ LEFT SIDEBAR ═══ */}
      <AnimatePresence mode="wait">
        {isSidebarOpen && (
          <motion.aside 
            initial={{ x: -260, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -260, opacity: 0 }}
            className={`fixed lg:relative z-40 h-full border-r flex flex-col w-64 ${isDarkMode ? 'bg-[#0F0F0F] border-white/5' : 'bg-white border-slate-200 shadow-xl'}`}
          >
            <div className="p-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-purple to-brand-cyan flex items-center justify-center">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <span className="font-bold text-lg tracking-tight">DevOcean Analyst</span>
              </div>
              <button 
                onClick={() => setIsSidebarOpen(false)} 
                className="p-2 hover:bg-white/5 rounded-lg transition-colors group"
                title="Hide Sidebar"
              >
                <PanelLeftClose className="w-5 h-5 opacity-40 group-hover:opacity-100 transition-opacity" />
              </button>
            </div>



            <nav className="flex-1 px-3 space-y-1">
              {[
                { name: 'AI Analyst', icon: Bot, active: true },
                { name: 'Back to Portal', icon: ChevronLeft, href: '/client-portal' },
              ].map((item) => (
                <button 
                  key={item.name}
                  onClick={() => item.href && router.push(item.href)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors ${item.active ? (isDarkMode ? 'bg-brand-purple/10 text-brand-purple font-bold' : 'bg-brand-purple/5 text-brand-purple font-bold') : (isDarkMode ? 'text-slate-400 hover:bg-white/5 hover:text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900')}`}
                >
                  <div className="flex items-center gap-3">
                    <item.icon className="w-4 h-4" />
                    {item.name}
                  </div>
                </button>
              ))}
            </nav>

            <div className="px-4 py-4 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-30 px-2 mb-2">Workspace Actions</p>
              <button 
                onClick={() => router.push('/client-portal/create-post')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs transition-all ${isDarkMode ? 'hover:bg-white/5 text-slate-400 hover:text-white' : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Create New Post
              </button>
              <button 
                onClick={() => router.push('/settings')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs transition-all ${isDarkMode ? 'hover:bg-white/5 text-slate-400 hover:text-white' : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'}`}
              >
                <Settings className="w-3.5 h-3.5" />
                Settings
              </button>
            </div>

            <div className="p-4 border-t border-white/5 space-y-4">
              <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 dark:bg-white/5">
                <button 
                  onClick={() => setIsDarkMode(false)}
                  className={`flex-1 flex items-center justify-center gap-2 py-1.5 rounded-lg text-xs transition-all ${!isDarkMode ? 'bg-white shadow-sm text-brand-purple font-bold' : 'text-slate-500'}`}
                >
                  <Sun className="w-3.5 h-3.5" /> Light
                </button>
                <button 
                  onClick={() => setIsDarkMode(true)}
                  className={`flex-1 flex items-center justify-center gap-2 py-1.5 rounded-lg text-xs transition-all ${isDarkMode ? 'bg-[#1A1A1A] text-brand-cyan font-bold' : 'text-slate-500'}`}
                >
                  <Moon className="w-3.5 h-3.5" /> Dark
                </button>
              </div>

              {/* REAL-TIME CLIENT PROFILE DISPLAY */}
              <div className={`flex items-center gap-3 p-2.5 rounded-2xl transition-all border ${isDarkMode ? 'bg-white/5 border-white/5 hover:bg-white/10' : 'bg-slate-50 border-slate-200 hover:border-brand-purple/30'} group cursor-pointer`}>
                <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-brand-purple/20 flex-shrink-0 relative">
                  {profile?.avatar_url ? (
                    <img 
                      src={profile.avatar_url} 
                      alt={profile.full_name || "Client"} 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-brand-purple flex items-center justify-center text-white font-bold text-sm">
                      {profile?.full_name?.charAt(0) || "C"}
                    </div>
                  )}
                  <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-[#0F0F0F] rounded-full" />
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="text-[13px] font-bold truncate tracking-tight font-openSans">{profile?.full_name || "Client User"}</p>
                  <p className="text-[10px] opacity-40 truncate uppercase tracking-widest font-medium font-openSans">Verified Client</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 opacity-20 group-hover:opacity-100 transition-all group-hover:translate-x-0.5" />
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ═══ MAIN CHAT AREA ═══ */}
      <main className="flex-1 flex flex-col relative overflow-hidden h-full font-openSans">
        {/* Top Header */}
        <header 
          suppressHydrationWarning
          className={`px-8 py-4 flex items-center justify-between border-b shrink-0 ${isDarkMode ? 'border-white/5 bg-[#0A0A0A]' : 'border-slate-200 bg-white'}`}
        >
          <div className="flex items-center gap-4">
            {!isSidebarOpen && (
              <button 
                onClick={() => setIsSidebarOpen(true)} 
                className="p-2 hover:bg-brand-purple/10 rounded-lg text-brand-purple transition-colors flex items-center gap-2 group"
              >
                <PanelLeft className="w-5 h-5" />
                <span className="text-xs font-bold hidden md:inline opacity-0 group-hover:opacity-100 transition-opacity">Show Sidebar</span>
              </button>
            )}
            <div>
              <h2 className="font-bold text-lg font-openSans">AI Smart Analyst</h2>
              <p className="text-[10px] opacity-40 uppercase tracking-tighter font-openSans">Real-time Proposal Intelligence</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
             <button 
               onClick={handleClearChat}
               title="Clear Chat History"
               className={`p-2 rounded-lg transition-colors ${isDarkMode ? 'hover:bg-red-500/10 text-red-500/60 hover:text-red-500' : 'hover:bg-red-50 hover:text-red-600 text-slate-400'}`}
             >
                <Trash2 className="w-5 h-5" />
             </button>
             <button className={`p-2 rounded-lg transition-colors ${isDarkMode ? 'hover:bg-white/5 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}>
                <ExternalLink className="w-5 h-5" />
             </button>
             <HelpCircle className="w-5 h-5 opacity-40 cursor-pointer hover:opacity-100 transition-opacity" />
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col items-center">
          <div className="w-full max-w-5xl flex-1 flex flex-col py-12 px-6">
            <AnimatePresence initial={false}>
              {messages.length === 0 ? (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex-1 flex flex-col items-center justify-center text-center"
                >
                  <div className="w-16 h-16 rounded-2xl bg-brand-purple/10 flex items-center justify-center mb-6">
                    <Sparkles className="w-8 h-8 text-brand-purple" />
                  </div>
                  <h1 className="text-3xl md:text-4xl font-black mb-4 tracking-tight">
                    How can I help you hire?
                  </h1>
                  <p className="text-sm md:text-base text-slate-500 mb-12 max-w-md font-openSans">
                    Analyze project proposals instantly. Select a shortcut below or ask anything about your candidates.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                    {[
                      { 
                        text: "Summarize all proposals", 
                        desc: "Get a high-level overview of candidates", 
                        icon: BarChart3, 
                        color: "text-orange-500 bg-orange-500/10" 
                      },
                      { 
                        text: "Find top 3 developers", 
                        desc: "Rank the most qualified applicants", 
                        icon: Target, 
                        color: "text-blue-500 bg-blue-500/10" 
                      },
                      { 
                        text: "Check budget feasibility", 
                        desc: "Compare asks against your project budget", 
                        icon: DollarSign, 
                        color: "text-green-500 bg-green-500/10" 
                      },
                      { 
                        text: "Identify tech mismatches", 
                        desc: "Flag candidates lacking required stack", 
                        icon: ZapOff, 
                        color: "text-pink-500 bg-pink-500/10" 
                      }
                    ].map((card) => (
                      <button
                        key={card.text}
                        onClick={() => handleAnalyze(undefined, card.text)}
                        className={`flex flex-col items-start text-left p-5 rounded-2xl border transition-all hover:scale-[1.02] active:scale-[0.98] ${isDarkMode ? 'bg-[#121212] border-white/5 hover:border-brand-purple/40 shadow-2xl' : 'bg-white border-slate-200 hover:border-brand-purple/30 shadow-sm'}`}
                      >
                        <div className={`p-2 rounded-lg mb-3 ${card.color}`}>
                          <card.icon className="w-4 h-4" />
                        </div>
                        <p className="font-bold text-[15px] mb-1">{card.text}</p>
                        <p className="text-[11px] opacity-40 line-clamp-1">{card.desc}</p>
                      </button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <div className="space-y-10 w-full">
                  {messages.map((msg, idx) => (
                    <motion.div 
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex gap-4 sm:gap-6 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-1 shadow-sm ${msg.role === 'assistant' ? 'bg-brand-cyan/10 text-brand-cyan' : 'bg-brand-purple/10 text-brand-purple'}`}>
                        {msg.role === 'assistant' ? <Bot className="w-6 h-6" /> : <User className="w-6 h-6" />}
                      </div>
                      
                      <div className={`
                        max-w-[85%] px-6 py-4 rounded-2xl leading-relaxed text-[13px]
                        ${msg.role === 'user' 
                          ? (isDarkMode ? 'bg-brand-purple/20 text-white border border-brand-purple/30' : 'bg-brand-purple text-white shadow-lg shadow-brand-purple/20') 
                          : (isDarkMode ? 'bg-white/5 text-slate-200 border border-white/5' : 'bg-white border border-slate-200 text-slate-700 shadow-sm')
                        }
                      `}>
                        {msg.role === 'user' ? (
                          <p>{msg.content}</p>
                        ) : (
                          <div className="prose prose-sm dark:prose-invert max-w-none prose-p:leading-relaxed prose-p:text-[13px] prose-li:text-[13px] prose-pre:bg-[#050505] prose-pre:border prose-pre:border-white/5">
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                  
                  {isAnalyzing && (
                    <div className="flex gap-6 justify-start">
                      <div className="w-10 h-10 rounded-xl bg-brand-cyan/10 flex items-center justify-center flex-shrink-0">
                        <Loader2 className="w-6 h-6 text-brand-cyan animate-spin" />
                      </div>
                      <div className={`rounded-2xl px-6 py-4 flex items-center gap-3 ${isDarkMode ? 'bg-white/5 border border-white/5' : 'bg-slate-50 border border-slate-200'}`}>
                        <div className="flex gap-1">
                          <span className="w-1.5 h-1.5 bg-brand-cyan/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-1.5 h-1.5 bg-brand-cyan/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-1.5 h-1.5 bg-brand-cyan/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        <span className="text-xs font-bold uppercase tracking-wider opacity-60">Intelligence Syncing...</span>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} className="h-32" />
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Input Box */}
        <footer className={`p-4 md:p-8 shrink-0 ${isDarkMode ? 'bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A] to-transparent' : 'bg-gradient-to-t from-white via-white to-transparent'}`}>
          <div className="max-w-5xl mx-auto relative">
            
            {/* SMART PROMPTS BAR */}
            <div className="flex items-center gap-2 mb-4 overflow-x-auto no-scrollbar pb-1 px-1">
              <div className="flex items-center gap-1.5 text-brand-purple mr-2 shrink-0">
                <Lightbulb className="w-3.5 h-3.5 fill-current" />
                 <span className="text-[10px] font-bold uppercase tracking-wider font-openSans">Smart Suggestions:</span>
              </div>
              {smartPrompts.map((p) => (
                <button 
                  key={p}
                  onClick={() => handleAnalyze(undefined, p)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border ${isDarkMode ? 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/20' : 'bg-slate-100 border-slate-200 hover:bg-white hover:border-brand-purple/30 shadow-sm'}`}
                >
                  {p}
                </button>
              ))}
            </div>

            <form 
              onSubmit={handleAnalyze}
              className={`rounded-2xl border transition-all duration-300 ${isDarkMode ? 'bg-[#121212] border-white/10 focus-within:border-brand-purple/50' : 'bg-white border-slate-200 focus-within:border-brand-purple/30 shadow-2xl'}`}
            >
              <div className="p-3 md:p-4 flex flex-col">
                <textarea 
                  rows={1}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleAnalyze();
                    }
                  }}
                  placeholder="Analyze specific proposals or ask questions..."
                  className="bg-transparent border-none focus:outline-none text-base w-full mb-3 px-2 resize-none max-h-40 py-1"
                  disabled={isAnalyzing}
                />
                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                   <div className="flex items-center gap-2 md:gap-4">
                      <button type="button" className={`p-2 rounded-lg transition-colors ${isDarkMode ? 'hover:bg-white/5 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}>
                        <Paperclip className="w-4 h-4" />
                      </button>
                      <div className="h-4 w-px bg-white/10" />
                      <button type="button" className="text-[10px] md:text-xs font-bold hover:text-brand-cyan transition-colors uppercase tracking-widest opacity-60">System Context</button>
                   </div>
                   <div className="flex items-center gap-3 md:gap-4">
                      <span className="hidden xs:inline text-[9px] opacity-20 font-openSans tracking-tighter">{query.length} / 3k</span>
                      <button 
                        type="submit"
                        disabled={!query.trim() || isAnalyzing}
                        className={`p-2 rounded-xl transition-all ${query.trim() ? 'bg-brand-purple text-white shadow-lg shadow-brand-purple/30 scale-105' : 'bg-slate-200 dark:bg-white/5 opacity-40'}`}
                      >
                        {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      </button>
                   </div>
                </div>
              </div>
            </form>
            <p className="mt-4 text-[9px] text-center opacity-20 uppercase tracking-[0.2em] font-bold">
              DEVOCEAN Intelligence — Secure & Private Analyst
            </p>
          </div>
        </footer>
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(123, 47, 255, 0.1); border-radius: 10px; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .prose code { color: #7B2FFF; background: rgba(123, 47, 255, 0.1); padding: 2px 4px; border-radius: 4px; }
        @media (max-width: 640px) {
          .xs\\:inline { display: none; }
        }
      `}</style>
    </div>
  );
}
