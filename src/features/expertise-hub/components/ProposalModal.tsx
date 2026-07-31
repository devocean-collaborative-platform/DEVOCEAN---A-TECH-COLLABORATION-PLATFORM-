"use client";
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Lock, CheckCircle2 } from 'lucide-react';
import { HubPost, HubRole } from '../types';
import { useProposalSubmission } from '../hooks/useProposalSubmission';
import { toast } from 'sonner';

interface ProposalModalProps {
  post: HubPost;
  role: HubRole;
  isOpen: boolean;
  onClose: () => void;
  developerId: string;
}

const AVAILABILITY_OPTIONS = [
  { value: '5-10', label: '5-10 hrs' },
  { value: '10-20', label: '10-20 hrs' },
  { value: '20-30', label: '20-30 hrs' },
  { value: 'fulltime', label: 'Full Time' }
] as const;

export const ProposalModal: React.FC<ProposalModalProps> = ({ post, role, isOpen, onClose, developerId }) => {
  const { mutateAsync: submitProposal, isPending } = useProposalSubmission();
  
  const [formData, setFormData] = useState({
    expertise_summary: '',
    how_i_will_contribute: '',
    relevant_experience: '',
    availability_hours: '' as '5-10' | '10-20' | '20-30' | 'fulltime',
    tech_stack_for_role: [] as string[]
  });
  const [techInput, setTechInput] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  // Reset state on open
  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
      setFormData({
        expertise_summary: '',
        how_i_will_contribute: '',
        relevant_experience: '',
        availability_hours: '' as '5-10' | '10-20' | '20-30' | 'fulltime',
        tech_stack_for_role: []
      });
      setTechInput('');
    }
  }, [isOpen]);

  const handleTechAdd = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = techInput.trim();
      if (val && !formData.tech_stack_for_role.includes(val) && formData.tech_stack_for_role.length < 8) {
        setFormData(p => ({ ...p, tech_stack_for_role: [...p.tech_stack_for_role, val] }));
        setTechInput('');
      }
    }
  };

  const handleTechRemove = (tech: string) => {
    setFormData(p => ({ ...p, tech_stack_for_role: p.tech_stack_for_role.filter(t => t !== tech) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.expertise_summary || !formData.how_i_will_contribute || !formData.availability_hours) return;
    
    try {
      await submitProposal({
        post_id: post.id,
        role_id: role.id,
        developer_id: developerId,
        ...formData
      });
      setIsSuccess(true);
      toast.success('You have successfully submitted your proposal.');
      setTimeout(() => {
        onClose();
      }, 3000);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit proposal');
      console.error('Failed to submit proposal', err);
    }
  };

  const isValid = formData.expertise_summary.length >= 10 && 
                  formData.how_i_will_contribute.length >= 10 && 
                  Boolean(formData.availability_hours);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4">
          {/* Backdrop — clicking does NOT close the modal, only X/Back/Cancel buttons do */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/78 backdrop-blur-[10px]"
          />

          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: '100%' }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full md:w-[580px] max-h-[90vh] md:max-h-[85vh] flex flex-col rounded-t-[22px] md:rounded-[16px] overflow-hidden"
            style={{
              background: 'linear-gradient(165deg, #161616, #0A0A0A, #111111)',
              border: '1px solid rgba(0,212,255,0.28)'
            }}
          >
            {/* Mobile Handle */}
            <div className="w-full flex justify-center pt-3 pb-1 md:hidden">
              <div className="w-[40px] h-[4px] bg-white/[0.20] rounded-[2px]" />
            </div>

            {isSuccess ? (
              <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                className="flex flex-col items-center justify-center p-[40px] h-[400px]"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', damping: 10, stiffness: 100 }}
                >
                  <CheckCircle2 size={64} color="#00D4FF" className="mb-6" />
                </motion.div>
                <h2 className="text-white mb-2 text-center" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '22px' }}>
                  Proposal Submitted
                </h2>
                <p className="text-[#A0A0A0] text-center px-4" style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '14px', lineHeight: '1.6' }}>
                  Appreciate for your proposal you will be notified once accepted by the owner of this team.
                </p>
              </motion.div>
            ) : (
              <>
                {/* ─── STICKY HEADER ─── */}
                <div className="px-[20px] md:px-[24px] pt-[16px] md:pt-[24px] pb-[16px] flex items-center justify-between shrink-0 border-b border-white/[0.06]">
                  <div className="hidden md:block">
                    <button onClick={onClose} className="text-[#A0A0A0] hover:text-white transition-colors">
                      <X size={20} />
                    </button>
                  </div>
                  <div className="md:hidden">
                    <button onClick={onClose} className="text-[#A0A0A0] hover:text-white transition-colors" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '14px' }}>
                      ← Back
                    </button>
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="text-[#A0A0A0]" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '13px' }}>
                      Contribute as
                    </span>
                    <span className="text-[#00D4FF]" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '17px' }}>
                      {role.role_title}
                    </span>
                  </div>

                  <div>
                    <span 
                      className="px-2 py-1 rounded-[4px]"
                      style={{ 
                        fontFamily: '"JetBrains Mono", monospace', 
                        fontSize: '10px',
                        color: '#22C55E',
                        background: 'rgba(34,197,94,0.1)',
                        border: '1px solid rgba(34,197,94,0.3)'
                      }}
                    >
                      OPEN
                    </span>
                  </div>
                </div>

                {/* ─── SCROLLABLE CONTENT ─── */}
                <div data-lenis-prevent className="flex-1 overflow-y-auto px-[20px] md:px-[24px] py-[20px] space-y-6" style={{ maxHeight: 'calc(85vh - 160px)' }}>
                  
                  {/* Context Strip */}
                  <div 
                    className="flex items-center gap-3 p-[12px] rounded-[10px]"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                  >
                    <div className="w-[24px] h-[24px] rounded-full bg-slate-700 shrink-0" />
                    <span className="text-white" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '13px' }}>
                      on {post.project_title}
                    </span>
                  </div>

                  <form id="proposal-form" onSubmit={handleSubmit} className="space-y-6">
                    {/* Field 1: Expertise */}
                    <div>
                      <label className="block text-white mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '13px' }}>
                        What is your core expertise for this role?
                      </label>
                      <textarea
                        required
                        maxLength={500}
                        value={formData.expertise_summary}
                        onChange={e => setFormData(p => ({ ...p, expertise_summary: e.target.value }))}
                        className="w-full min-h-[100px] p-3 rounded-lg text-white resize-none outline-none focus:border-[#00D4FF]"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', fontFamily: '"Mona Sans", sans-serif', fontSize: '14px' }}
                        placeholder="I specialise in building distributed systems with 2 years of production experience..."
                      />
                      <div className="flex justify-between items-center mt-1">
                        <span className={`text-[11px] ${formData.expertise_summary.length < 10 && formData.expertise_summary.length > 0 ? 'text-red-400/80' : formData.expertise_summary.length === 0 ? 'text-[#555]' : 'text-[#22C55E]/80'}`} style={{ fontFamily: '"Mona Sans", sans-serif' }}>
                          {formData.expertise_summary.length < 10 ? `Min 10 chars` : 'Looks good'}
                        </span>
                        <span 
                          className={`transition-colors ${formData.expertise_summary.length > 490 ? 'text-red-500' : formData.expertise_summary.length > 450 ? 'text-[#F59E0B]' : 'text-[#555]'}`}
                          style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '11px' }}
                        >
                          {formData.expertise_summary.length}/500
                        </span>
                      </div>
                    </div>

                    {/* Field 2: Contribution */}
                    <div>
                      <label className="block text-white mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '13px' }}>
                        How specifically will you help this project?
                      </label>
                      <textarea
                        required
                        maxLength={1000}
                        value={formData.how_i_will_contribute}
                        onChange={e => setFormData(p => ({ ...p, how_i_will_contribute: e.target.value }))}
                        className="w-full min-h-[120px] p-3 rounded-lg text-white resize-none outline-none focus:border-[#00D4FF]"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', fontFamily: '"Mona Sans", sans-serif', fontSize: '14px' }}
                        placeholder="I can design the database architecture and implement the queue system because I have solved this by..."
                      />
                      <div className="flex justify-between items-center mt-1">
                        <span className={`text-[11px] ${formData.how_i_will_contribute.length < 10 && formData.how_i_will_contribute.length > 0 ? 'text-red-400/80' : formData.how_i_will_contribute.length === 0 ? 'text-[#555]' : 'text-[#22C55E]/80'}`} style={{ fontFamily: '"Mona Sans", sans-serif' }}>
                          {formData.how_i_will_contribute.length < 10 ? `Min 10 chars` : 'Looks good'}
                        </span>
                        <span 
                          className={`transition-colors ${formData.how_i_will_contribute.length > 980 ? 'text-red-500' : formData.how_i_will_contribute.length > 900 ? 'text-[#F59E0B]' : 'text-[#555]'}`}
                          style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '11px' }}
                        >
                          {formData.how_i_will_contribute.length}/1000
                        </span>
                      </div>
                    </div>

                    {/* Field 3: Relevant Work */}
                    <div>
                      <label className="flex items-center gap-2 mb-2">
                        <span className="text-white" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '13px' }}>
                          Show relevant experience
                        </span>
                        <span className="text-[#A0A0A0]" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '11px' }}>(optional)</span>
                      </label>
                      <textarea
                        maxLength={500}
                        value={formData.relevant_experience}
                        onChange={e => setFormData(p => ({ ...p, relevant_experience: e.target.value }))}
                        className="w-full min-h-[80px] p-3 rounded-lg text-white resize-none outline-none focus:border-[#00D4FF]"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', fontFamily: '"Mona Sans", sans-serif', fontSize: '14px' }}
                      />
                      <p className="text-[#555555] mt-1.5" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '11px' }}>
                        Your DevOcean profile and projects are automatically shared with the owner
                      </p>
                    </div>

                    {/* Field 4: Availability */}
                    <div>
                      <label className="block text-white mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '13px' }}>
                        Hours available per week
                      </label>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {AVAILABILITY_OPTIONS.map(opt => {
                          const isSelected = formData.availability_hours === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setFormData(p => ({ ...p, availability_hours: opt.value as any }))}
                              className="py-2.5 rounded-[8px] transition-all"
                              style={{
                                fontFamily: '"JetBrains Mono", monospace',
                                fontSize: '12px',
                                color: isSelected ? 'white' : '#A0A0A0',
                                background: isSelected ? 'rgba(123,47,255,0.2)' : 'transparent',
                                border: isSelected ? '1px solid rgba(123,47,255,0.5)' : '1px solid rgba(255,255,255,0.08)'
                              }}
                            >
                              {opt.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Field 5: Tech Stack */}
                    <div>
                      <label className="block text-white mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '13px' }}>
                        Tech stack you'll use for this role
                      </label>
                      <input
                        type="text"
                        value={techInput}
                        onChange={e => setTechInput(e.target.value)}
                        onKeyDown={handleTechAdd}
                        className="w-full h-[44px] px-3 bg-white/[0.04] border border-white/[0.1] rounded-lg text-white placeholder-[#555] outline-none focus:border-[#00D4FF]"
                        style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '14px' }}
                        placeholder="Type and press Enter to add..."
                      />
                      {formData.tech_stack_for_role.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3">
                          {formData.tech_stack_for_role.map(tech => (
                            <div 
                              key={tech}
                              className="flex items-center gap-1.5 px-2 py-1 rounded-[6px]"
                              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
                            >
                              <span className="text-[#C0C0C0]" style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '11px' }}>{tech}</span>
                              <button type="button" onClick={() => handleTechRemove(tech)} className="text-[#555] hover:text-white">
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </form>
                </div>

                {/* ─── STICKY ACTIONS ─── */}
                <div className="px-[20px] md:px-[24px] py-[16px] md:py-[20px] shrink-0 border-t border-white/[0.06] bg-black/40 backdrop-blur-md">
                  <div className="flex items-center justify-center gap-1.5 mb-4">
                    <Lock size={11} color="#555555" />
                    <span className="text-[#444444]" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '10px' }}>
                      Your full profile is shared with team owner
                    </span>
                  </div>
                  
                  <button
                    form="proposal-form"
                    type="submit"
                    disabled={!isValid || isPending}
                    className="w-full h-[48px] rounded-[8px] flex items-center justify-center transition-all disabled:opacity-35"
                    style={{
                      fontFamily: 'Lexend, sans-serif',
                      fontWeight: 500,
                      fontSize: '14px',
                      color: 'white',
                      background: 'rgba(0,212,255,0.1)',
                      border: '1px solid rgba(0,212,255,0.4)',
                      boxShadow: '0 0 15px rgba(0,212,255,0.15)'
                    }}
                  >
                    {isPending ? 'Submitting...' : '🚀 Submit Proposal'}
                  </button>
                  
                  <div className="mt-3 text-center">
                    <button onClick={onClose} className="text-[#555555] hover:text-white transition-colors" style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '13px' }}>
                      Cancel
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

