"use client";
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { HubPost, HubRole } from '../types';
import { useQueryClient } from '@tanstack/react-query';

interface AddRoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: HubPost;
}

export const AddRoleModal: React.FC<AddRoleModalProps> = ({ isOpen, onClose, post }) => {
  const queryClient = useQueryClient();
  const [roleTitle, setRoleTitle] = useState('');
  const [keyRequirement, setKeyRequirement] = useState('');
  const [fullRequirements, setFullRequirements] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setRoleTitle('');
      setKeyRequirement('');
      setFullRequirements('');
    }
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!roleTitle.trim() || roleTitle.trim().length < 2) {
      toast.error('Role title must be at least 2 characters.');
      return;
    }
    if (!keyRequirement.trim() || keyRequirement.trim().length < 10) {
      toast.error('Key requirement must be at least 10 characters.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/expertise-hub/posts/${post.id}/roles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role_title: roleTitle.trim(),
          key_requirement: keyRequirement.trim(),
          full_requirements: fullRequirements.trim() || undefined,
          sort_order: (post.roles?.length ?? 0),
        }),
      });
      const data = await res.json();
      if (res.ok && data.role) {
        toast.success(`"${data.role.role_title}" role added!`);
        // Refresh cards so the new role appears immediately
        queryClient.invalidateQueries({ queryKey: ['hub-posts'] });
        onClose();
      } else {
        toast.error(data.message || data.error || 'Failed to add role.');
      }
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-[8px]"
          />

          {/* Modal */}
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: 12 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="relative w-full max-w-[480px] rounded-[16px] overflow-hidden"
            style={{
              background: 'linear-gradient(165deg, #161616, #0A0A0A, #111111)',
              border: '1px solid rgba(0,212,255,0.25)',
              boxShadow: '0 0 40px rgba(0,212,255,0.08)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 pb-4">
              <div>
                <h2
                  className="text-white mb-1"
                  style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '18px' }}
                >
                  Add Open Role
                </h2>
                <p
                  className="text-[#555]"
                  style={{ fontFamily: '"Mona Sans", sans-serif', fontSize: '13px' }}
                >
                  Adding to: <span className="text-[#A0A0A0]">{post.project_title}</span>
                </p>
              </div>
              <button onClick={onClose} className="text-[#555] hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>

            {/* Form */}
            <div className="px-6 pb-6 space-y-4">
              {/* Role Title */}
              <div>
                <label
                  className="block mb-2 uppercase"
                  style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px', color: '#555' }}
                >
                  Role Title *
                </label>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={e => setRoleTitle(e.target.value)}
                  placeholder="e.g. Backend Developer, UI/UX Designer"
                  maxLength={100}
                  className="w-full h-[42px] px-3 rounded-[8px] text-white placeholder-[#444] outline-none transition-all"
                  style={{
                    fontFamily: 'Lexend, sans-serif',
                    fontSize: '13px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.10)',
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = 'rgba(0,212,255,0.5)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.10)'; }}
                />
              </div>

              {/* Key Requirement */}
              <div>
                <label
                  className="block mb-2 uppercase"
                  style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px', color: '#555' }}
                >
                  Key Requirement * <span className="text-[#444] normal-case">(shown on card)</span>
                </label>
                <input
                  type="text"
                  value={keyRequirement}
                  onChange={e => setKeyRequirement(e.target.value)}
                  placeholder="e.g. 2+ years React experience, Supabase knowledge"
                  maxLength={200}
                  className="w-full h-[42px] px-3 rounded-[8px] text-white placeholder-[#444] outline-none transition-all"
                  style={{
                    fontFamily: 'Lexend, sans-serif',
                    fontSize: '13px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.10)',
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = 'rgba(0,212,255,0.5)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.10)'; }}
                />
              </div>

              {/* Full Requirements (optional) */}
              <div>
                <label
                  className="block mb-2 uppercase"
                  style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px', color: '#555' }}
                >
                  Full Requirements <span className="text-[#444] normal-case">(optional)</span>
                </label>
                <textarea
                  value={fullRequirements}
                  onChange={e => setFullRequirements(e.target.value)}
                  placeholder="Add more details about what you're looking for..."
                  maxLength={1000}
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-[8px] text-white placeholder-[#444] outline-none resize-none transition-all"
                  style={{
                    fontFamily: 'Lexend, sans-serif',
                    fontSize: '13px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.10)',
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = 'rgba(0,212,255,0.5)'; }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.10)'; }}
                />
                <p
                  className="mt-1 text-right"
                  style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px', color: '#444' }}
                >
                  {fullRequirements.length}/1000
                </p>
              </div>

              {/* Submit */}
              <button
                onClick={handleSubmit}
                disabled={isSubmitting || !roleTitle.trim() || !keyRequirement.trim()}
                className="w-full h-[44px] rounded-[8px] flex items-center justify-center gap-2 transition-all disabled:opacity-40"
                style={{
                  fontFamily: 'Lexend, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: 'white',
                  background: 'rgba(0,212,255,0.10)',
                  border: '1px solid rgba(0,212,255,0.35)',
                  boxShadow: '0 0 15px rgba(0,212,255,0.10)',
                }}
              >
                {isSubmitting ? (
                  <><Loader2 size={15} className="animate-spin" /> Adding Role...</>
                ) : (
                  <><Plus size={15} /> Add Open Role</>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default AddRoleModal;
