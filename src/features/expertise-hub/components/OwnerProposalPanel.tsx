"use client";
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HubPost, HubProposal, ProposalStatus } from '../types';
import { proposalService } from '../services/proposalService';
import { ProposalCard } from './ProposalCard';

interface OwnerProposalPanelProps {
  post: HubPost;
  isOpen: boolean;
  onClose: () => void;
  onAccept: (proposal: HubProposal) => void;
}

export const OwnerProposalPanel: React.FC<OwnerProposalPanelProps> = ({
  post,
  isOpen,
  onClose,
  onAccept
}) => {
  const [proposals, setProposals] = useState<HubProposal[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'PENDING' | 'ACCEPTED' | 'REJECTED'>('PENDING');

  useEffect(() => {
    if (isOpen && post) {
      setIsLoading(true);
      proposalService.getProposalsForPost(post.id)
        .then(setProposals)
        .catch(console.error)
        .finally(() => setIsLoading(false));
    }
  }, [isOpen, post]);

  const handleReject = async (proposal: HubProposal) => {
    try {
      await proposalService.respondToProposal(proposal.id, ProposalStatus.REJECTED);
      setProposals(prev => prev.map(p => p.id === proposal.id ? { ...p, status: ProposalStatus.REJECTED } : p));
    } catch (err) {
      console.error(err);
    }
  };

  const filteredProposals = proposals.filter(p => {
    if (activeTab === 'PENDING') return p.status === ProposalStatus.PENDING || p.status === ProposalStatus.UNDER_REVIEW;
    return p.status === activeTab;
  });

  const pendingCount = proposals.filter(p => p.status === ProposalStatus.PENDING || p.status === ProposalStatus.UNDER_REVIEW).length;
  const reviewedCount = proposals.length - pendingCount;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ x: '100%', y: 0 }}
            animate={{ x: 0, y: 0 }}
            exit={{ x: '100%', y: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="relative w-full md:w-[440px] h-full flex flex-col bg-black border-l border-white/[0.06] shadow-2xl z-10"
            // On mobile, it could be `y: '100%'` but keeping consistent slide from right for now as it works well.
          >
            {/* Header */}
            <div className="p-6 border-b border-white/[0.06]">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-white mb-1" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '18px' }}>
                    Proposals for {post.project_title}
                  </h2>
                  <p className="text-[#555555]" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '13px' }}>
                    {pendingCount} pending · {reviewedCount} reviewed
                  </p>
                </div>
                <button onClick={onClose} className="p-2 -mr-2 text-[#555] hover:text-white transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Tabs */}
              <div className="flex gap-6 border-b border-white/[0.06]">
                {(['PENDING', 'ACCEPTED', 'REJECTED'] as const).map(tab => {
                  const isActive = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className="pb-3 relative transition-colors"
                      style={{ 
                        fontFamily: '"Mona Sans", sans-serif', 
                        fontSize: '13px',
                        color: isActive ? 'white' : '#555555'
                      }}
                    >
                      {tab.charAt(0) + tab.slice(1).toLowerCase()}
                      {isActive && (
                        <motion.div 
                          layoutId="activeTab"
                          className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#00D4FF]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3">
              {isLoading ? (
                <div className="flex justify-center py-12">
                  <div className="w-8 h-8 border-4 border-[#7B2FFF]/30 border-t-[#7B2FFF] rounded-full animate-spin"></div>
                </div>
              ) : filteredProposals.length === 0 ? (
                <div className="text-center py-12 text-[#555555]">
                  <p style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '14px' }}>
                    No {activeTab.toLowerCase()} proposals yet.
                  </p>
                </div>
              ) : (
                filteredProposals.map(proposal => (
                  <ProposalCard
                    key={proposal.id}
                    proposal={proposal}
                    onAccept={onAccept}
                    onReject={handleReject}
                    developerInfo={(proposal as any).developer}
                    roleInfo={(proposal as any).role}
                  />
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

