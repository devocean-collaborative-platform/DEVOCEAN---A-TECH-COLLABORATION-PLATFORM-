"use client";
import React from 'react';
import { motion } from 'framer-motion';
import { HubRole, RoleStatus } from '../types';

interface RolePillProps {
  role: HubRole;
  onApply?: (role: HubRole) => void;
  onCloseRole?: (role: HubRole) => void;
  isOwner?: boolean;
  currentUserId?: string;
}

export const RolePill: React.FC<RolePillProps> = React.memo(({ role, onApply, onCloseRole, isOwner, currentUserId }) => {
  const isOpen = role.status === RoleStatus.OPEN;

  if (isOpen) {
    return (
      <div 
        className="flex items-start gap-[10px] mb-2 p-[10px_14px] rounded-[10px]"
        style={{
          background: 'rgba(34,197,94,0.05)',
          border: '1px solid rgba(34,197,94,0.28)'
        }}
      >
        {/* Left: Green pulsing dot */}
        <div className="mt-1 shrink-0 flex items-center justify-center">
          <motion.div
            className="w-2 h-2 rounded-full bg-[#22C55E]"
            animate={{
              scale: [1, 1.5, 1],
              opacity: [1, 0.5, 1],
            }}
            transition={{
              duration: 2.5,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
        </div>

        {/* Center: Content */}
        <div className="flex-1 min-w-0">
          <h4 
            className="text-white mb-0.5 truncate"
            style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '14px' }}
          >
            {role.role_title}
          </h4>
          <p 
            className="text-[#A0A0A0] truncate"
            style={{ fontFamily: 'Lexend, sans-serif', fontSize: '12px' }}
          >
            {role.key_requirement}
          </p>
        </div>

        {/* Right: Apply Button — shown to all non-owners */}
        {!isOwner && onApply && (
          <motion.button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onApply(role);
            }}
            whileHover={{ scale: 1.03 }}
            className="shrink-0 h-[30px] px-3 rounded-[6px] transition-colors flex items-center justify-center"
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: '11px',
              color: '#00D4FF',
              background: 'rgba(0,212,255,0.06)',
              border: '1px solid rgba(0,212,255,0.28)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(0,212,255,0.14)';
              e.currentTarget.style.border = '1px solid rgba(0,212,255,0.60)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(0,212,255,0.06)';
              e.currentTarget.style.border = '1px solid rgba(0,212,255,0.28)';
            }}
          >
            Apply →
          </motion.button>
        )}
        {isOwner && isOpen && onCloseRole && (
          <motion.button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onCloseRole(role);
            }}
            whileHover={{ scale: 1.03 }}
            className="shrink-0 h-[30px] px-3 rounded-[6px] transition-colors flex items-center justify-center"
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: '11px',
              color: '#F59E0B',
              background: 'rgba(245,158,11,0.06)',
              border: '1px solid rgba(245,158,11,0.28)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(245,158,11,0.14)';
              e.currentTarget.style.border = '1px solid rgba(245,158,11,0.60)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(245,158,11,0.06)';
              e.currentTarget.style.border = '1px solid rgba(245,158,11,0.28)';
            }}
          >
            Close
          </motion.button>
        )}
      </div>
    );
  }

  // CLOSED ROLE
  return (
    <div 
      className="flex items-start gap-[10px] mb-2 p-[10px_14px] rounded-[10px] opacity-50"
      style={{
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.05)'
      }}
    >
      {/* Left: Gray static dot */}
      <div className="mt-[5px] shrink-0">
        <div className="w-2 h-2 rounded-full bg-[#555555]" />
      </div>

      {/* Center: Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <h4 
            className="text-[#555555] truncate"
            style={{ fontFamily: 'Lexend, sans-serif', fontSize: '13px' }}
          >
            {role.role_title}
          </h4>
          <span 
            className="px-1.5 py-0.5 rounded-[4px] shrink-0"
            style={{ 
              fontFamily: '"JetBrains Mono", monospace', 
              fontSize: '9px',
              color: '#555555',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.10)'
            }}
          >
            FILLED
          </span>
        </div>
        <p 
          className="text-[#444444] truncate"
          style={{ fontFamily: 'Lexend, sans-serif', fontSize: '11px' }}
        >
          {role.key_requirement}
        </p>
      </div>

      {/* Right: Filled text */}
      <div 
        className="shrink-0 mt-1"
        style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '11px', color: '#444444' }}
      >
        Filled
      </div>
    </div>
  );
});

RolePill.displayName = 'RolePill';

