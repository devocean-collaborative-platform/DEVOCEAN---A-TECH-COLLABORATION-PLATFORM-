"use client";
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { HubProposal, ProposalStatus } from '../types';

interface ProposalCardProps {
  proposal: HubProposal;
  onAccept: (proposal: HubProposal) => void;
  onReject: (proposal: HubProposal) => void;
  developerInfo?: {
    full_name?: string;
    avatar_url?: string;
    primary_domain?: string;
  };
  roleInfo?: {
    role_title?: string;
  };
}

export const ProposalCard: React.FC<ProposalCardProps> = React.memo(({ 
  proposal, 
  onAccept, 
  onReject,
  developerInfo,
  roleInfo
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isPending = proposal.status === ProposalStatus.PENDING || proposal.status === ProposalStatus.UNDER_REVIEW;
  const isAccepted = proposal.status === ProposalStatus.ACCEPTED;
  const isRejected = proposal.status === ProposalStatus.REJECTED;

  const domainColor = '#00D4FF'; // Could map based on domain if passed down

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: isRejected ? 0.5 : 1, y: 0 }}
      className="p-[14px] rounded-[10px]"
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.07)'
      }}
    >
      {/* ─── TOP ROW ─── */}
      <div className="flex gap-3 mb-4">
        {/* Left: Avatar */}
        <div 
          className="w-[44px] h-[44px] rounded-full bg-slate-800 shrink-0 cursor-pointer transition-all hover:ring-2 relative group"
          style={{ '--tw-ring-color': domainColor } as React.CSSProperties}
          onClick={() => window.open(`/profile/${proposal.developer_id}`, '_blank')}
        >
          {developerInfo?.avatar_url ? (
            <img src={developerInfo.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#555] font-bold">
              {developerInfo?.full_name?.charAt(0) || 'D'}
            </div>
          )}
          {/* Tooltip */}
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#111] text-white text-[10px] px-2 py-1 rounded border border-white/[0.1] whitespace-nowrap z-10 pointer-events-none">
            ↗ View Profile
          </div>
        </div>

        {/* Center: Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-white truncate" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '14px' }}>
              {developerInfo?.full_name || 'Developer'}
            </h4>
            <span style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px', color: domainColor }}>
              {developerInfo?.primary_domain || 'Fullstack'}
            </span>
          </div>
          <p className="text-[#A0A0A0] truncate" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '12px' }}>
            Applied for: {roleInfo?.role_title || 'Role'}
          </p>
        </div>

        {/* Right: Meta */}
        <div className="shrink-0 text-right flex flex-col items-end gap-1">
          <span 
            className="px-1.5 py-0.5 rounded-[4px]"
            style={{ 
              fontFamily: '"JetBrains Mono", monospace', 
              fontSize: '10px',
              color: '#22C55E',
              background: 'rgba(34,197,94,0.1)'
            }}
          >
            {proposal.availability_hours} hrs/wk
          </span>
          <span className="text-[#555555]" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '11px' }}>
            {formatDistanceToNow(new Date(proposal.created_at), { addSuffix: true }).replace('about ', '')}
          </span>
        </div>
      </div>

      {/* ─── EXPERTISE SUMMARY ─── */}
      <div className="mb-4">
        <p 
          className={`text-[#C0C0C0] leading-[1.6] ${!isExpanded ? 'line-clamp-3' : ''} cursor-pointer`}
          style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '14px' }}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {proposal.expertise_summary}
        </p>
      </div>

      {/* ─── HOW WILL CONTRIBUTE ─── */}
      <div className="mb-4 p-3 rounded-[8px]" style={{ background: 'rgba(255,255,255,0.02)' }}>
        <p className="text-[#555555] mb-1" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '12px' }}>
          What they'll build:
        </p>
        <p 
          className={`text-[#C0C0C0] ${!isExpanded ? 'line-clamp-3' : ''}`}
          style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '13px' }}
        >
          {proposal.how_i_will_contribute}
        </p>
      </div>

      {/* ─── TECH STACK ─── */}
      {proposal.tech_stack_for_role?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {proposal.tech_stack_for_role.map(tech => (
            <span 
              key={tech} 
              className="px-2 py-0.5 rounded-[6px]"
              style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: '10px',
                color: '#A0A0A0',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)'
              }}
            >
              {tech}
            </span>
          ))}
        </div>
      )}

      {/* ─── ACTION BUTTONS / STATES ─── */}
      {isPending && (
        <div className="flex gap-3 mt-2">
          <button 
            onClick={() => onAccept(proposal)}
            className="flex-1 h-[36px] flex items-center justify-center gap-1.5 rounded-[6px] transition-all"
            style={{
              fontFamily: 'Lexend, sans-serif',
              fontWeight: 500,
              fontSize: '13px',
              color: 'white',
              background: 'rgba(34,197,94,0.1)',
              border: '1px solid rgba(34,197,94,0.4)',
              boxShadow: '0 0 10px rgba(34,197,94,0.1)'
            }}
          >
            <Check size={14} /> Join Team
          </button>
          <button 
            onClick={() => onReject(proposal)}
            className="px-4 h-[36px] flex items-center justify-center gap-1.5 rounded-[6px] transition-all hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30"
            style={{
              fontFamily: 'Lexend, sans-serif',
              fontWeight: 500,
              fontSize: '13px',
              color: '#A0A0A0',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.08)'
            }}
          >
            <X size={14} /> Reject
          </button>
        </div>
      )}

      {isAccepted && (
        <div className="mt-2 flex items-center gap-2">
          <span 
            className="flex items-center gap-1 px-2 py-1 rounded-[6px]"
            style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '11px', color: '#22C55E', background: 'rgba(34,197,94,0.1)' }}
          >
            <Check size={12} /> Joined Team
          </span>
          {proposal.joined_at && (
            <span className="text-[#555]" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '11px' }}>
              Added {formatDistanceToNow(new Date(proposal.joined_at), { addSuffix: true })}
            </span>
          )}
        </div>
      )}

      {isRejected && (
        <div className="mt-2">
          <span 
            className="px-2 py-1 rounded-[6px]"
            style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '11px', color: '#555', background: 'rgba(255,255,255,0.04)' }}
          >
            Rejected
          </span>
        </div>
      )}

    </motion.div>
  );
});

ProposalCard.displayName = 'ProposalCard';

