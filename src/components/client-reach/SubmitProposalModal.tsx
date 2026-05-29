"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowLeft, Plus, CheckCircle2, Loader2, Zap, Lock } from "lucide-react";
import { submitProposal } from "@/app/actions/proposals";
import { Database } from "@/lib/supabase/types";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type HiringPost = Database["public"]["Tables"]["hiring_posts"]["Row"];

interface SubmitProposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: Pick<HiringPost, "id" | "title">;
  clientName: string;
}

export default function SubmitProposalModal({
  isOpen,
  onClose,
  post,
  clientName,
}: SubmitProposalModalProps) {
  // Form State
  const [expertise, setExpertise] = useState("");
  const [willBuild, setWillBuild] = useState("");
  const [experience, setExperience] = useState("");
  const [timeline, setTimeline] = useState<number | "">("");
  
  // Tech Stack State
  const [techStack, setTechStack] = useState<string[]>([]);
  const [techInput, setTechInput] = useState("");

  // Budget State
  const [budgetAmount, setBudgetAmount] = useState<number | "">("");
  const [budgetCurrency, setBudgetCurrency] = useState("INR");
  const [budgetNotes, setBudgetNotes] = useState("");

  // UI State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [limitMessage, setLimitMessage] = useState("");
  const router = useRouter();

  // Responsive Check
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Prevent background scroll when open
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

  // Handle tech stack tags
  const handleAddTech = (e: React.KeyboardEvent<HTMLInputElement> | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    const cleanTech = techInput.trim();
    if (cleanTech && !techStack.includes(cleanTech)) {
      setTechStack([...techStack, cleanTech]);
    }
    setTechInput("");
  };

  const removeTech = (techToRemove: string) => {
    setTechStack(techStack.filter(t => t !== techToRemove));
  };

  // Validation
  const isExpertiseValid = expertise.length >= 50 && expertise.length <= 500;
  const isWillBuildValid = willBuild.length >= 50 && willBuild.length <= 2000;
  const isExperienceValid = experience.length <= 2000;
  const isTimelineValid = typeof timeline === 'number' && timeline >= 1 && timeline <= 730;
  const isBudgetNotesValid = budgetNotes.length <= 300;

  const isFormValid = isExpertiseValid && isWillBuildValid && isExperienceValid && isTimelineValid && isBudgetNotesValid;

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || typeof timeline !== 'number') return;

    setIsSubmitting(true);

    const result = await submitProposal({
      post_id: post.id,
      expertise_summary: expertise,
      what_i_will_build: willBuild,
      relevant_experience: experience || undefined,
      timeline_days: timeline,
      tech_stack_for_this: techStack,
      budget_expectation: budgetAmount !== "" ? Number(budgetAmount) : undefined,
      budget_currency: budgetCurrency,
      budget_notes: budgetNotes || undefined,
    });

    setIsSubmitting(false);

    if (result.error) {
      if ((result as any).errorCode === 'PROPOSAL_LIMIT_REACHED') {
        // Show a dedicated upgrade screen instead of just a toast
        setLimitMessage(result.error);
        setLimitReached(true);
      } else {
        toast.error(result.error);
      }
      return;
    }

    setIsSuccess(true);

    // Auto-close after 3 seconds
    setTimeout(() => {
      setIsSuccess(false);
      // Reset form
      setExpertise("");
      setWillBuild("");
      setExperience("");
      setTimeline("");
      setTechStack([]);
      setBudgetAmount("");
      setBudgetNotes("");
      onClose();
    }, 3000);
  };

  // Character counter helper
  const renderCounter = (current: number, max: number, min?: number) => {
    const isNearMax = current >= max * 0.9;
    const isAtMax = current >= max;
    const isBelowMin = min ? current > 0 && current < min : false;
    
    let colorClass = "text-[#555555]";
    if (isAtMax) colorClass = "text-brand-red";
    else if (isNearMax) colorClass = "text-brand-amber";
    else if (isBelowMin) colorClass = "text-brand-amber";

    return (
      <span className={`font-mono text-[11px] ${colorClass}`}>
        {current}/{max}
      </span>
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
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center pointer-events-none">
            <motion.div
              initial={isMobile ? { y: "100%" } : { opacity: 0, scale: 0.95, y: 10 }}
              animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
              exit={isMobile ? { y: "100%" } : { opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", bounce: 0, duration: 0.4 }}
              className={`
                pointer-events-auto bg-[linear-gradient(145deg,#161616,#0A0A0A,#111111)]
                border border-brand-cyan/30 flex flex-col shadow-[0_0_40px_rgba(0,212,255,0.1)]
                ${isMobile 
                  ? 'w-full h-[90vh] rounded-t-[20px] rounded-b-none border-b-0' 
                  : 'w-full max-w-[600px] max-h-[85vh] rounded-[16px]'}
              `}
            >
              {isSuccess ? (
                // SUCCESS STATE
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex-1 flex flex-col items-center justify-center p-8 text-center"
                >
                  <div className="w-20 h-20 rounded-full bg-brand-green/20 flex items-center justify-center mb-6">
                    <CheckCircle2 className="w-10 h-10 text-brand-green" />
                  </div>
                  <h2 className="font-lexend font-bold text-2xl text-white mb-3">Proposal Submitted!</h2>
                  <p className="font-mona text-[15px] text-[#A0A0A0] max-w-[300px] mb-2">
                    The client will review your proposal with AI assistance.
                  </p>
                  <p className="font-mona text-[14px] text-brand-cyan">
                    You'll be notified if your proposal is approved.
                  </p>
                </motion.div>
              ) : limitReached ? (
                // LIMIT REACHED STATE — upgrade prompt
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex-1 flex flex-col items-center justify-center p-8 text-center"
                >
                  <div className="w-20 h-20 rounded-full bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mb-6">
                    <Lock className="w-10 h-10 text-orange-400" />
                  </div>
                  <h2 className="font-lexend font-bold text-2xl text-white mb-3">Proposal Limit Reached</h2>
                  <p className="font-mona text-[14px] text-[#A0A0A0] max-w-[320px] mb-6 leading-relaxed">
                    {limitMessage}
                  </p>
                  <div className="w-full max-w-[300px] space-y-3">
                    <button
                      onClick={() => { onClose(); router.push('/#pricing'); }}
                      className="w-full h-[52px] rounded-xl bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 text-white font-lexend font-bold text-[15px] flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(139,92,246,0.3)] hover:scale-[1.01]"
                    >
                      <Zap className="w-5 h-5" />
                      Upgrade to Developer Pro
                    </button>
                    <button
                      onClick={() => { setLimitReached(false); onClose(); }}
                      className="w-full h-[44px] rounded-xl bg-white/5 hover:bg-white/10 text-[#A0A0A0] hover:text-white font-mona text-[14px] transition-colors"
                    >
                      Close
                    </button>
                  </div>
                </motion.div>
              ) : (
                // FORM STATE
                <>
                  {/* Header */}
                  <div className="flex-shrink-0 border-b border-white/10 px-4 py-4 md:px-6 md:py-5 flex items-center justify-between sticky top-0 bg-[#0A0A0A]/80 backdrop-blur-md z-10 rounded-t-[16px]">
                    <div className="flex items-center gap-3 overflow-hidden">
                      {isMobile && (
                        <button onClick={onClose} className="p-1 -ml-1 text-[#A0A0A0] hover:text-white">
                          <ArrowLeft className="w-5 h-5" />
                        </button>
                      )}
                      <div className="truncate">
                        <h2 className="font-lexend font-bold text-[18px] md:text-[20px] text-white leading-tight">
                          Submit Proposal
                        </h2>
                        <p className="font-mona text-[12px] md:text-[13px] text-brand-cyan truncate">
                          for: {post.title}
                        </p>
                      </div>
                    </div>
                    {!isMobile && (
                      <button onClick={onClose} className="p-1 text-[#A0A0A0] hover:text-white shrink-0 ml-4">
                        <X className="w-5 h-5" />
                      </button>
                    )}
                  </div>

                  {/* Scrollable Content */}
                  <div className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar" data-lenis-prevent>
                    <form id="proposal-form" onSubmit={handleSubmit} className="flex flex-col gap-8">
                      
                      {/* 1. Expertise Summary */}
                      <div className="flex flex-col gap-2">
                        <div className="flex items-end justify-between">
                          <label className="font-lexend font-bold text-[14px] text-white">
                            What makes you the right fit? <span className="text-brand-red">*</span>
                          </label>
                          {renderCounter(expertise.length, 500, 50)}
                        </div>
                        <textarea
                          value={expertise}
                          onChange={(e) => setExpertise(e.target.value)}
                          placeholder={`I specialize in building...\nI've built similar projects like...`}
                          className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white placeholder-[#555] min-h-[100px] resize-y focus:outline-none focus:border-brand-cyan focus:ring-1 focus:ring-brand-cyan"
                          maxLength={500}
                        />
                      </div>

                      {/* 2. What I Will Build */}
                      <div className="flex flex-col gap-2">
                        <div className="flex items-end justify-between">
                          <label className="font-lexend font-bold text-[14px] text-white">
                            Describe what you'll build for the client <span className="text-brand-red">*</span>
                          </label>
                          {renderCounter(willBuild.length, 2000, 50)}
                        </div>
                        <textarea
                          value={willBuild}
                          onChange={(e) => setWillBuild(e.target.value)}
                          placeholder={`I will build a complete...\nincluding features such as...`}
                          className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white placeholder-[#555] min-h-[150px] resize-y focus:outline-none focus:border-brand-cyan focus:ring-1 focus:ring-brand-cyan"
                          maxLength={2000}
                        />
                      </div>

                      {/* 3. Relevant Experience */}
                      <div className="flex flex-col gap-2">
                        <div className="flex items-end justify-between">
                          <div>
                            <label className="font-lexend font-bold text-[14px] text-white block">
                              Show relevant past work <span className="font-mona font-normal text-[12px] text-[#A0A0A0]">(optional)</span>
                            </label>
                            <p className="font-mona text-[11px] text-brand-purple mt-0.5">Your profile projects will also be visible to the client automatically.</p>
                          </div>
                          {renderCounter(experience.length, 2000)}
                        </div>
                        <textarea
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          placeholder={`In my previous project, I built a similar system that...`}
                          className="w-full bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white placeholder-[#555] min-h-[100px] resize-y focus:outline-none focus:border-brand-cyan focus:ring-1 focus:ring-brand-cyan"
                          maxLength={2000}
                        />
                      </div>

                      {/* 4. Timeline */}
                      <div className="flex flex-col gap-2">
                        <label className="font-lexend font-bold text-[14px] text-white">
                          How many days to complete? <span className="text-brand-red">*</span>
                        </label>
                        <p className="font-mona text-[11px] text-[#A0A0A0]">Be realistic — clients value accurate timelines over impossible promises.</p>
                        <div className="relative w-[150px]">
                          <input
                            type="number"
                            min="1"
                            max="730"
                            value={timeline}
                            onChange={(e) => setTimeline(e.target.value ? parseInt(e.target.value) : "")}
                            placeholder="e.g. 14"
                            className="w-full bg-[#111] border border-white/10 rounded-xl p-3 pr-12 font-mona text-[14px] text-white placeholder-[#555] focus:outline-none focus:border-brand-cyan focus:ring-1 focus:ring-brand-cyan"
                          />
                          <span className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-[12px] text-[#555]">days</span>
                        </div>
                      </div>

                      {/* 5. Tech Stack */}
                      <div className="flex flex-col gap-2">
                        <label className="font-lexend font-bold text-[14px] text-white block">
                          Technologies you'll use
                        </label>
                        
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={techInput}
                            onChange={(e) => setTechInput(e.target.value)}
                            onKeyDown={handleAddTech}
                            placeholder="e.g. Next.js, PostgreSQL"
                            className="flex-1 bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white placeholder-[#555] focus:outline-none focus:border-brand-cyan focus:ring-1 focus:ring-brand-cyan"
                          />
                          <button
                            type="button"
                            onClick={handleAddTech}
                            className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors flex items-center justify-center text-brand-cyan"
                          >
                            <Plus className="w-5 h-5" />
                          </button>
                        </div>
                        
                        {techStack.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {techStack.map(tech => (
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

                      {/* 6. Budget Expectation */}
                      <div className="flex flex-col gap-2">
                        <div>
                          <label className="font-lexend font-bold text-[14px] text-white block">
                            Your budget expectation <span className="font-mona font-normal text-[12px] text-[#A0A0A0]">(optional)</span>
                          </label>
                          <p className="font-mona text-[11px] text-[#A0A0A0] mt-0.5">If post has no budget, negotiable is fine. Leave amount empty if unsure.</p>
                        </div>
                        
                        <div className="flex gap-2 mb-2">
                          <select 
                            value={budgetCurrency}
                            onChange={(e) => setBudgetCurrency(e.target.value)}
                            className="w-[90px] bg-[#111] border border-white/10 rounded-xl px-3 font-mona text-[14px] text-white focus:outline-none focus:border-brand-cyan"
                          >
                            <option value="INR">₹ INR</option>
                            <option value="USD">$ USD</option>
                            <option value="EUR">€ EUR</option>
                            <option value="GBP">£ GBP</option>
                          </select>
                          <input
                            type="number"
                            min="0"
                            value={budgetAmount}
                            onChange={(e) => setBudgetAmount(e.target.value ? parseFloat(e.target.value) : "")}
                            placeholder="Amount"
                            className="flex-1 bg-[#111] border border-white/10 rounded-xl p-3 font-mona text-[14px] text-white placeholder-[#555] focus:outline-none focus:border-brand-cyan focus:ring-1 focus:ring-brand-cyan"
                          />
                        </div>

                        <div className="relative">
                          <textarea
                            value={budgetNotes}
                            onChange={(e) => setBudgetNotes(e.target.value)}
                            placeholder="Any notes about the budget? (e.g. Hourly rate vs fixed, project phases)"
                            className="w-full bg-[#111] border border-white/10 rounded-xl p-3 pb-8 font-mona text-[14px] text-white placeholder-[#555] min-h-[80px] resize-y focus:outline-none focus:border-brand-cyan focus:ring-1 focus:ring-brand-cyan"
                            maxLength={300}
                          />
                          <div className="absolute bottom-3 right-3">
                            {renderCounter(budgetNotes.length, 300)}
                          </div>
                        </div>
                      </div>

                    </form>
                  </div>

                  {/* Footer / Submit Button */}
                  <div className="flex-shrink-0 border-t border-white/10 p-4 md:p-6 bg-[#0A0A0A]/80 backdrop-blur-md rounded-b-[16px]">
                    <button
                      form="proposal-form"
                      type="submit"
                      disabled={!isFormValid || isSubmitting}
                      className={`w-full h-[52px] rounded-xl font-lexend font-medium text-[15px] flex items-center justify-center gap-2 transition-all
                        ${isFormValid && !isSubmitting
                          ? "bg-brand-cyan hover:bg-brand-cyan/90 text-black shadow-[0_0_20px_rgba(0,212,255,0.3)] transform hover:scale-[1.01]"
                          : "bg-white/5 text-[#555555] cursor-not-allowed border border-white/5"
                        }
                      `}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" /> Submitting...
                        </>
                      ) : (
                        <>🚀 Submit Proposal</>
                      )}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
