"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Star, Briefcase, Code, CheckCircle, Clock, ExternalLink, Trophy, Eye, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { acceptProposal, addDeveloperToWorkspace } from "@/app/actions/proposals";
import { JoinTeamModal } from "@/features/expertise-hub/components/JoinTeamModal";

interface FilteredProposalsListProps {
  proposals: any[];
  post: any;
  selectedFilters: string[];
}

export function FilteredProposalsList({ proposals, post, selectedFilters }: FilteredProposalsListProps) {
  const [selectedProposal, setSelectedProposal] = useState<any | null>(null);

  // Type cast for React 19 / Framer Motion 12 compatibility
  const MotionAnimatePresence = AnimatePresence as any;
  const MotionDiv = (motion as any).div;
  const SafeMarkdown = ReactMarkdown as any;

  const [ownedWorkspaces, setOwnedWorkspaces] = useState<any[]>([]);
  const [proposalToJoin, setProposalToJoin] = useState<any | null>(null);
  const [isApproving, setIsApproving] = useState<string | null>(null);
  const [joinedProposalIds, setJoinedProposalIds] = useState<Set<string>>(new Set());

  React.useEffect(() => {
    fetch('/api/workspaces')
      .then(r => r.json())
      .then(d => {
        if (d.workspaces) {
          const myWorkspaces = d.workspaces.filter((ws: any) => ws.my_role === 'owner' || ws.my_role === 'admin');
          setOwnedWorkspaces(myWorkspaces.map((ws: any) => ({
             id: ws.id, 
             name: ws.name, 
             memberCount: ws.member_count, 
             domainColor: ({ Frontend:'#00D4FF', Backend:'#22C55E', Fullstack:'#7B2FFF', Mobile:'#F59E0B', 'AI/ML':'#EC4899' } as any)[ws.tech_domain] || '#A0A0A0'
          })));

          // Track which developers are already in the client's workspaces
          const joinedDeveloperIds = new Set<string>();
          myWorkspaces.forEach((ws: any) => {
            if (ws.members) {
              ws.members.forEach((m: any) => joinedDeveloperIds.add(m.user_id));
            }
          });
          
          setJoinedProposalIds(prev => {
            const next = new Set(prev);
            proposals.forEach(p => {
               if (joinedDeveloperIds.has(p.developer.id)) {
                  next.add(p.id);
               }
            });
            return next;
          });
        }
      }).catch(console.error);
  }, [proposals]);

  const handleApprove = async (proposalId: string, developerId: string) => {
    setIsApproving(proposalId);
    try {
      const res = await acceptProposal(proposalId, post.id, developerId);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Proposal approved successfully!");
      }
    } catch (err: any) {
      toast.error("An error occurred while approving");
    } finally {
      setIsApproving(null);
    }
  };

  const handleJoinTeamConfirm = async (workspaceId: string, closeRole: boolean) => {
    if (!proposalToJoin) return false;
    const res = await addDeveloperToWorkspace(proposalToJoin.developer.id, workspaceId);
    if (res.error) {
      return res.error;
    }
    toast.success(`${proposalToJoin.developer.full_name} has been added to the workspace!`);
    // Mark this proposal as joined so the button turns red/disabled
    setJoinedProposalIds(prev => new Set(prev).add(proposalToJoin.id));
    return true;
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {proposals.map((proposal, index) => (
          <div 
            key={proposal.id}
            className="group relative bg-black border border-white/10 rounded-2xl overflow-hidden hover:border-brand-purple/50 transition-all duration-500 flex flex-col shadow-2xl shadow-black"
          >
            {/* Ranking Badge with Explanation Tooltip */}
            {(() => {
              // Build tooltip lines based on active filters
              const reasons: { label: string; value: string; active: boolean }[] = [
                {
                  label: '🏆 Tech Match',
                  value: `${proposal.stats.matchPercentage}%`,
                  active: selectedFilters.includes('tech_stack'),
                },
                {
                  label: '⭐ Avg Rating',
                  value: proposal.stats.avgRating > 0 ? `${proposal.stats.avgRating.toFixed(1)} / 5` : 'No reviews',
                  active: selectedFilters.includes('rating'),
                },
                {
                  label: '🤝 Workspaces',
                  value: `${proposal.stats.activeWorkspaces} active`,
                  active: selectedFilters.includes('collaboration'),
                },
                {
                  label: '📁 Relevant Projects',
                  value: `Score ${proposal.stats.relevantProjectScore}`,
                  active: selectedFilters.includes('projects'),
                },
                {
                  label: '✅ Verified',
                  value: proposal.developer.is_verified ? 'Yes (+50 pts)' : 'No',
                  active: selectedFilters.includes('verified'),
                },
                {
                  label: '⏱ Timeline',
                  value: `${proposal.timeline_days} days`,
                  active: selectedFilters.includes('timeline'),
                },
              ];
              const activeReasons = reasons.filter(r => r.active);
              const allReasons = activeReasons.length > 0 ? activeReasons : reasons.slice(0, 3);

              return (
                <div className="absolute top-0 left-0 z-20 group/rank">
                  {/* Badge */}
                  <div className={`w-9 h-9 flex items-center justify-center font-lexend font-black text-[13px] rounded-br-lg cursor-help
                    ${index === 0 ? 'bg-brand-amber text-black' : index === 1 ? 'bg-slate-300 text-black' : index === 2 ? 'bg-[#CD7F32] text-black' : 'bg-white/5 text-slate-500'}
                  `}>
                    {index + 1}
                  </div>

                  {/* Tooltip */}
                  <div className="absolute top-10 left-0 w-52 bg-[#0f0f14] border border-white/10 rounded-xl shadow-2xl shadow-black p-3 opacity-0 group-hover/rank:opacity-100 pointer-events-none transition-all duration-200 translate-y-1 group-hover/rank:translate-y-0 z-50">
                    <p className="text-[9px] font-black uppercase tracking-widest text-white/40 mb-2">Why ranked #{index + 1}</p>
                    <div className="flex flex-col gap-1.5">
                      {allReasons.map((r) => (
                        <div key={r.label} className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400 font-lexend">{r.label}</span>
                          <span className={`text-[10px] font-black font-mono ${r.active ? 'text-brand-cyan' : 'text-slate-600'}`}>{r.value}</span>
                        </div>
                      ))}
                    </div>
                    {activeReasons.length === 0 && (
                      <p className="text-[9px] text-white/20 mt-2 font-lexend">No filters selected — showing all proposals</p>
                    )}
                    {/* Arrow */}
                    <div className="absolute -top-1.5 left-3 w-3 h-3 bg-[#0f0f14] border-l border-t border-white/10 rotate-45" />
                  </div>
                </div>
              );
            })()}


            <div className="p-5 flex flex-col flex-1">
              {/* Header: Profile Left, Stats Right */}
              <div className="flex items-start justify-between gap-4 mb-5 mt-2">
                {/* Left: Dev Info */}
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Avatar 
                    src={proposal.developer.avatar_url}
                    fallback={proposal.developer.full_name?.substring(0, 2).toUpperCase()}
                    size="md"
                    className="w-12 h-12 border-2 border-white/10 shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="font-lexend font-bold text-[14px] text-white truncate leading-tight">
                      {proposal.developer.full_name}
                    </h3>
                    <p className="text-brand-purple text-[9px] font-black uppercase tracking-wider truncate mt-0.5">
                      {proposal.developer.primary_profession || 'Developer'}
                    </p>
                  </div>
                </div>

                {/* Right: Key Factors (2x2 Grid) - Neon Dark Style */}
                <div className="grid grid-cols-2 gap-1.5 shrink-0">
                  <div className="bg-white/5 px-2 py-1.5 rounded-lg border border-white/5 min-w-[65px] flex flex-col items-center">
                    <p className="text-[7px] text-slate-500 font-black uppercase tracking-tighter mb-0.5">Review</p>
                    <div className="flex items-center gap-1">
                      <Star className="w-2.5 h-2.5 text-brand-amber fill-brand-amber" />
                      <span className="font-lexend font-bold text-[11px] text-white">{proposal.stats.avgRating.toFixed(1)}</span>
                    </div>
                  </div>
                  <div className="bg-white/5 px-2 py-1.5 rounded-lg border border-white/5 min-w-[65px] flex flex-col items-center">
                    <p className="text-[7px] text-slate-500 font-black uppercase tracking-tighter mb-0.5">Collab</p>
                    <div className="flex items-center gap-1">
                      <Briefcase className="w-2.5 h-2.5 text-brand-purple" />
                      <span className="font-lexend font-bold text-[11px] text-white">{proposal.stats.activeWorkspaces}</span>
                    </div>
                  </div>
                  <div className="bg-white/5 px-2 py-1.5 rounded-lg border border-white/5 min-w-[65px] flex flex-col items-center">
                    <p className="text-[7px] text-slate-500 font-black uppercase tracking-tighter mb-0.5">Projects</p>
                    <div className="flex items-center gap-1">
                      <Trophy className="w-2.5 h-2.5 text-brand-cyan" />
                      <span className="font-lexend font-bold text-[11px] text-white">{proposal.stats.projectCount}</span>
                    </div>
                  </div>
                  <div className="bg-white/5 px-2 py-1.5 rounded-lg border border-white/5 min-w-[65px] flex flex-col items-center">
                    <p className="text-[7px] text-slate-500 font-black uppercase tracking-tighter mb-0.5">Match</p>
                    <div className="flex items-center gap-1">
                      <Code className="w-2.5 h-2.5 text-brand-green" />
                      <span className="font-lexend font-bold text-[11px] text-white">{Math.round(proposal.stats.matchPercentage)}%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Proposal Content */}
              <div className="flex-1 space-y-4">
                <div className="bg-white/[0.03] p-3.5 rounded-xl border border-white/5">
                  <div className="flex items-center justify-between mb-2 text-[11px] font-black uppercase tracking-tight">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Clock className="w-3.5 h-3.5 text-brand-cyan" /> {proposal.timeline_days} Days Delivery
                    </span>
                    <span className="text-brand-green text-[12px] font-black">
                      {proposal.budget_expectation} {proposal.budget_currency}
                    </span>
                  </div>
                  <h4 className="font-lexend font-medium text-slate-200 text-[12px] leading-relaxed italic">
                    "{proposal.expertise_summary}"
                  </h4>
                </div>
                
                <p className="text-slate-400 text-[11px] leading-relaxed line-clamp-3 font-lexend">
                  {proposal.what_i_will_build}
                </p>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {proposal.tech_stack_for_this.slice(0, 4).map((tech: string) => (
                    <span key={tech} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/5 text-slate-300 font-bold text-[8px] uppercase tracking-wider">
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="mt-6 pt-4 border-t border-white/5 flex items-center gap-3">
                <button 
                  onClick={() => setSelectedProposal(proposal)}
                  suppressHydrationWarning
                  className="flex-1 h-10 rounded-xl bg-brand-purple text-white font-lexend font-black text-[10px] uppercase tracking-widest hover:bg-brand-purple/80 transition-all shadow-lg shadow-brand-purple/10"
                >
                  View Proposal
                </button>
                {proposal.status === 'approved' ? (
                  joinedProposalIds.has(proposal.id) ? (
                    <button
                      disabled
                      className="flex-1 h-10 rounded-xl bg-red-600 text-white border border-red-700 font-lexend font-black text-[10px] uppercase tracking-widest cursor-not-allowed opacity-90"
                    >
                      Already Joined
                    </button>
                  ) : (
                  <button 
                    onClick={() => setProposalToJoin(proposal)}
                    className="flex-1 h-10 rounded-xl bg-brand-green/20 text-brand-green border border-brand-green/30 font-lexend font-black text-[10px] uppercase tracking-widest hover:bg-brand-green/30 transition-all"
                  >
                    Make Him Join
                  </button>
                  )
                ) : (
                  <button 
                    onClick={() => handleApprove(proposal.id, proposal.developer.id)}
                    disabled={isApproving === proposal.id}
                    className="flex-1 h-10 rounded-xl bg-white/10 text-white font-lexend font-black text-[10px] uppercase tracking-widest hover:bg-white/20 transition-all disabled:opacity-50"
                  >
                    {isApproving === proposal.id ? 'Approving...' : 'Approve Proposal'}
                  </button>
                )}
                <Link 
                  href={`/profile/${proposal.developer.id}`}
                  className="w-10 h-10 rounded-xl bg-brand-green/10 hover:bg-brand-green/20 text-brand-green flex items-center justify-center transition-all group/link border border-brand-green/20"
                >
                  <ExternalLink className="w-5 h-5 group-hover/link:scale-110 transition-transform" />
                </Link>
              </div>
            </div>
          </div>
        ))}

          {proposals.length === 0 && (
            <div className="text-center py-20 bg-white/5 rounded-3xl border border-dashed border-white/10">
              <p className="text-slate-500 font-lexend">No proposals found for this post.</p>
            </div>
          )}
        </div>

        {/* Modal */}
        <MotionAnimatePresence>
          {selectedProposal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <MotionDiv
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelectedProposal(null)}
                className="fixed inset-0 bg-black/90 backdrop-blur-md"
              />
              
              <MotionDiv
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="relative w-full max-w-2xl max-h-[85vh] bg-[#0D0D0D] border border-white/10 rounded-[24px] shadow-2xl overflow-hidden flex flex-col"
              >
                <div className="p-6 border-b border-white/5 flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <Avatar src={selectedProposal.developer.avatar_url} size="md" />
                    <div>
                      <h3 className="font-lexend font-bold text-lg text-white">{selectedProposal.developer.full_name}</h3>
                      <p className="text-brand-cyan text-xs font-mono">Proposal for {post.title}</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedProposal(null)} className="p-2 text-slate-500 hover:text-white"><X className="w-6 h-6" /></button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                  <section>
                    <h4 className="text-white font-bold mb-2 flex items-center gap-2 text-sm uppercase tracking-wider text-brand-purple">
                      Expertise Summary
                    </h4>
                    <p className="text-slate-300 text-[14px] leading-relaxed bg-white/5 p-4 rounded-xl border border-white/5 italic">
                      "{selectedProposal.expertise_summary}"
                    </p>
                  </section>

                  <section>
                    <h4 className="text-white font-bold mb-2 flex items-center gap-2 text-sm uppercase tracking-wider text-brand-cyan">
                      What I Will Build
                    </h4>
                    <div className="prose prose-invert max-w-none text-slate-300 text-[14px] leading-relaxed bg-white/5 p-4 rounded-xl border border-white/5">
                      <SafeMarkdown>{selectedProposal.what_i_will_build}</SafeMarkdown>
                    </div>
                  </section>

                  {selectedProposal.relevant_experience && (
                    <section>
                      <h4 className="text-white font-bold mb-2 flex items-center gap-2 text-sm uppercase tracking-wider text-brand-amber">
                        Relevant Experience
                      </h4>
                      <p className="text-slate-300 text-[14px] leading-relaxed bg-white/5 p-4 rounded-xl border border-white/5">
                        {selectedProposal.relevant_experience}
                      </p>
                    </section>
                  )}

                  <section>
                    <h4 className="text-white font-bold mb-2 text-sm uppercase tracking-wider">Tech Stack</h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedProposal.tech_stack_for_this.map((tech: string) => (
                        <span key={tech} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/5 text-white font-mono text-[12px]">
                          {tech}
                        </span>
                      ))}
                    </div>
                  </section>
                </div>
              </MotionDiv>
            </div>
          )}
        </MotionAnimatePresence>

        {proposalToJoin && (
          <JoinTeamModal
            isOpen={true}
            onClose={() => setProposalToJoin(null)}
            proposal={proposalToJoin as any}
            onConfirm={handleJoinTeamConfirm}
            workspaces={ownedWorkspaces}
            developerInfo={proposalToJoin.developer}
            roleInfo={{ role_title: post.title }}
          />
        )}
      </>
  );
}
