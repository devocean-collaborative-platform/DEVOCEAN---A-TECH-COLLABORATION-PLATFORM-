"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Eye, Heart, Users, Bot, ChevronDown, ChevronUp, X, Clock, Edit2, Loader2, ExternalLink, ArrowRight } from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { useHiringPosts, HiringPostDetailed } from "@/lib/realtime/useHiringPosts";
import { useProposals, DeveloperProposalDetailed } from "@/lib/realtime/useProposals";
import { closeHiringPost } from "@/app/actions/hiring-posts";
import { analyzeProposalsWithAI } from "@/app/actions/ai-analyzer";
import { acceptProposal } from "@/app/actions/proposals";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import ReactMarkdown from "react-markdown";
import { RoleGuard } from "@/components/providers/RoleGuard";
import { useUserStore } from "@/store/useUserStore";
import { HiringPostForm } from "@/components/client/HiringPostForm";
import { Avatar } from "@/components/ui/Avatar";
import { AnimatedIcon } from "@/components/ui/AnimatedIcon";

export default function ClientPortalPage() {
  const { user, isLoaded } = useUser();
  const { profile } = useUserStore();
  const { posts, isLoading } = useHiringPosts({ clientId: profile?.id });
  
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<HiringPostDetailed | null>(null);
  const [filterDropdownId, setFilterDropdownId] = useState<string | null>(null);
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);

  const filterOptions = [
    { id: 'collaboration', label: 'Highest Collaboration Workspace' },
    { id: 'projects', label: 'Highest Projects No.' },
    { id: 'tech_stack', label: 'Tech Stack Match' },
    { id: 'rating', label: 'Avg. Client Rating' },
    { id: 'verified', label: 'Verified Skills' },
    { id: 'timeline', label: 'Timeline Alignment' },
  ];

  const toggleFilter = (filterId: string) => {
    setSelectedFilters(prev => 
      prev.includes(filterId) 
        ? prev.filter(id => id !== filterId) 
        : [...prev, filterId]
    );
  };

  const handleBestProposalOrder = (postId: string) => {
    if (selectedFilters.length === 0) {
      toast.error("Please select at least one filter.");
      return;
    }
    const filterQuery = selectedFilters.join(',');
    window.location.href = `/client-portal/filtered-proposals/${postId}?filters=${filterQuery}`;
  };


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
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0A0A0A]">
        <AnimatedIcon src="https://cdn.lordicon.com/msoeawqm.json" size={80} colors="primary:#8B5CF6,secondary:#8B5CF6" trigger="loop" />
        <span className="font-lexend text-[14px] text-[#A0A0A0] mt-4 animate-pulse">Initializing Portal...</span>
      </div>
    );
  }

  return (
    <RoleGuard allowedRole="client" redirectTo="/client-reach">
      <div className="min-h-screen bg-black text-white pt-24 pb-24">
      {/* ═══ PAGE HEADER ═══ */}
      <div className="bg-[#0A0A0A] border-b border-white/5 pt-8 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1400px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h1 className="font-lexend font-bold text-[24px] md:text-[32px] text-white leading-tight mb-1">
                Client Portal
              </h1>
              <p className="font-lexend text-[13px] md:text-[14px] text-[#A0A0A0]">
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
            <div className="min-w-[120px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
              <div className="font-lexend font-bold text-xl text-brand-cyan mb-0.5">{activePosts}</div>
              <div className="font-lexend text-[10px] text-[#A0A0A0] uppercase tracking-wider">Active Posts</div>
            </div>
            <div className="min-w-[120px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
              <div className="font-lexend font-bold text-xl text-brand-purple mb-0.5">{totalProposals}</div>
              <div className="font-lexend text-[10px] text-[#A0A0A0] uppercase tracking-wider">Total Proposals</div>
            </div>
            <div className="min-w-[120px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
              <div className="font-lexend font-bold text-xl text-brand-green mb-0.5">{approvedPosts}</div>
              <div className="font-lexend text-[10px] text-[#A0A0A0] uppercase tracking-wider">Approved</div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ MY POSTS SECTION ═══ */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <h2 className="font-lexend font-bold text-[20px] text-white mb-6">My Hiring Posts</h2>

        <div className="flex flex-col gap-5">
          {posts.map((post) => (
            <div 
              key={post.id}
              className="group relative bg-[#0D0D0D] border border-white/5 rounded-[24px] transition-all duration-500 hover:border-white/20 hover:shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
            >
              {/* Premium Background Accent - Contained within a nested div to avoid clipping the dropdown */}
              <div className="absolute inset-0 rounded-[24px] overflow-hidden pointer-events-none">
                <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-brand-cyan/5 blur-[100px] rounded-full -mr-32 -mt-32 group-hover:bg-brand-cyan/10 transition-all duration-700" />
              </div>
              
              <div className="relative p-6 md:p-8">
                {/* Post Header */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-6">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-4">
                      {post.status === 'open' ? (
                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-cyan/10 border border-brand-cyan/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-brand-cyan animate-pulse" />
                          <span className="text-brand-cyan font-lexend font-bold text-[10px] tracking-wider uppercase">ACTIVE</span>
                        </div>
                      ) : post.status === 'approved' ? (
                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-green/10 border border-brand-green/20">
                          <span className="text-brand-green font-lexend font-bold text-[10px] tracking-wider uppercase">✓ APPROVED</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10">
                          <span className="text-[#666] font-lexend font-bold text-[10px] tracking-wider uppercase">CLOSED</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 text-[#555] font-mono text-[11px]">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDistanceToNow(new Date(post.created_at))} ago
                      </div>
                    </div>

                    <h3 className="font-lexend font-bold text-[15px] md:text-[17px] text-white leading-tight mb-2 group-hover:text-brand-cyan transition-colors duration-300">
                      {post.title}
                    </h3>
                    
                    <p className="font-lexend text-[12px] md:text-[13px] text-[#A0A0A0] leading-relaxed mb-4 line-clamp-2 max-w-3xl">
                      {post.short_summary}
                    </p>

                    {/* Tech Stack Requirements */}
                    {post.required_skills && post.required_skills.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-6">
                        {post.required_skills.map((skill) => (
                          <span 
                            key={skill}
                            className="px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-[#C0C0C0] font-mono text-[11px] group-hover:border-white/20 transition-all"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-6 text-[#666]">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4" />
                        <span className="font-lexend text-[11px]">{post.view_count.toLocaleString()} Views</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Heart className="w-4 h-4" />
                        <span className="font-lexend text-[11px]">{post.like_count.toLocaleString()} Likes</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        <span className="font-lexend text-[11px]">{post.proposal_count} Proposals</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-row md:flex-col gap-3 shrink-0">
                    <Link 
                      href={`/client-reach/${post.id}`}
                      className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-lexend font-medium text-[13px] flex items-center gap-2 transition-all"
                    >
                      <Eye className="w-4 h-4 text-brand-purple" /> View Your Post
                    </Link>
                    <button 
                      onClick={() => setEditingPost(post)}
                      className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-lexend font-medium text-[13px] flex items-center gap-2 transition-all"
                    >
                      <Edit2 className="w-4 h-4 text-brand-cyan" /> Edit Post
                    </button>
                  </div>
                </div>

                {/* Proposal Progress Bar */}
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-lexend text-[10px] text-[#555]">PROPOSAL CAPACITY</span>
                    <span className="font-lexend text-[10px] text-white">{post.proposal_count}/50</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden border border-white/5 p-[1px]">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((post.proposal_count / 50) * 100, 100)}%` }}
                      transition={{ duration: 1, ease: "easeOut" }}
                      className={`h-full rounded-full ${calculateProgressColor(post.proposal_count)} shadow-[0_0_10px_rgba(var(--brand-cyan-rgb),0.5)]`}
                    />
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-white/5">
                    <div className="flex flex-wrap items-center gap-3">
                      {post.status === 'open' && (
                        <>
                          <div className="relative">
                            <button 
                              onClick={() => setFilterDropdownId(filterDropdownId === post.id ? null : post.id)}
                              className="px-6 py-3 rounded-xl bg-brand-purple text-white font-lexend font-bold text-[14px] flex items-center gap-2 hover:scale-[1.02] transition-all shadow-glow-purple"
                            >
                              <Plus className="w-5 h-5" /> Filter Proposals
                            </button>

                            <AnimatePresence>
                              {filterDropdownId === post.id && (
                                <motion.div
                                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                  className="absolute left-0 bottom-full mb-4 w-72 bg-[#0D0D0D] border border-white/10 rounded-2xl shadow-2xl p-4 z-50 overflow-hidden"
                                >
                                  {/* Premium Background Accent */}
                                  <div className="absolute top-0 right-0 w-24 h-24 bg-brand-purple/10 blur-3xl rounded-full -mr-12 -mt-12 pointer-events-none" />
                                  
                                  <h4 className="font-lexend font-bold text-[14px] text-white mb-3">Sort Criteria</h4>
                                  <div className="space-y-2 mb-4">
                                    {filterOptions.map((opt) => (
                                      <label 
                                        key={opt.id}
                                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 cursor-pointer transition-all"
                                      >
                                        <input 
                                          type="checkbox" 
                                          checked={selectedFilters.includes(opt.id)}
                                          onChange={() => toggleFilter(opt.id)}
                                          className="w-4 h-4 rounded border-white/20 bg-transparent text-brand-purple focus:ring-brand-purple transition-all"
                                        />
                                        <span className="font-lexend text-[13px] text-[#A0A0A0]">{opt.label}</span>
                                      </label>
                                    ))}
                                  </div>
                                  
                                  <button 
                                    onClick={() => handleBestProposalOrder(post.id)}
                                    className="w-full py-3 rounded-xl bg-brand-cyan text-black font-lexend font-bold text-[13px] hover:scale-[1.02] transition-all"
                                  >
                                    See Best Proposal Order
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>

                          <button 
                            onClick={() => toggleExpand(post.id)}
                            className={`px-6 py-3 rounded-xl font-lexend font-medium text-[14px] flex items-center gap-2 transition-all border
                              ${expandedPostId === post.id 
                                ? 'bg-white/10 border-white/20 text-white' 
                                : 'bg-white/5 border-white/5 text-[#A0A0A0] hover:text-white hover:border-white/10'}
                            `}
                          >
                            View All Proposals ({post.proposal_count})
                            {expandedPostId === post.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </>
                      )}
                    </div>

                  {post.status === 'open' && (
                    <button 
                      onClick={() => handleClosePost(post.id)}
                      className="text-[#555] hover:text-brand-red font-mona text-[13px] underline-offset-4 hover:underline transition-all"
                    >
                      Close Opportunity
                    </button>
                  )}
                </div>

                {/* Expanded Section */}
                <AnimatePresence>
                  {expandedPostId === post.id && post.status === 'open' && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden mt-6"
                    >
                      <div className="pt-6 border-t border-white/5">
                        <ProposalsList postId={post.id} onCountUpdate={(count) => {
                          // Update local count if it mismatches
                          if (post.proposal_count !== count) {
                             post.proposal_count = count;
                          }
                        }} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          ))}
        </div>
      </div>

      <PostHiringModal 
        isOpen={isPostModalOpen} 
        onClose={() => setIsPostModalOpen(false)} 
      />

      <PostHiringModal 
        isOpen={!!editingPost} 
        onClose={() => setEditingPost(null)}
        initialData={editingPost}
      />
    </div>
    </RoleGuard>
  );
}

// ─────────────────────────────────────────────────────────────
// COMPONENT: ProposalsList
// ─────────────────────────────────────────────────────────────

function ProposalsList({ postId, onCountUpdate }: { postId: string; onCountUpdate?: (count: number) => void }) {
  const { proposals, isLoading } = useProposals(postId);
  const [selectedProposal, setSelectedProposal] = useState<DeveloperProposalDetailed | null>(null);

  useEffect(() => {
    if (!isLoading && onCountUpdate) {
      onCountUpdate(proposals.length);
    }
  }, [proposals.length, isLoading, onCountUpdate]);

  if (isLoading) {
    return <div className="p-6 text-center text-[#A0A0A0] font-mono flex items-center justify-center"><Loader2 className="w-4 h-4 animate-spin mr-2"/> Loading proposals...</div>;
  }

  if (proposals.length === 0) {
    return (
      <div className="bg-[#111] border border-white/5 rounded-xl p-10 text-center flex flex-col items-center">
        <AnimatedIcon src="https://cdn.lordicon.com/unukghxb.json" size={64} colors="primary:#8B5CF6,secondary:#8B5CF6" trigger="loop" />
        <p className="font-mona text-[14px] text-[#A0A0A0] mt-4">
          No proposals received yet.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        {proposals.map(proposal => (
          <div key={proposal.id} className="bg-[#111] border border-white/5 rounded-xl p-5 hover:border-white/10 transition-all group">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <Avatar 
                  src={proposal.developer?.avatar_url}
                  fallback={proposal.developer?.full_name?.substring(0, 2).toUpperCase() || '??'}
                  size="md"
                  className="border border-white/10"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-lexend font-bold text-[15px] text-white group-hover:text-brand-cyan transition-colors">
                      {proposal.developer?.full_name || 'Anonymous Developer'}
                    </span>
                    {proposal.developer?.is_verified && (
                      <span className="w-3.5 h-3.5 bg-brand-cyan rounded-full flex items-center justify-center text-[8px] text-black font-bold">✓</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-mono text-[11px] text-[#555555]">
                      {formatDistanceToNow(new Date(proposal.created_at))} ago
                    </span>
                    <Link 
                      href={`/profile/${proposal.developer?.id}`}
                      className="flex items-center gap-1 text-[11px] text-brand-purple hover:underline font-mono"
                    >
                      View Profile <ExternalLink className="w-2.5 h-2.5" />
                    </Link>
                  </div>
                </div>
              </div>
              <div className="font-mono text-[13px] text-brand-cyan bg-brand-cyan/5 px-3 py-1.5 rounded-lg border border-brand-cyan/10">
                Est. {proposal.timeline_days} days
                {proposal.budget_expectation && ` • ${proposal.budget_expectation} ${proposal.budget_currency}`}
              </div>
            </div>
            
            <p className="font-mona text-[14px] text-[#C0C0C0] mb-4 line-clamp-2 italic leading-relaxed">
              "{proposal.expertise_summary}"
            </p>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/5">
              <div className="flex flex-wrap gap-2">
                 {proposal.tech_stack_for_this.slice(0, 4).map(tech => (
                   <span key={tech} className="px-2.5 py-1 rounded-md bg-white/5 border border-white/5 text-[#A0A0A0] font-mono text-[10px]">
                     {tech}
                   </span>
                 ))}
                 {proposal.tech_stack_for_this.length > 4 && (
                    <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/5 text-[#A0A0A0] font-mono text-[10px]">+{proposal.tech_stack_for_this.length - 4} more</span>
                 )}
              </div>
              
              <button 
                onClick={() => setSelectedProposal(proposal)}
                className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white font-lexend font-medium text-[12px] flex items-center gap-2 transition-all"
              >
                View Full Proposal <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ═══ PROPOSAL DETAIL MODAL ═══ */}
      <ProposalDetailModal 
        proposal={selectedProposal} 
        onClose={() => setSelectedProposal(null)} 
      />
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// COMPONENT: ProposalDetailModal
// ─────────────────────────────────────────────────────────────

function ProposalDetailModal({ proposal, onClose }: { proposal: DeveloperProposalDetailed | null; onClose: () => void }) {
  const [isHiring, setIsHiring] = useState(false);

  useEffect(() => {
    if (proposal) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [proposal]);

  const handleHire = async () => {
    if (!proposal || !proposal.developer?.id) return;
    if (!confirm(`Are you sure you want to hire ${proposal.developer.full_name}? This will close the hiring post.`)) return;
    
    setIsHiring(true);
    try {
      const res = await acceptProposal(proposal.id, proposal.post_id, proposal.developer.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(`You have successfully hired ${proposal.developer.full_name}!`);
        onClose();
      }
    } catch (err) {
      toast.error("Failed to hire developer. Please try again.");
    } finally {
      setIsHiring(false);
    }
  };

  if (!proposal) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/90 backdrop-blur-md"
        />
        
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          className="relative w-full max-w-3xl max-h-[85vh] bg-[#0D0D0D] border border-white/10 rounded-[24px] shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex-shrink-0 p-6 md:p-8 border-b border-white/5 flex items-start justify-between bg-gradient-to-b from-white/5 to-transparent">
            <div className="flex items-center gap-4">
              <Avatar 
                src={proposal.developer?.avatar_url}
                fallback={proposal.developer?.full_name?.substring(0, 2).toUpperCase() || '??'}
                size="lg"
                ring="cyan"
              />
              <div>
                <h3 className="font-lexend font-bold text-[22px] text-white">
                  {proposal.developer?.full_name || 'Anonymous Developer'}
                </h3>
                <div className="flex items-center gap-3 mt-1">
                   <span className="font-mono text-[13px] text-brand-cyan">Proposal Details</span>
                   <span className="w-1 h-1 rounded-full bg-white/20" />
                   <span className="font-mono text-[13px] text-[#666]">
                     Submitted {formatDistanceToNow(new Date(proposal.created_at))} ago
                   </span>
                </div>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-2 rounded-full hover:bg-white/5 text-[#A0A0A0] hover:text-white transition-all"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
              <div className="space-y-1 bg-white/5 p-4 rounded-xl border border-white/5">
                <p className="font-mono text-[11px] text-[#666] uppercase tracking-wider">Timeline</p>
                <p className="font-lexend font-bold text-xl text-white">{proposal.timeline_days} Days</p>
              </div>
              <div className="space-y-1 bg-white/5 p-4 rounded-xl border border-white/5">
                <p className="font-mono text-[11px] text-[#666] uppercase tracking-wider">Budget Expectation</p>
                <p className="font-lexend font-bold text-xl text-brand-green">
                  {proposal.budget_expectation ? `${proposal.budget_expectation} ${proposal.budget_currency}` : 'Negotiable'}
                </p>
              </div>
            </div>

            <div className="space-y-8">
              <section>
                <h4 className="font-lexend font-bold text-[18px] text-white mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-5 bg-brand-cyan rounded-full" />
                  Expertise Summary
                </h4>
                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-5">
                  <p className="font-lexend text-[13px] md:text-[14px] text-[#C0C0C0] leading-relaxed">
                    {proposal.expertise_summary}
                  </p>
                </div>
              </section>

              <section>
                <h4 className="font-lexend font-bold text-[18px] text-white mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-5 bg-brand-purple rounded-full" />
                  What I Will Build
                </h4>
                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-5">
                  <div className="prose prose-invert max-w-none font-lexend text-[13px] md:text-[14px] text-[#C0C0C0] leading-relaxed">
                    <ReactMarkdown>{proposal.what_i_will_build}</ReactMarkdown>
                  </div>
                </div>
              </section>

              {proposal.relevant_experience && (
                <section>
                  <h4 className="font-lexend font-bold text-[18px] text-white mb-3 flex items-center gap-2">
                    <span className="w-1.5 h-5 bg-brand-amber rounded-full" />
                    Relevant Experience
                  </h4>
                  <div className="bg-white/[0.02] border border-white/5 rounded-xl p-5">
                    <p className="font-lexend text-[13px] md:text-[14px] text-[#C0C0C0] leading-relaxed">
                      {proposal.relevant_experience}
                    </p>
                  </div>
                </section>
              )}

              <section>
                <h4 className="font-lexend font-bold text-[18px] text-white mb-3">Proposed Tech Stack</h4>
                <div className="flex flex-wrap gap-2">
                   {proposal.tech_stack_for_this.map(tech => (
                     <span key={tech} className="px-4 py-2 rounded-lg bg-white/5 border border-white/5 text-white font-mono text-[13px]">
                       {tech}
                     </span>
                   ))}
                </div>
              </section>
            </div>
          </div>

          {/* Footer */}
          <div className="flex-shrink-0 p-6 border-t border-white/5 flex items-center justify-between gap-4 bg-black/50">
            <Link 
              href={`/profile/${proposal.developer?.id}`}
              className="px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-lexend font-medium text-[14px] flex items-center gap-2 transition-all"
            >
              View Full Profile
            </Link>
            <div className="flex items-center gap-3">
              <button 
                onClick={handleHire}
                disabled={isHiring || proposal.status === 'approved'}
                className="px-8 py-3 rounded-xl bg-brand-cyan text-black font-lexend font-bold text-[14px] hover:scale-[1.02] transition-all shadow-glow-cyan disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center min-w-[160px]"
              >
                {isHiring ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Hiring...</>
                ) : proposal.status === 'approved' ? (
                  'Hired'
                ) : (
                  'Hire Developer'
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

// ─────────────────────────────────────────────────────────────
// COMPONENT: PostHiringModal
// ─────────────────────────────────────────────────────────────

function PostHiringModal({ isOpen, onClose, initialData }: { isOpen: boolean; onClose: () => void; initialData?: any }) {
  const [isMobile, setIsMobile] = useState(false);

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
                <div>
                  <h2 className="font-lexend font-bold text-[20px] text-white">{initialData ? 'Edit Opportunity' : 'Post New Opportunity'}</h2>
                  {!initialData && <Link href="/client-portal/create-post" className="text-[11px] text-brand-purple hover:underline font-mona">Open in full page →</Link>}
                </div>
                <button onClick={onClose} className="p-2 text-[#A0A0A0] hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Form */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar">
                <HiringPostForm onSuccess={onClose} initialData={initialData} />
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}


