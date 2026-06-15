"use client";
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';
import { HubProposal } from '../types';

interface JoinTeamModalProps {
  proposal: HubProposal;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (workspaceId: string, closeRole: boolean) => Promise<boolean | string | void>;
  workspaces: Array<{ id: string; name: string; memberCount?: number; domainColor?: string }>;
  developerInfo?: {
    full_name?: string;
    avatar_url?: string;
  };
  roleInfo?: {
    role_title?: string;
  };
}

export const JoinTeamModal: React.FC<JoinTeamModalProps> = ({
  proposal,
  isOpen,
  onClose,
  onConfirm,
  workspaces,
  developerInfo,
  roleInfo
}) => {
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>('');
  const [closeRole, setCloseRole] = useState(true);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
      setSelectedWorkspace('');
      setCloseRole(true);
    }
  }, [isOpen]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleConfirm = async () => {
    if (!selectedWorkspace || isSubmitting) return;
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const result = await onConfirm(selectedWorkspace, closeRole);
      if (result === true || result === undefined) {
        setIsSuccess(true);
        setTimeout(() => {
          onClose();
        }, 2500);
      } else if (typeof result === 'string') {
        setErrorMsg(result);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const devName = developerInfo?.full_name || 'Developer';
  const roleTitle = roleInfo?.role_title || 'a role';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/78 backdrop-blur-[10px]"
          />

          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full max-w-[480px] rounded-[16px] overflow-hidden"
            style={{
              background: 'linear-gradient(165deg, #161616, #0A0A0A, #111111)',
              border: '1px solid rgba(34,197,94,0.35)'
            }}
          >
            {isSuccess ? (
              <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                className="flex flex-col items-center justify-center p-[40px] h-[400px] relative overflow-hidden"
              >
                {/* Simple particles */}
                {[...Array(12)].map((_, i) => (
                  <motion.div
                    key={i}
                    className="absolute w-2 h-2 rounded-full"
                    style={{ background: ['#22C55E', '#00D4FF', '#7B2FFF'][i % 3] }}
                    initial={{ x: 0, y: 0, opacity: 1 }}
                    animate={{ 
                      x: (Math.random() - 0.5) * 300, 
                      y: (Math.random() - 0.5) * 300,
                      opacity: 0,
                      scale: 0
                    }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                  />
                ))}

                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.2, 1] }}
                  transition={{ type: 'tween', duration: 0.4, ease: 'easeOut' }}
                >
                  <CheckCircle2 size={64} color="#22C55E" className="mb-6" />
                </motion.div>
                <h2 className="text-white mb-2 text-center" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '22px' }}>
                  {devName} joined {workspaces.find(w => w.id === selectedWorkspace)?.name || 'Team'}!
                </h2>
                <p className="text-[#A0A0A0] text-center" style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '14px' }}>
                  They can now access the workspace
                </p>
              </motion.div>
            ) : (
              <>
                {/* Header */}
                <div className="p-[24px] pb-4 flex justify-between items-start">
                  <div>
                    <h2 className="text-white mb-1" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '20px' }}>
                      Add to Your Team
                    </h2>
                    <p className="text-[#A0A0A0]" style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '14px' }}>
                      Select which workspace to add {devName} to
                    </p>
                  </div>
                  <button onClick={onClose} className="text-[#555] hover:text-white transition-colors">
                    <X size={20} />
                  </button>
                </div>

                <div className="p-[24px] pt-0 space-y-6">
                  {/* Developer Summary Strip */}
                  <div 
                    className="flex items-center gap-3 p-[12px] rounded-[10px]"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                  >
                    <div className="w-[40px] h-[40px] rounded-full bg-slate-800 shrink-0 flex items-center justify-center overflow-hidden">
                      {developerInfo?.avatar_url ? (
                        <img src={developerInfo.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[#555] font-bold">{devName.charAt(0)}</span>
                      )}
                    </div>
                    <span className="text-white" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '14px' }}>
                      <span className="font-semibold">{devName}</span> will join as <span className="text-[#00D4FF] font-semibold">{roleTitle}</span>
                    </span>
                  </div>

                  {/* Workspace Selection */}
                  <div>
                    <div className="text-[#555555] mb-3 uppercase" style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px' }}>
                      SELECT WORKSPACE
                    </div>
                    <div className="space-y-3 max-h-[200px] overflow-y-auto">
                      {workspaces.map(ws => {
                        const isSelected = selectedWorkspace === ws.id;
                        return (
                          <div
                            key={ws.id}
                            onClick={() => setSelectedWorkspace(ws.id)}
                            className="flex items-center p-[12px] rounded-[10px] cursor-pointer transition-colors"
                            style={{
                              background: isSelected ? 'rgba(123,47,255,0.08)' : 'rgba(255,255,255,0.04)',
                              border: isSelected ? '1px solid rgba(123,47,255,0.5)' : '1px solid rgba(255,255,255,0.06)'
                            }}
                          >
                            <div className="shrink-0 mr-3">
                              <div className="w-3 h-3 rounded-full" style={{ background: ws.domainColor || '#00D4FF' }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-white truncate" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '14px' }}>
                                {ws.name}
                              </h4>
                              <p className="text-[#555]" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '12px' }}>
                                {ws.memberCount || 1} members · Active
                              </p>
                            </div>
                            <div className="shrink-0 ml-3">
                              <div 
                                className="w-[18px] h-[18px] rounded-full border flex items-center justify-center transition-colors"
                                style={{ 
                                  borderColor: isSelected ? '#7B2FFF' : 'rgba(255,255,255,0.2)',
                                  background: isSelected ? '#7B2FFF' : 'transparent'
                                }}
                              >
                                {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                      
                      {workspaces.length === 0 && (
                        <div className="text-center p-4 text-[#A0A0A0]" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '13px' }}>
                          You don't have any team. To add a member, I suggest you <a href="/active-team" className="text-[#00D4FF] hover:underline">create a team first</a>.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Role Close Toggle */}
                  <div className="flex items-center justify-between">
                    <span className="text-white" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '13px' }}>
                      Close this role after accepting this proposal
                    </span>
                    <button
                      type="button"
                      onClick={() => setCloseRole(!closeRole)}
                      className={`relative inline-flex h-[24px] w-[44px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${closeRole ? 'bg-[#22C55E]' : 'bg-white/[0.1]'}`}
                    >
                      <span className={`pointer-events-none inline-block h-[20px] w-[20px] transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${closeRole ? 'translate-x-[20px]' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  {/* Error Message */}
                  {errorMsg && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm" style={{ fontFamily: '"Mona Sans", sans-serif' }}>
                      {errorMsg}
                    </div>
                  )}

                  {/* Submit */}
                  <button
                    onClick={handleConfirm}
                    disabled={!selectedWorkspace || isSubmitting}
                    className="w-full h-[48px] rounded-[8px] flex items-center justify-center transition-all disabled:opacity-35"
                    style={{
                      fontFamily: 'Lexend, sans-serif',
                      fontWeight: 500,
                      fontSize: '14px',
                      color: 'white',
                      background: 'rgba(34,197,94,0.1)',
                      border: '1px solid rgba(34,197,94,0.4)',
                      boxShadow: '0 0 15px rgba(34,197,94,0.15)'
                    }}
                  >
                    {isSubmitting ? 'Adding...' : `Add ${devName} to Team`}
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

