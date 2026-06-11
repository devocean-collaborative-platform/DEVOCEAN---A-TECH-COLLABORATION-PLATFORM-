"use client";
import React from 'react';
import { useRouter } from 'next/navigation';
import { Hammer, Plus } from 'lucide-react';

interface HubHeaderProps {
  onShareBuild: () => void;
  hasWorkspaces?: boolean;
  stats?: {
    activeBuilds: number;
    openRoles: number;
    developersBrowsing: number;
  };
}

export const HubHeader: React.FC<HubHeaderProps> = ({ 
  onShareBuild, 
  hasWorkspaces = true, 
  stats 
}) => {
  const router = useRouter();

  return (
    <div className="w-full bg-black pt-24 pb-8 px-4 md:px-8 border-b border-white/[0.06]">
      <div className="max-w-7xl mx-auto flex flex-col gap-8">
        
        {/* Top Row: Title & Action */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 
              className="text-[30px] md:text-[38px] lg:text-[52px] font-bold tracking-tight mb-2"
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
            <p 
              className="text-[#A0A0A0] text-[14px] md:text-[16px]"
              style={{ fontFamily: 'Fredoka, sans-serif' }}
            >
              Find open roles of different teams and submit your proposal based on your expertise and skills — once accepted, you will directly enter into the team and build together.
            </p>
          </div>

          <div>
            {hasWorkspaces ? (
              <button
                suppressHydrationWarning
                onClick={onShareBuild}
                className="flex items-center gap-2 px-5 h-[44px] md:h-[48px] rounded-lg text-white bg-[#7B2FFF]/10 border border-[#7B2FFF] shadow-[0_0_15px_rgba(123,47,255,0.3)] hover:shadow-[0_0_25px_rgba(123,47,255,0.5)] hover:bg-[#7B2FFF]/20 transition-all"
                style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '14px' }}
              >
                <Hammer size={16} />
                Share Your Build
              </button>
            ) : (
              <button
                suppressHydrationWarning
                onClick={() => router.push('/active-team')}
                className="flex items-center gap-2 px-5 h-[44px] md:h-[48px] rounded-lg text-white bg-[#7B2FFF]/10 border border-[#7B2FFF] shadow-[0_0_15px_rgba(123,47,255,0.3)] hover:shadow-[0_0_25px_rgba(123,47,255,0.5)] hover:bg-[#7B2FFF]/20 transition-all"
                style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '14px' }}
              >
                <Plus size={16} />
                Create a Workspace First
              </button>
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

