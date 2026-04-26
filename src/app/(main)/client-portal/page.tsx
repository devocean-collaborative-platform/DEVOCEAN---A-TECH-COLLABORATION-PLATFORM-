"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Eye, Heart, Users, Bot, ChevronDown, ChevronUp, X, AlertCircle, CheckCircle2, BadgeCheck, Clock, Edit2, Loader2 } from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { useHiringPosts, HiringPostDetailed } from "@/lib/realtime/useHiringPosts";
import { useProposals, DeveloperProposalDetailed } from "@/lib/realtime/useProposals";
import { createHiringPost, closeHiringPost } from "@/app/actions/hiring-posts";
import { analyzeProposalsWithAI } from "@/app/actions/ai-analyzer";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import ReactMarkdown from "react-markdown";
import { RoleGuard } from "@/components/providers/RoleGuard";

export default function ClientPortalPage() {
  const { user, isLoaded } = useUser();
  const { posts, isLoading } = useHiringPosts({ clientId: user?.id });
  
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [aiModalPostId, setAiModalPostId] = useState<string | null>(null);


  const activePosts = posts.filter(p => p.status === 'open').length;
  const totalProposals = posts.reduce((acc, curr) => acc + curr.proposal_count, 0);
  const approvedPosts = posts.filter(p => p.status === 'approved').length;

  const calculateProgressColor = (count: number) => {
    if (count <= 60) return "bg-brand-green";
    if (count <= 85) return "bg-brand-amber";
    return "bg-brand-red";
  };

  const toggleExpand = (id: string) => {
    setExpandedPostId(expandedPostId === id ? null : id);
  };

  const handleClosePost = async (postId: string) => {
    if (!confirm("Are you sure you want to close this post? Developers will no longer be able to submit proposals.")) return;
    const res = await closeHiringPost(postId);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success("Post closed successfully.");
    }
  };

  if (!isLoaded || isLoading) {
    return <div className="min-h-screen bg-black flex items-center justify-center text-white font-mono"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>;
  }

  return (
    <RoleGuard allowedRole="client" redirectTo="/client-reach">
      <div className="min-h-screen bg-black text-white pb-24">
      {/* ═══ PAGE HEADER ═══ */}
      <div className="bg-[#0A0A0A] border-b border-white/5 pt-8 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h1 className="font-lexend font-bold text-[28px] md:text-[36px] text-white leading-tight mb-2">
                Client Portal
              </h1>
              <p className="font-mona text-[14px] md:text-[15px] text-[#A0A0A0]">
                Manage your hiring posts and find the right developer
              </p>
            </div>
            
            <button 
              onClick={() => setIsPostModalOpen(true)}
              className="px-5 py-3 rounded-xl bg-brand-cyan hover:bg-brand-cyan/90 text-black font-lexend font-medium text-[14px] flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] shadow-glow-cyan shrink-0"
            >
              <Plus className="w-4 h-4" /> Post New Opportunity
            </button>
          </div>

          {/* Stats Row */}
          <div className="flex gap-3 overflow-x-auto pb-2 md:pb-0 hide-scrollbar">
            <div className="min-w-[140px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
              <div className="font-lexend font-bold text-2xl text-brand-cyan mb-0.5">{activePosts}</div>
              <div className="font-mona text-[11px] text-[#A0A0A0]">Active Posts</div>
            </div>
            <div className="min-w-[140px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
              <div className="font-lexend font-bold text-2xl text-brand-purple mb-0.5">{totalProposals}</div>
              <div className="font-mona text-[11px] text-[#A0A0A0]">Total Proposals</div>
            </div>
            <div className="min-w-[140px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
              <div className="font-lexend font-bold text-2xl text-brand-green mb-0.5">{approvedPosts}</div>
              <div className="font-mona text-[11px] text-[#A0A0A0]">Approved</div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ MY POSTS SECTION ═══ */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <h2 className="font-lexend font-bold text-[20px] text-white mb-6">My Hiring Posts</h2>

        <div className="flex flex-col gap-5">
          {posts.map((post) => (
            <div 
              key={post.id}
              className={`bg-shiny-card border border-white/5 rounded-[16px] p-5 md:p-6 transition-all duration-300
                ${post.status === 'approved' ? 'border-l-4 border-l-brand-green' : 
                  post.status === 'open' ? 'border-l-4 border-l-brand-cyan' : 
                  'border-l-4 border-l-[#333333]'
                }
              `}
            >
              {/* Post Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    {post.status === 'open' ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-brand-cyan/10 text-brand-cyan font-mono text-[10px] uppercase font-bold border border-brand-cyan/20">
                        OPEN
                      </span>
                    ) : post.status === 'approved' ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-brand-green/10 text-brand-green font-mono text-[10px] uppercase font-bold border border-brand-green/20">
                        ✓ APPROVED
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-white/5 text-[#A0A0A0] font-mono text-[10px] uppercase font-bold border border-white/10">
                        EXPIRED
                      </span>
                    )}
                      <span className="font-mono text-[11px] text-[#555555] flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatDistanceToNow(new Date(post.created_at))} ago
                    </span>
                  </div>
                  <h3 className="font-lexend font-bold text-[18px] text-white line-clamp-2 leading-snug">
                    {post.title}
                  </h3>
                </div>
              </div>

              {/* Metrics Row */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mb-5">
                <div className="flex items-center gap-1.5 font-mono text-[12px] text-[#A0A0A0]">
                  <Eye className="w-4 h-4 text-[#555555]" /> {post.view_count.toLocaleString()}
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[12px] text-[#A0A0A0]">
                  <Heart className="w-4 h-4 text-[#555555]" /> {post.like_count.toLocaleString()}
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[12px] text-[#A0A0A0]">
                  <Users className="w-4 h-4 text-[#555555]" /> {post.proposal_count}/100
                </div>
              </div>

              {/* Proposal Progress Bar */}
              <div className="flex items-center gap-3 mb-6 max-w-md">
                <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden border border-white/5">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${calculateProgressColor(post.proposal_count)}`}
                    style={{ width: `${Math.min((post.proposal_count / 100) * 100, 100)}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] text-[#A0A0A0] whitespace-nowrap">
                  {post.proposal_count}/100 proposals
                </span>
              </div>

              {/* Conditional Actions */}
              {post.status === 'open' && (
                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/5 mt-2">
                  <button 
                    onClick={() => setAiModalPostId(post.id)}
                    className="px-4 py-2.5 rounded-xl bg-brand-cyan/10 hover:bg-brand-cyan/20 text-brand-cyan border border-brand-cyan/20 font-lexend font-medium text-[14px] flex items-center gap-2 transition-colors"
                  >
                    <Bot className="w-4 h-4" /> Analyze Proposals with AI
                  </button>
                  <button 
                    onClick={() => toggleExpand(post.id)}
                    className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/10 font-mona text-[14px] flex items-center gap-2 transition-colors"
                  >
                    View All Proposals ({post.proposal_count})
                    {expandedPostId === post.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  <div className="flex-1"></div>
                  <button className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-[#A0A0A0] hover:text-white transition-colors" title="Edit Post">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => handleClosePost(post.id)}
                    className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-brand-red/10 text-[#A0A0A0] hover:text-brand-red transition-colors font-mona text-[13px]"
                  >
                    Close Post
                  </button>
                </div>
              )}

              {post.status === 'approved' && post.approved_developer_id && (
                <div className="pt-4 border-t border-white/5 mt-2">
                  <h4 className="font-lexend font-medium text-[13px] text-white uppercase tracking-wider mb-4">
                    Approved Developer
                  </h4>
                  <div className="bg-[#111111] border border-white/10 rounded-xl p-4 flex flex-col sm:flex-row gap-4 justify-between">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-full overflow-hidden bg-brand-purple/20 shrink-0 flex items-center justify-center font-lexend text-brand-purple">
                        D
                      </div>
                      <div>
                        <div className="flex items-center gap-1">
                          <span className="font-lexend font-bold text-[14px] text-white">Developer ID: {post.approved_developer_id.substring(0,8)}</span>
                        </div>
                        <p className="font-mona text-[13px] text-[#C0C0C0] mt-1 line-clamp-2 max-w-xl">
                          Developer proposal has been accepted.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
                      <div className="flex items-center gap-2">
                        <button className="px-3 py-1.5 rounded-lg bg-brand-cyan/10 hover:bg-brand-cyan/20 text-brand-cyan font-mona text-[12px] border border-brand-cyan/20 transition-colors">
                          View Developer Profile →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Expanded Proposals List Mock */}
              <AnimatePresence>
                {expandedPostId === post.id && post.status === 'open' && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden mt-4 pt-4 border-t border-white/5"
                  >
                      <ProposalsList postId={post.id} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>

      {/* ═══ POST HIRING MODAL ═══ */}
      <PostHiringModal 
        isOpen={isPostModalOpen} 
        onClose={() => setIsPostModalOpen(false)} 
      />

      {/* ═══ AI ANALYZER MODAL ═══ */}
      <AIAnalyzerModal 
        postId={aiModalPostId}
        onClose={() => setAiModalPostId(null)}
      />
    </div>
    </RoleGuard>
  );
}

// ─────────────────────────────────────────────────────────────
// COMPONENT: ProposalsList
// ─────────────────────────────────────────────────────────────

function ProposalsList({ postId }: { postId: string }) {
  const { proposals, isLoading } = useProposals(postId);

  if (isLoading) {
    return <div className="p-6 text-center text-[#A0A0A0] font-mono flex items-center justify-center"><Loader2 className="w-4 h-4 animate-spin mr-2"/> Loading proposals...</div>;
  }

  if (proposals.length === 0) {
    return (
      <div className="bg-[#111] border border-white/5 rounded-xl p-6 text-center">
        <p className="font-mona text-[14px] text-[#A0A0A0]">
          No proposals received yet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {proposals.map(proposal => (
        <div key={proposal.id} className="bg-[#111] border border-white/5 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="font-lexend font-bold text-[14px] text-white">
                {proposal.developer?.full_name || 'Anonymous Developer'}
              </span>
              <span className="font-mono text-[11px] text-[#555555]">
                {formatDistanceToNow(new Date(proposal.created_at))} ago
              </span>
            </div>
            <div className="font-mono text-[12px] text-brand-cyan">
              Est. {proposal.timeline_days} days
              {proposal.budget_expectation && ` • ${proposal.budget_expectation} ${proposal.budget_currency}`}
            </div>
          </div>
          <p className="font-mona text-[13px] text-[#C0C0C0] mb-3 line-clamp-3">
            {proposal.expertise_summary}
          </p>
          <div className="flex flex-wrap gap-2">
             {proposal.tech_stack_for_this.slice(0, 4).map(tech => (
               <span key={tech} className="px-2 py-1 rounded-md bg-white/5 text-[#A0A0A0] font-mono text-[10px]">
                 {tech}
               </span>
             ))}
             {proposal.tech_stack_for_this.length > 4 && (
                <span className="px-2 py-1 rounded-md bg-white/5 text-[#A0A0A0] font-mono text-[10px]">+{proposal.tech_stack_for_this.length - 4} more</span>
             )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// COMPONENT: PostHiringModal
// ─────────────────────────────────────────────────────────────

function PostHiringModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [isMobile, setIsMobile] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [techInput, setTechInput] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [deadline, setDeadline] = useState("");
  const [budgetType, setBudgetType] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  const handleAddTech = (e: React.KeyboardEvent<HTMLInputElement> | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    const cleanTech = techInput.trim();
    if (cleanTech && !skills.includes(cleanTech)) {
      setSkills([...skills, cleanTech]);
    }
    setTechInput("");
  };

  const removeTech = (techToRemove: string) => {
    setSkills(skills.filter(t => t !== techToRemove));
  };

  const isFormValid = title.length >= 5 && summary.length >= 20;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    setIsSubmitting(true);
    
    const res = await createHiringPost({
      title,
      short_summary: summary,
      full_description: description,
      required_skills: skills,
      project_deadline: deadline || undefined,
      budget_type: budgetType || undefined,
      budget_min: budgetMin ? parseFloat(budgetMin) : undefined,
      budget_max: budgetMax ? parseFloat(budgetMax) : undefined,
    });

    setIsSubmitting(false);
    
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success("Hiring post created successfully!");
      // Reset and close
      setTitle("");
      setSummary("");
      setDescription("");
      setSkills([]);
      setDeadline("");
      setBudgetType("");
      setBudgetMin("");
      setBudgetMax("");
      onClose();
    }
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
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
          />

          <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center pointer-events-none">
            <motion.div
              initial={isMobile ? { y: "100%" } : { opacity: 0, scale: 0.95, y: 10 }}
              animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
              exit={isMobile ? { y: "100%" } : { opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", bounce: 0, duration: 0.4 }}
              className={`
                pointer-events-auto bg-[linear-gradient(145deg,#161616,#0A0A0A,#111111)]
                border border-white/10 flex flex-col
                ${isMobile 
                  ? 'w-full h-[90vh] rounded-t-[20px] rounded-b-none border-b-0' 
                  : 'w-full max-w-[650px] max-h-[90vh] rounded-[16px] shadow-[0_0_50px_rgba(0,0,0,0.5)]'}
              `}
            >
              {/* Header */}
              <div className="flex-shrink-0 border-b border-white/10 px-4 py-4 md:px-6 md:py-5 flex items-center justify-between sticky top-0 bg-[#0A0A0A]/80 backdrop-blur-md z-10 rounded-t-[16px]">
                <h2 className="font-lexend font-bold text-[20px] text-white">Post New Opportunity</h2>
                <button onClick={onClose} className="p-2 text-[#A0A0A0] hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Form */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar">
                <form id="post-hiring-form" onSubmit={handleSubmit} className="flex flex-col gap-6">
                  
                  {/* 1. Title */}
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-end">
                      <label className="font-lexend font-bold text-[14px] text-white">Hiring Post Title <span className="text-brand-red">*</span></label>
                      <span className={`font-mono text-[11px] ${title.length > 150 ? 'text-brand-red' : 'text-[#555]'}`}>{title.length}/150</span>
                    </div>
                    <input
                      type="text"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      placeholder="e.g. Senior React Native Engineer for FinTech Migration"
                      className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white placeholder-[#555] focus:outline-none focus:border-brand-cyan"
                      maxLength={150}
                    />
                  </div>

                  {/* 2. Short Summary */}
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-end">
                      <label className="font-lexend font-bold text-[14px] text-white">Short Project Summary <span className="text-brand-red">*</span></label>
                      <span className={`font-mono text-[11px] ${summary.length > 300 ? 'text-brand-red' : 'text-[#555]'}`}>{summary.length}/300</span>
                    </div>
                    <textarea
                      value={summary}
                      onChange={e => setSummary(e.target.value)}
                      placeholder="Briefly describe what you need built and the core objective..."
                      className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white placeholder-[#555] min-h-[80px] focus:outline-none focus:border-brand-cyan"
                      maxLength={300}
                    />
                  </div>

                  {/* 3. Full Description */}
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-end">
                      <label className="font-lexend font-bold text-[14px] text-white">Full Project Description <span className="font-mona font-normal text-[12px] text-[#A0A0A0]">(optional)</span></label>
                      <span className={`font-mono text-[11px] ${description.length > 5000 ? 'text-brand-red' : 'text-[#555]'}`}>{description.length}/5000</span>
                    </div>
                    <textarea
                      value={description}
                      onChange={e => setDescription(e.target.value)}
                      placeholder="Provide full details, responsibilities, architectural needs, etc."
                      className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white placeholder-[#555] min-h-[150px] focus:outline-none focus:border-brand-cyan"
                      maxLength={5000}
                    />
                  </div>

                  {/* 4. Required Skills */}
                  <div className="flex flex-col gap-2">
                    <label className="font-lexend font-bold text-[14px] text-white">Required Skills <span className="font-mona font-normal text-[12px] text-[#A0A0A0]">(optional)</span></label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={techInput}
                        onChange={(e) => setTechInput(e.target.value)}
                        onKeyDown={handleAddTech}
                        placeholder="e.g. Next.js, PostgreSQL"
                        className="flex-1 bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white placeholder-[#555] focus:outline-none focus:border-brand-cyan"
                      />
                      <button
                        type="button"
                        onClick={handleAddTech}
                        className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors text-white"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                    {skills.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {skills.map(tech => (
                          <div key={tech} className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-cyan/10 border border-brand-cyan/20 rounded-lg">
                            <span className="font-mono text-[12px] text-brand-cyan">{tech}</span>
                            <button type="button" onClick={() => removeTech(tech)} className="text-brand-cyan/60 hover:text-brand-cyan">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 5. Project Deadline */}
                  <div className="flex flex-col gap-2">
                    <label className="font-lexend font-bold text-[14px] text-white">Project Deadline <span className="font-mona font-normal text-[12px] text-[#A0A0A0]">(optional)</span></label>
                    <input
                      type="date"
                      value={deadline}
                      onChange={e => setDeadline(e.target.value)}
                      className="w-full sm:w-1/2 bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white focus:outline-none focus:border-brand-cyan"
                    />
                  </div>

                  {/* 6 & 7. Budget */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2">
                      <label className="font-lexend font-bold text-[14px] text-white">Budget Type <span className="font-mona font-normal text-[12px] text-[#A0A0A0]">(optional)</span></label>
                      <select
                        value={budgetType}
                        onChange={e => setBudgetType(e.target.value)}
                        className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white focus:outline-none focus:border-brand-cyan"
                      >
                        <option value="">Select type...</option>
                        <option value="hourly">Hourly Rate</option>
                        <option value="fixed">Fixed Price</option>
                      </select>
                    </div>
                    
                    {budgetType && (
                      <div className="flex flex-col gap-2">
                        <label className="font-lexend font-bold text-[14px] text-white">Budget Range <span className="font-mona font-normal text-[12px] text-[#A0A0A0]">(optional)</span></label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            value={budgetMin}
                            onChange={e => setBudgetMin(e.target.value)}
                            placeholder="Min"
                            className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white focus:outline-none focus:border-brand-cyan"
                          />
                          <span className="text-[#555]">-</span>
                          <input
                            type="number"
                            value={budgetMax}
                            onChange={e => setBudgetMax(e.target.value)}
                            placeholder="Max"
                            className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white focus:outline-none focus:border-brand-cyan"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                </form>
              </div>

              {/* Footer */}
              <div className="flex-shrink-0 border-t border-white/10 p-4 md:p-6 bg-[#0A0A0A]/80 backdrop-blur-md rounded-b-[16px]">
                <button
                  form="post-hiring-form"
                  type="submit"
                  disabled={!isFormValid || isSubmitting}
                  className={`w-full h-[52px] rounded-xl font-lexend font-medium text-[15px] flex items-center justify-center gap-2 transition-all
                    ${isFormValid && !isSubmitting
                      ? "bg-brand-cyan hover:bg-brand-cyan/90 text-black shadow-glow-cyan"
                      : "bg-white/5 text-[#555555] cursor-not-allowed border border-white/5"
                    }
                  `}
                >
                  {isSubmitting ? "Posting..." : "Submit Hiring Post"}
                </button>
              </div>

            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─────────────────────────────────────────────────────────────
// COMPONENT: AIAnalyzerModal
// ─────────────────────────────────────────────────────────────

function AIAnalyzerModal({ postId, onClose }: { postId: string | null; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Reset state when opened
  useEffect(() => {
    if (postId) {
      setQuery("");
      setResponse(null);
      setIsAnalyzing(false);
    }
  }, [postId]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postId || !query.trim()) return;

    setIsAnalyzing(true);
    try {
      const result = await analyzeProposalsWithAI(postId, query);
      if (result.error) {
        toast.error(result.error);
      } else if (result.response) {
        setResponse(result.response);
      }
    } catch (err: any) {
      toast.error("Failed to analyze proposals.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <AnimatePresence>
      {postId && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100]"
          />
          <div className="fixed inset-0 z-[101] flex items-center justify-center p-4 sm:p-6 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-2xl max-h-[90vh] bg-[#0A0A0A] border border-white/10 rounded-[16px] flex flex-col pointer-events-auto overflow-hidden shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 md:p-6 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-cyan/10 flex items-center justify-center border border-brand-cyan/20">
                    <Bot className="w-5 h-5 text-brand-cyan" />
                  </div>
                  <div>
                    <h2 className="font-lexend font-bold text-[18px] text-white">Gemini AI Analyst</h2>
                    <p className="font-mona text-[13px] text-[#A0A0A0]">Ask questions about your proposals</p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-[#A0A0A0] hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar">
                {!response ? (
                  <div className="flex flex-col items-center justify-center py-10 text-center">
                    <div className="w-16 h-16 mb-4 rounded-full bg-brand-cyan/5 border border-brand-cyan/10 flex items-center justify-center">
                      <Bot className="w-8 h-8 text-brand-cyan/50" />
                    </div>
                    <h3 className="font-lexend text-[16px] text-white mb-2">How can AI help you?</h3>
                    <p className="font-mona text-[14px] text-[#A0A0A0] max-w-sm mb-6">
                      Examples: "Who has the most React experience?", "Find me the fastest developer within a $500 budget."
                    </p>
                  </div>
                ) : (
                  <div className="prose prose-invert max-w-none font-mona text-[14px] text-[#D0D0D0] leading-relaxed prose-headings:font-lexend prose-a:text-brand-cyan prose-strong:text-white">
                    <ReactMarkdown>{response}</ReactMarkdown>
                  </div>
                )}
              </div>

              {/* Footer / Input */}
              <div className="p-4 md:p-6 border-t border-white/10 bg-[#0F0F0F] shrink-0">
                <form onSubmit={handleAnalyze} className="relative">
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ask Gemini to filter or analyze..."
                    disabled={isAnalyzing}
                    className="w-full bg-black border border-white/10 rounded-xl py-3.5 pl-4 pr-32 font-mona text-[14px] text-white focus:outline-none focus:border-brand-cyan/50 transition-colors placeholder:text-[#555]"
                  />
                  <button
                    type="submit"
                    disabled={isAnalyzing || !query.trim()}
                    className="absolute right-2 top-2 bottom-2 px-4 rounded-lg bg-brand-cyan/10 hover:bg-brand-cyan/20 text-brand-cyan font-lexend font-medium text-[13px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {isAnalyzing ? (
                      <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Analyzing...</>
                    ) : (
                      'Analyze'
                    )}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
