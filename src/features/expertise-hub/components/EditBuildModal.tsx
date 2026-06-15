"use client";
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { hubPostService } from '../services/hubPostService';
import { useQueryClient } from '@tanstack/react-query';
import { HubPost } from '../types';

interface EditBuildModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: HubPost;
}

const DOMAINS = ['Frontend', 'Backend', 'Fullstack', 'Mobile', 'AI/ML', 'Data Science', 'Cybersecurity', 'Web3', 'Game Dev', 'DevOps', 'Design', 'Research'];

export const EditBuildModal: React.FC<EditBuildModalProps> = ({ isOpen, onClose, post }) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    project_title: '',
    short_description: '',
    tech_domain: 'Frontend',
    tech_stack: [] as string[],
    visibility: 'verified_only' as 'verified_only' | 'all_developers',
  });
  const [techInput, setTechInput] = useState('');

  // Sync form data when the modal opens or post changes
  useEffect(() => {
    if (post && isOpen) {
      setFormData({
        project_title: post.project_title || '',
        short_description: post.short_description || '',
        tech_domain: post.tech_domain || 'Frontend',
        tech_stack: Array.isArray(post.tech_stack) ? post.tech_stack : [],
        visibility: post.visibility || 'verified_only',
      });
      setTechInput('');
      setSubmitError(null);
    }
  }, [post, isOpen]);

  if (!isOpen) return null;

  const handleTechAdd = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = techInput.trim();
      if (val && !formData.tech_stack.includes(val) && formData.tech_stack.length < 10) {
        setFormData(p => ({ ...p, tech_stack: [...p.tech_stack, val] }));
        setTechInput('');
      }
    }
  };

  const handleTechRemove = (tech: string) => {
    setFormData(p => ({ ...p, tech_stack: p.tech_stack.filter(t => t !== tech) }));
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await hubPostService.updateHubPost(post.id, formData);
      queryClient.invalidateQueries({ queryKey: ['hub-posts'], exact: false });
      onClose();
    } catch (err: any) {
      console.error(err);
      const msg = err?.message || 'Failed to update. Please try again.';
      if (msg.includes('Validation failed') || msg.includes('validation')) {
        setSubmitError('Please check all fields — title (5+ chars) and description (30+ chars).');
      } else {
        setSubmitError(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const TITLE_MIN = 5;
  const DESC_MIN = 30; const DESC_MAX = 300;

  const isValid = formData.project_title.length >= TITLE_MIN && 
                  formData.short_description.length >= DESC_MIN &&
                  formData.short_description.length <= DESC_MAX;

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
            className="relative w-full max-w-[600px] max-h-[90vh] flex flex-col rounded-[16px] overflow-hidden"
            style={{
              background: 'linear-gradient(165deg, #161616, #0A0A0A, #111111)',
              border: '1px solid rgba(0,212,255,0.28)'
            }}
          >
            {/* Header */}
            <div className="px-[24px] py-[20px] flex justify-between items-start border-b border-white/[0.06] shrink-0">
              <div>
                <h2 className="text-white mb-1" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '20px' }}>
                  Edit Build Card
                </h2>
                <p className="text-[#A0A0A0]" style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '14px' }}>
                  Update your project details
                </p>
              </div>
              <button onClick={onClose} className="text-[#555] hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>

            {/* Content */}
            <div data-lenis-prevent className="flex-1 overflow-y-auto px-[24px] py-[24px] space-y-8" style={{ maxHeight: 'calc(90vh - 160px)' }}>
              
              <div className="space-y-5">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label style={{ fontFamily: 'Lexend, sans-serif', fontSize: '13px', color: '#A0A0A0' }}>Project Title</label>
                    <span style={{ fontFamily: 'Lexend, sans-serif', fontSize: '11px', color: formData.project_title.length < 5 ? '#ff6b6b' : '#555' }}>
                      {formData.project_title.length < 5 ? `min 5 chars` : `${formData.project_title.length} chars`}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={formData.project_title}
                    onChange={e => setFormData(p => ({ ...p, project_title: e.target.value }))}
                    maxLength={120}
                    className="w-full h-[44px] px-3 bg-white/[0.04] border border-white/[0.1] rounded-lg text-white placeholder-[#555] outline-none focus:border-[#00D4FF]"
                    style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                    placeholder="e.g. Next.js SaaS Boilerplate"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label style={{ fontFamily: 'Lexend, sans-serif', fontSize: '13px', color: '#A0A0A0' }}>Short Description</label>
                    <span style={{ fontFamily: 'Lexend, sans-serif', fontSize: '11px', color: formData.short_description.length < 30 ? '#ff6b6b' : formData.short_description.length > 280 ? '#f59e0b' : '#555' }}>
                      {formData.short_description.length < 30
                        ? `min 30 chars (${30 - formData.short_description.length} more)`
                        : `${formData.short_description.length} / 300`}
                    </span>
                  </div>
                  <textarea
                    value={formData.short_description}
                    onChange={e => setFormData(p => ({ ...p, short_description: e.target.value }))}
                    maxLength={300}
                    className="w-full min-h-[80px] p-3 bg-white/[0.04] border border-white/[0.1] rounded-lg text-white placeholder-[#555] resize-none outline-none focus:border-[#00D4FF]"
                    style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                    placeholder="Briefly describe what you're building... (min 30 chars)"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#A0A0A0] mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontSize: '13px' }}>Primary Domain</label>
                    <select
                      value={formData.tech_domain}
                      onChange={e => setFormData(p => ({ ...p, tech_domain: e.target.value }))}
                      className="w-full h-[44px] px-3 bg-[#111] border border-white/[0.1] rounded-lg text-white outline-none focus:border-[#00D4FF] appearance-none"
                      style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                    >
                      {DOMAINS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[#A0A0A0] mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontSize: '13px' }}>Visibility</label>
                    <select
                      value={formData.visibility}
                      onChange={e => setFormData(p => ({ ...p, visibility: e.target.value as any }))}
                      className="w-full h-[44px] px-3 bg-[#111] border border-white/[0.1] rounded-lg text-white outline-none focus:border-[#00D4FF] appearance-none"
                      style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                    >
                      <option value="verified_only">Verified Only</option>
                      <option value="all_developers">All Developers</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[#A0A0A0] mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontSize: '13px' }}>Tech Stack</label>
                  <input
                    type="text"
                    value={techInput}
                    onChange={e => setTechInput(e.target.value)}
                    onKeyDown={handleTechAdd}
                    className="w-full h-[44px] px-3 bg-white/[0.04] border border-white/[0.1] rounded-lg text-white placeholder-[#555] outline-none focus:border-[#00D4FF]"
                    style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                    placeholder="Type a technology and press Enter..."
                  />
                  {formData.tech_stack.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {formData.tech_stack.map(tech => (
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
              </div>

            </div>

            {/* Footer */}
            <div className="px-[24px] py-[20px] shrink-0 border-t border-white/[0.06] bg-black/40 backdrop-blur-md">
              {submitError && (
                <div className="mb-3 px-3 py-2 rounded-lg text-[#ff6b6b]" style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.25)', fontFamily: 'Lexend, sans-serif', fontSize: '13px' }}>
                  ⚠ {submitError}
                </div>
              )}
              <button
                onClick={handleSubmit}
                disabled={!isValid || isSubmitting}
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
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
