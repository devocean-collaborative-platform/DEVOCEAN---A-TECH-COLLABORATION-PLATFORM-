"use client";
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Trash2 } from 'lucide-react';
import { hubPostService } from '../services/hubPostService';
import { hubRoleService } from '../services/hubRoleService';
import { useQueryClient } from '@tanstack/react-query';

interface PostHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  ownerId: string;
}

const DOMAINS = ['Frontend', 'Backend', 'Fullstack', 'Mobile', 'AI/ML', 'Data Science', 'Cybersecurity', 'Web3', 'Game Dev', 'DevOps', 'Design', 'Research'];

const PROJECT_STATUSES = [
  { value: 'planning',     label: 'Planning',     color: '#A78BFA', bg: 'rgba(167,139,250,0.12)', border: 'rgba(167,139,250,0.35)' },
  { value: 'building',     label: 'Building',     color: '#00D4FF', bg: 'rgba(0,212,255,0.12)',   border: 'rgba(0,212,255,0.35)' },
  { value: 'beta',         label: 'Beta',         color: '#F59E0B', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.35)' },
  { value: 'live',         label: 'Live',         color: '#22C55E', bg: 'rgba(34,197,94,0.12)',  border: 'rgba(34,197,94,0.35)' },
  { value: 'maintenance',  label: 'Maintenance',  color: '#64748B', bg: 'rgba(100,116,139,0.12)',border: 'rgba(100,116,139,0.35)' },
  { value: 'bug_fix',      label: 'Bug Fix',      color: '#EF4444', bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.35)' },
];

const PROJECT_TYPES = [
  { value: 'open_source', label: 'Open Source' },
  { value: 'hackathon',   label: 'Hackathon' },
  { value: 'startup',     label: 'Startup' },
  { value: 'paid',        label: 'Paid' },
  { value: 'other',       label: 'More / Other' },
];

export const PostHubModal: React.FC<PostHubModalProps> = ({ isOpen, onClose, ownerId }) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    project_title: '',
    short_description: '',
    tech_domain: 'Frontend',
    tech_stack: [] as string[],
    visibility: 'verified_only' as 'verified_only' | 'all_developers',
    project_status: 'building',
    project_type: 'open_source',
  });
  const [techInput, setTechInput] = useState('');

  const [roles, setRoles] = useState<{title: string, req: string}[]>([
    { title: '', req: '' }
  ]);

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
      await hubPostService.createHubPost({
        ...formData,
        roles: roles.filter(r => r.title && r.req).map(r => ({
          role_title: r.title,
          key_requirement: r.req,
        }))
      });

      queryClient.invalidateQueries({ queryKey: ['hub-posts'], exact: false });
      onClose();
    } catch (err: any) {
      console.error(err);
      const msg = err?.message || 'Failed to publish. Please try again.';
      // Surface friendly messages for known server errors
      if (msg.includes('DEVELOPERS_ONLY')) {
        setSubmitError('Only developer accounts can share builds on the Expertise Hub.');
      } else if (msg.includes('Validation failed') || msg.includes('validation')) {
        setSubmitError('Please check all fields — title (5+ chars), description (30+ chars), and role requirement (10+ chars).');
      } else {
        setSubmitError(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Client-side validation thresholds (must stay in sync with server Zod schema)
  const TITLE_MIN = 5;
  const DESC_MIN = 30; const DESC_MAX = 300;
  const ROLE_TITLE_MAX = 20;
  const ROLE_REQ_MIN = 10; const ROLE_REQ_MAX = 100;

  const isValid = formData.project_title.length >= TITLE_MIN && 
                  formData.short_description.length >= DESC_MIN &&
                  formData.short_description.length <= DESC_MAX &&
                  roles.some(r => r.title.length >= 2 && r.title.length <= ROLE_TITLE_MAX && r.req.length >= ROLE_REQ_MIN && r.req.length <= ROLE_REQ_MAX);

  const selectedStatus = PROJECT_STATUSES.find(s => s.value === formData.project_status) || PROJECT_STATUSES[0];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          {/* Backdrop — clicking does NOT close the modal */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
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
                  Share Your Build
                </h2>
                <p className="text-[#A0A0A0]" style={{ fontFamily: 'Fredoka, sans-serif', fontSize: '14px' }}>
                  Post your project to the Expertise Hub to find collaborators
                </p>
              </div>
              {/* Only the X button closes the modal */}
              <button onClick={onClose} className="text-[#555] hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>

            {/* Content */}
            <div data-lenis-prevent className="flex-1 overflow-y-auto px-[24px] py-[24px] space-y-8" style={{ maxHeight: 'calc(90vh - 160px)' }}>
              
              {/* Project Details Section */}
              <div className="space-y-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-6 h-6 rounded-full bg-[#00D4FF]/20 text-[#00D4FF] flex items-center justify-center text-xs font-bold">1</div>
                  <h3 className="text-white" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '16px' }}>Project Details</h3>
                </div>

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

                {/* ── NEW: Project Status dropdown ── */}
                <div>
                  <label className="block text-[#A0A0A0] mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontSize: '13px' }}>
                    Current Project Status
                  </label>
                  <div className="relative">
                    <select
                      value={formData.project_status}
                      onChange={e => setFormData(p => ({ ...p, project_status: e.target.value }))}
                      className="w-full h-[44px] px-3 pr-10 bg-[#111] border rounded-lg text-white outline-none appearance-none"
                      style={{
                        fontFamily: 'Lexend, sans-serif',
                        fontSize: '14px',
                        borderColor: selectedStatus.border,
                        color: selectedStatus.color,
                        background: selectedStatus.bg,
                      }}
                    >
                      {PROJECT_STATUSES.map(s => (
                        <option key={s.value} value={s.value} style={{ background: '#111', color: s.color }}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    {/* coloured dot indicator */}
                    <span
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full pointer-events-none"
                      style={{ background: selectedStatus.color }}
                    />
                  </div>
                </div>

                {/* ── NEW: Project Type dropdown ── */}
                <div>
                  <label className="block text-[#A0A0A0] mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontSize: '13px' }}>
                    Project Type
                  </label>
                  <select
                    value={formData.project_type}
                    onChange={e => setFormData(p => ({ ...p, project_type: e.target.value }))}
                    className="w-full h-[44px] px-3 bg-[#111] border border-white/[0.1] rounded-lg text-white outline-none focus:border-[#00D4FF] appearance-none"
                    style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                  >
                    {PROJECT_TYPES.map(t => (
                      <option key={t.value} value={t.value} style={{ background: '#111' }}>
                        {t.label}
                      </option>
                    ))}
                  </select>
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

              {/* Divider */}
              <div className="w-full h-px bg-white/[0.06]" />

              {/* Roles Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-6 h-6 rounded-full bg-[#7B2FFF]/20 text-[#7B2FFF] flex items-center justify-center text-xs font-bold">2</div>
                  <h3 className="text-white" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '16px' }}>Open Roles</h3>
                </div>

                {roles.map((role, idx) => (
                  <div key={idx} className="p-4 rounded-[10px] space-y-3" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div className="flex justify-between items-center">
                      <h4 className="text-[#555] uppercase" style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px' }}>Role {idx + 1}</h4>
                      {roles.length > 1 && (
                        <button 
                          onClick={() => setRoles(roles.filter((_, i) => i !== idx))} 
                          className="text-[#EF4444] hover:text-[#F87171] transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span style={{ fontFamily: 'Lexend, sans-serif', fontSize: '11px', color: '#666' }}>Role Title</span>
                        <span style={{ fontFamily: 'Lexend, sans-serif', fontSize: '11px', color: role.title.length > 18 ? '#f59e0b' : '#555' }}>
                          {role.title.length} / 20
                        </span>
                      </div>
                      <input
                        type="text"
                        value={role.title}
                        onChange={e => {
                          const newRoles = [...roles];
                          newRoles[idx].title = e.target.value;
                          setRoles(newRoles);
                        }}
                        maxLength={20}
                        className="w-full h-[40px] px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-white placeholder-[#555] outline-none focus:border-[#7B2FFF]"
                        style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                        placeholder="Role Title (e.g. React Native Dev)"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span style={{ fontFamily: 'Lexend, sans-serif', fontSize: '11px', color: '#666' }}>Key Requirement</span>
                        <span style={{ fontFamily: 'Lexend, sans-serif', fontSize: '11px', color: role.req.length < 10 ? '#ff6b6b' : role.req.length > 90 ? '#f59e0b' : '#555' }}>
                          {role.req.length < 10 ? `min 10 (${10 - role.req.length} more)` : `${role.req.length} / 100`}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={role.req}
                        onChange={e => {
                          const newRoles = [...roles];
                          newRoles[idx].req = e.target.value;
                          setRoles(newRoles);
                        }}
                        maxLength={100}
                        className="w-full h-[40px] px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-white placeholder-[#555] outline-none focus:border-[#7B2FFF]"
                        style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                        placeholder="Key Requirement (e.g. 3+ yrs experience with Expo)"
                      />
                    </div>
                  </div>
                ))}

                <button
                  onClick={() => setRoles([...roles, {title: '', req: ''}])}
                  className="w-full py-[12px] flex items-center justify-center gap-2 rounded-[10px] text-[#A0A0A0] hover:text-white transition-all hover:bg-white/[0.04]"
                  style={{ border: '1px dashed rgba(255,255,255,0.15)', fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}
                >
                  <Plus size={16} /> Add Another Role
                </button>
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
                {isSubmitting ? 'Publishing...' : 'Publish to Expertise Hub'}
              </button>
            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
