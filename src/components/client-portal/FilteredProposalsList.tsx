"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Star, Briefcase, Code, CheckCircle, Clock, ExternalLink, Trophy, Eye, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";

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

  return (
    <>
      <div className="space-y-4">
        {proposals.map((proposal, index) => (
          <div 
            key={proposal.id}
            className="group relative bg-[#0D0D0D] border border-white/5 rounded-2xl overflow-hidden hover:border-brand-purple/30 transition-all duration-500"
          >
            {/* Ranking Badge */}
            <div className={`absolute top-0 left-0 w-10 h-10 flex items-center justify-center font-lexend font-black text-lg z-10
              ${index === 0 ? 'bg-brand-amber text-black' : index === 1 ? 'bg-slate-300 text-black' : index === 2 ? 'bg-[#CD7F32] text-black' : 'bg-white/5 text-[#444]'}
            `}>
              {index + 1}
            </div>

            <div className="p-4 pl-14">
              <div className="flex flex-col lg:flex-row gap-6">
                {/* Left: Dev Info */}
                <div className="lg:w-[280px] border-r border-white/5 pr-6 shrink-0">
                  <div className="flex items-center gap-3 mb-3">
                    <Avatar 
                      src={proposal.developer.avatar_url}
                      fallback={proposal.developer.full_name?.substring(0, 2).toUpperCase()}
                      size="md"
                      className="border border-white/10 group-hover:border-brand-purple/50 transition-colors"
                    />
                    <div>
                      <h3 className="font-lexend font-bold text-[15px] flex items-center gap-1.5 whitespace-nowrap overflow-hidden text-ellipsis max-w-[150px]">
                        {proposal.developer.full_name}
                        {proposal.developer.is_verified && <CheckCircle className="w-3.5 h-3.5 text-brand-cyan" />}
                      </h3>
                      <p className="text-slate-500 text-[10px] font-mono uppercase tracking-wider">{proposal.developer.primary_profession || 'Developer'}</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                      <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-0.5">Rating</p>
                      <div className="flex items-center gap-1">
                        <Star className="w-3 h-3 text-brand-amber fill-brand-amber" />
                        <span className="font-lexend font-bold text-[11px]">{proposal.stats.avgRating.toFixed(1)}</span>
                      </div>
                    </div>
                    <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                      <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-0.5">Workspaces</p>
                      <div className="flex items-center gap-1">
                        <Briefcase className="w-3 h-3 text-brand-purple" />
                        <span className="font-lexend font-bold text-[11px]">{proposal.stats.activeWorkspaces}</span>
                      </div>
                    </div>
                    <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                      <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-0.5">Projects</p>
                      <div className="flex items-center gap-1">
                        <Trophy className="w-3 h-3 text-brand-cyan" />
                        <span className="font-lexend font-bold text-[11px]">{proposal.stats.projectCount}</span>
                      </div>
                    </div>
                    <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                      <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-0.5">Match</p>
                      <div className="flex items-center gap-1">
                        <Code className="w-3 h-3 text-brand-green" />
                        <span className="font-lexend font-bold text-[11px]">{Math.round(proposal.stats.matchPercentage)}%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Proposal Details */}
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 font-mono">
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {proposal.timeline_days} Days Delivery</span>
                        <span className="w-0.5 h-0.5 rounded-full bg-white/20" />
                        <span className="text-brand-green font-bold">{proposal.budget_expectation} {proposal.budget_currency}</span>
                      </div>
                      <span className="text-[9px] text-slate-600 font-mono">Submitted {formatDistanceToNow(new Date(proposal.created_at))} ago</span>
                    </div>
                    
                    <h4 className="font-lexend font-bold text-white text-[14px] mb-1.5 italic line-clamp-1">"{proposal.expertise_summary}"</h4>
                    <p className="text-slate-400 text-[12px] line-clamp-2 leading-relaxed mb-4">
                      {proposal.what_i_will_build}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {proposal.tech_stack_for_this.slice(0, 6).map((tech: string) => (
                        <span key={tech} className="px-2 py-0.5 rounded bg-white/5 border border-white/5 text-slate-400 font-mono text-[9px]">
                          {tech}
                        </span>
                      ))}
                      {proposal.tech_stack_for_this.length > 6 && (
                        <span className="px-2 py-0.5 rounded bg-white/5 border border-white/5 text-slate-500 font-mono text-[9px]">
                          +{proposal.tech_stack_for_this.length - 6}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-end gap-3">
                    <button 
                      onClick={() => setSelectedProposal(proposal)}
                      className="px-4 py-2 rounded-xl bg-brand-purple/10 hover:bg-brand-purple/20 border border-brand-purple/20 text-brand-purple font-lexend font-medium text-[12px] flex items-center gap-2 transition-all"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Proposal
                    </button>
                    <Link 
                      href={`/profile/${proposal.developer.id}`}
                      className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-lexend font-medium text-[12px] flex items-center gap-2 transition-all"
                    >
                      Visit Profile <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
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
      </>
  );
}
