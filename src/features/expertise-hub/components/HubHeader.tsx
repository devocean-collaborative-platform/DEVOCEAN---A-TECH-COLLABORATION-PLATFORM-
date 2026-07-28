"use client";
import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Hammer, Plus, Info, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface HubHeaderProps {
  onShareBuild: () => void;
  hasWorkspaces?: boolean;
  userRole?: string | null;
  hasProjects?: boolean;
  stats?: {
    activeBuilds: number;
    openRoles: number;
    developersBrowsing: number;
  };
}

export const HubHeader: React.FC<HubHeaderProps> = ({ 
  onShareBuild, 
  hasWorkspaces = true, 
  userRole,
  hasProjects = false,
  stats 
}) => {
  const router = useRouter();
  const [showGuide, setShowGuide] = useState(false);
  const [showEligibilityMsg, setShowEligibilityMsg] = useState(false);
  const guideRef = useRef<HTMLDivElement>(null);

  const handleShareClick = () => {
    if (hasProjects || hasWorkspaces) {
      onShareBuild();
    } else {
      setShowEligibilityMsg(true);
      setTimeout(() => setShowEligibilityMsg(false), 4000);
    }
  };

  // Close guide popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (guideRef.current && !guideRef.current.contains(e.target as Node)) {
        setShowGuide(false);
      }
    };
    if (showGuide) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showGuide]);

  return (
    <div className="w-full bg-black pt-24 pb-8 px-4 md:px-8 border-b border-white/[0.06]">
      <div className="max-w-7xl mx-auto flex flex-col gap-8">
        
        {/* Top Row: Title & Action */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            {/* Title + Info icon row */}
            <div className="flex items-center gap-3 mb-2">
              <h1 
                className="text-[30px] md:text-[38px] lg:text-[52px] font-bold tracking-tight"
                style={{ 
                  fontFamily: 'Lexend, sans-serif',
                  background: 'linear-gradient(90deg, #FFFFFF 0%, #FFFFFF 50%, #7B2FFF 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                  color: 'transparent'
                }}
              >
                Expertise Hub
              </h1>
              {/* Yellow info icon with popup */}
              <div className="relative" ref={guideRef}>
                <button
                  suppressHydrationWarning
                  onClick={() => setShowGuide(v => !v)}
                  title="How proposals work"
                  className="flex items-center justify-center w-7 h-7 rounded-full transition-all hover:bg-yellow-400/10 mt-1"
                  style={{ color: '#F59E0B' }}
                >
                  <Info size={20} />
                </button>

                <AnimatePresence>
                  {showGuide && (
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.95 }}
                      className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[100] w-[calc(100vw-32px)] max-w-[380px] max-h-[85vh] overflow-y-auto rounded-[14px] p-5 shadow-2xl"
                      style={{
                        background: 'linear-gradient(160deg, #1A1A1A, #111)',
                        border: '1px solid rgba(245,158,11,0.35)',
                        boxShadow: '0 8px 40px rgba(0,0,0,0.6), 0 0 20px rgba(245,158,11,0.08)',
                      }}
                    >
                      {/* Header */}
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <Info size={15} color="#F59E0B" />
                          <span
                            className="text-white font-semibold"
                            style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                          >
                            How Proposals Work
                          </span>
                        </div>
                        <button onClick={() => setShowGuide(false)} className="text-[#555] hover:text-white transition-colors">
                          <X size={16} />
                        </button>
                      </div>

                      {/* Rules */}
                      <ul className="space-y-3">
                        {[
                          {
                            icon: '🔨',
                            label: 'Who can share a build?',
                            desc: 'Only developers who have at least one active workspace or at least one published project on their profile can share build cards.',
                          },
                          {
                            icon: '📋',
                            label: 'Apply to one role only',
                            desc: 'You can only submit one proposal per build card at a time. Choose the role that best matches your skills.',
                          },
                          {
                            icon: '⏳',
                            label: 'While Pending / Under Review',
                            desc: 'Once applied, all other Apply buttons on the same card are locked until the owner makes a decision.',
                          },
                          {
                            icon: '❌',
                            label: 'If Rejected',
                            desc: 'You cannot re-apply to the same role you were rejected from. However, other open roles on that card become available again.',
                          },
                          {
                            icon: '✅',
                            label: 'If Accepted',
                            desc: 'Congratulations — you join the team! All roles on that build card are permanently locked for you.',
                          },
                          {
                            icon: '🔄',
                            label: 'Withdrew your proposal?',
                            desc: 'If you withdraw, you are free to apply again to any open role on that card.',
                          },
                        ].map((rule, i) => (
                          <li key={i} className="flex gap-3">
                            <span className="text-base shrink-0 mt-0.5">{rule.icon}</span>
                            <div>
                              <p
                                className="text-white mb-0.5"
                                style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 600, fontSize: '12px' }}
                              >
                                {rule.label}
                              </p>
                              <p
                                className="text-[#888] leading-relaxed"
                                style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '11px' }}
                              >
                                {rule.desc}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <p 
              className="text-[#A0A0A0] text-[14px] md:text-[16px]"
              style={{ fontFamily: 'Fredoka, sans-serif' }}
            >
              Find open roles of different teams and submit your proposal based on your expertise and skills — once accepted, you will directly enter into the team and build together.
            </p>
          </div>

          <div>
            {userRole !== 'client' && (
              <div className="relative">
                <button
                  suppressHydrationWarning
                  onClick={handleShareClick}
                  className="flex items-center gap-2 px-5 h-[44px] md:h-[48px] rounded-lg text-white bg-[#7B2FFF]/10 border border-[#7B2FFF] shadow-[0_0_15px_rgba(123,47,255,0.3)] hover:shadow-[0_0_25px_rgba(123,47,255,0.5)] hover:bg-[#7B2FFF]/20 transition-all"
                  style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '14px' }}
                >
                  <Hammer size={16} />
                  Share Your Build
                </button>
                
                <AnimatePresence>
                  {showEligibilityMsg && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                      className="absolute top-[calc(100%+8px)] right-0 w-[240px] p-3 rounded-lg z-[100]"
                      style={{
                        background: 'rgba(255, 0, 0, 0.15)',
                        border: '1px solid rgba(255, 0, 0, 0.3)',
                        backdropFilter: 'blur(10px)',
                      }}
                    >
                      <p className="text-[12px] text-red-200 leading-tight font-medium" style={{ fontFamily: '"Mona Sans", sans-serif' }}>
                        You need to have either one active workspace or at least one uploaded project.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Stats Strip */}
        {stats && (
          <div className="flex overflow-x-auto gap-6 bg-white/[0.02] border border-white/[0.06] rounded-[10px] py-[12px] px-[20px] scrollbar-hide">
            <div className="flex items-center gap-3 min-w-max">
              <span className="text-xl">🔨</span>
              <div className="flex flex-col">
                <span className="text-[#00D4FF] text-[18px]" style={{ fontFamily: '"JetBrains Mono", monospace' }}>
                  {stats.activeBuilds}
                </span>
                <span className="text-[#555555] text-[12px]" style={{ fontFamily: '"Mona Sans", sans-serif' }}>
                  Active Builds
                </span>
              </div>
            </div>
            
            <div className="w-px h-10 bg-white/[0.06] shrink-0" />
            
            <div className="flex items-center gap-3 min-w-max">
              <span className="text-xl">🟢</span>
              <div className="flex flex-col">
                <span className="text-[#22C55E] text-[18px]" style={{ fontFamily: '"JetBrains Mono", monospace' }}>
                  {stats.openRoles}
                </span>
                <span className="text-[#555555] text-[12px]" style={{ fontFamily: '"Mona Sans", sans-serif' }}>
                  Open Roles
                </span>
              </div>
            </div>

            <div className="w-px h-10 bg-white/[0.06] shrink-0" />

            <div className="flex items-center gap-3 min-w-max">
              <span className="text-xl">👥</span>
              <div className="flex flex-col">
                <span className="text-[#F59E0B] text-[18px]" style={{ fontFamily: '"JetBrains Mono", monospace' }}>
                  {stats.developersBrowsing}
                </span>
                <span className="text-[#555555] text-[12px]" style={{ fontFamily: '"Mona Sans", sans-serif' }}>
                  Developers Browsing
                </span>
              </div>
            </div>
          </div>
        )}
        
      </div>
    </div>
  );
};

