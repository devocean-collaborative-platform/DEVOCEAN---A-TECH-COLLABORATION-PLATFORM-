"use client";
import React, { useMemo, useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart, FileText, Clock, BadgeCheck, Trash2,
  ChevronDown, Edit2, MoreVertical, MessageSquare, X, Plus, CheckCircle2, Undo2, Loader2
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import { HubPost, HubRole, RoleStatus } from '../types';
import { RolePill } from './RolePill';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { proposalService } from '../services/proposalService';
import { useUserStore } from '@/store/useUserStore';

interface HubPostCardProps {
  post: HubPost;
  currentUserId?: string;      // Supabase UUID of the logged-in user (may be undefined while loading)
  onApply: (post: HubPost, role: HubRole) => void;
  onViewOwnerPanel: (post: HubPost) => void;
  onViewFullBuild: (post: HubPost) => void;
  onToggleInterest: (post: HubPost) => void;
  onDelete?: (post: HubPost) => void;
  onEdit?: (post: HubPost) => void;
  onAddRole?: (post: HubPost) => void;
}

const getDomainColor = (domain: string) => {
  const map: Record<string, string> = {
    'Frontend': '#00D4FF',
    'Backend': '#22C55E',
    'Fullstack': '#7B2FFF',
    'Mobile': '#F59E0B',
    'AI/ML': '#EC4899',
    'Web3': '#8B5CF6',
    'Data Science': '#06B6D4',
    'Cybersecurity': '#EF4444',
    'Game Dev': '#F97316',
    'DevOps': '#10B981',
    'Design': '#A78BFA',
    'Research': '#60A5FA',
  };
  return map[domain] || '#A0A0A0';
};

const PROJECT_STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  planning:    { label: 'Planning',    color: '#A78BFA', bg: 'rgba(167,139,250,0.12)' },
  building:    { label: 'Building',    color: '#00D4FF', bg: 'rgba(0,212,255,0.12)'   },
  beta:        { label: 'Beta',        color: '#F59E0B', bg: 'rgba(245,158,11,0.12)'  },
  live:        { label: 'Live',        color: '#22C55E', bg: 'rgba(34,197,94,0.12)'   },
  maintenance: { label: 'Maintenance', color: '#64748B', bg: 'rgba(100,116,139,0.12)' },
  bug_fix:     { label: 'Bug Fix',     color: '#EF4444', bg: 'rgba(239,68,68,0.12)'   },
};

const PROJECT_TYPE_META: Record<string, { label: string; icon: string }> = {
  open_source: { label: 'Open Source', icon: '🌐' },
  hackathon:   { label: 'Hackathon',   icon: '⚡' },
  startup:     { label: 'Startup',     icon: '🚀' },
  paid:        { label: 'Paid',        icon: '💰' },
  other:       { label: 'Project',     icon: '📦' },
};

export const HubPostCard: React.FC<HubPostCardProps> = React.memo(({
  post,
  currentUserId,
  onApply,
  onViewOwnerPanel,
  onViewFullBuild,
  onToggleInterest,
  onDelete,
  onEdit,
  onAddRole,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { profile } = useUserStore();
  const isClientRole = profile?.user_role === 'client';

  // ── Local UI state ────────────────────────────────────────────────────────
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLiked, setIsLiked] = useState(post.is_interested ?? false);
  const [likeCount, setLikeCount] = useState(post.interest_count ?? 0);
  const [glowPos, setGlowPos] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const [showOwnerMenu, setShowOwnerMenu] = useState(false);

  // ── Comment state ─────────────────────────────────────────────────────────
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [commentCount, setCommentCount] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [isCommentsLoading, setIsCommentsLoading] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);

  // ── Ownership ─────────────────────────────────────────────────────────────
  // Only mark as owner when we have a definite match (both defined and equal)
  const isOwner = !!(currentUserId && post.owner_id && currentUserId === post.owner_id);
  // User is authenticated when we have their supabase ID
  const isAuthenticated = !!currentUserId;

  const domainColor = getDomainColor(post.tech_domain);
  const roles = useMemo(() => post.roles || [], [post.roles]);
  const openRolesCount = roles.filter(r => r.status === RoleStatus.OPEN).length;
  const filledRolesCount = roles.length - openRolesCount;
  const visibleRoles = isExpanded ? roles : roles.slice(0, 3);
  const hiddenRolesCount = Math.max(0, roles.length - 3);
  // Feature 1 — smart proposal-status-aware blocking
  const myProposals = useMemo(() => (post.my_proposals || []) as any[], [post.my_proposals]);

  // Permanently blocked: already accepted onto the team
  const isAcceptedOnCard = !isOwner && myProposals.some((p: any) => p.status === 'ACCEPTED');
  // Temporarily blocked: proposal is still being reviewed
  const hasPendingOnCard = !isOwner && myProposals.some((p: any) => ['PENDING', 'UNDER_REVIEW'].includes(p.status));
  // Set of role IDs the developer was rejected from (cannot re-apply to these)
  const rejectedRoleIds = useMemo(
    () => new Set(myProposals.filter((p: any) => p.status === 'REJECTED').map((p: any) => p.role_id)),
    [myProposals]
  );
  // Badge shown when all Apply buttons are hidden
  const hasApplied = isAcceptedOnCard || hasPendingOnCard;
  // ID of the active pending/under-review proposal (needed to call withdraw)
  const pendingProposal = myProposals.find((p: any) => ['PENDING', 'UNDER_REVIEW'].includes(p.status));

  // ── Withdraw handler ───────────────────────────────────────────────────────
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  const handleWithdraw = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!pendingProposal?.id || isWithdrawing) return;
    if (!confirm('Withdraw your proposal for this build card?\n\nYou will be able to apply for other open roles on this card after withdrawing.')) return;
    setIsWithdrawing(true);
    try {
      await proposalService.withdrawProposal(pendingProposal.id);
      toast.success('Proposal withdrawn. You can now apply for other roles on this card.');
      queryClient.invalidateQueries({ queryKey: ['hub-posts'], exact: false });
    } catch (err: any) {
      toast.error(err.message || 'Failed to withdraw proposal.');
    } finally {
      setIsWithdrawing(false);
    }
  }, [pendingProposal, isWithdrawing, queryClient]);

  // ── Sync like state when post data refreshes from server ─────────────────
  useEffect(() => {
    setIsLiked(post.is_interested ?? false);
    setLikeCount(post.interest_count ?? 0);
  }, [post.is_interested, post.interest_count]);

  // ── Close owner menu when clicking outside ────────────────────────────────
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowOwnerMenu(false);
      }
    };
    if (showOwnerMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showOwnerMenu]);

  // ── Cursor glow ────────────────────────────────────────────────────────────
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setGlowPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }, []);

  // ── Like ───────────────────────────────────────────────────────────────────
  const handleInterest = useCallback(() => {
    if (!isAuthenticated) {
      toast.error('Please sign in to like builds');
      return;
    }
    const newLiked = !isLiked;
    setIsLiked(newLiked);
    setLikeCount(c => newLiked ? c + 1 : Math.max(0, c - 1));
    onToggleInterest(post);
  }, [isAuthenticated, isLiked, onToggleInterest, post]);

  // ── Close role ──────────────────────────────────────────────────────────────
  const handleCloseRole = async (role: HubRole) => {
    if (!confirm('Are you sure you want to close this role?')) return;
    try {
      const res = await fetch(`/api/expertise-hub/roles/${role.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'closed' })
      });
      if (!res.ok) throw new Error('Failed to close role');
      toast.success('Role closed successfully');
      queryClient.invalidateQueries({ queryKey: ['hub-posts'], exact: false });
    } catch {
      toast.error('Failed to close role');
    }
  };

  // ── Fetch comments ──────────────────────────────────────────────────────────
  const fetchComments = useCallback(async () => {
    setIsCommentsLoading(true);
    try {
      const res = await fetch(`/api/expertise-hub/comments?postId=${post.id}`);
      if (res.ok) {
        const data = await res.json();
        const fetched = data.comments || [];
        setComments(fetched);
        setCommentCount(fetched.length);
      } else {
        const err = await res.json().catch(() => ({}));
        console.error('[comments] GET error:', err);
      }
    } catch (e) {
      console.error('[comments] fetch error:', e);
    } finally {
      setIsCommentsLoading(false);
    }
  }, [post.id]);

  useEffect(() => {
    if (showComments) {
      fetchComments();
    }
  }, [showComments, fetchComments]);

  // ── Post comment ────────────────────────────────────────────────────────────
  const handlePostComment = useCallback(async () => {
    const trimmed = newComment.trim();
    if (!trimmed) return;
    if (!isAuthenticated) {
      toast.error('Please sign in to comment');
      return;
    }
    setIsPostingComment(true);
    try {
      const res = await fetch('/api/expertise-hub/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: post.id, content: trimmed }),
      });
      const data = await res.json();
      if (res.ok && data.comment) {
        setComments(prev => [...prev, data.comment]);
        setCommentCount(c => c + 1);
        setNewComment('');
        toast.success('Comment posted!');
      } else {
        toast.error(data.error || 'Failed to post comment');
        console.error('[comments] POST error:', data);
      }
    } catch (e) {
      toast.error('Failed to post comment');
      console.error('[comments] POST exception:', e);
    } finally {
      setIsPostingComment(false);
    }
  }, [newComment, isAuthenticated, post.id]);

  // ── Delete comment ──────────────────────────────────────────────────────────
  const handleDeleteComment = async (commentId: string) => {
    if (!confirm('Delete this comment?')) return;
    try {
      const res = await fetch(`/api/expertise-hub/comments?commentId=${commentId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setComments(prev => prev.filter(c => c.id !== commentId));
        setCommentCount(c => Math.max(0, c - 1));
        toast.success('Comment deleted');
      }
    } catch {
      toast.error('Failed to delete comment');
    }
  };

  const ownerProfile = (post as any).owner;

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => { setIsHovered(false); }}
      className="flex flex-col h-full relative overflow-hidden rounded-[14px]"
      style={{
        background: '#0A0A0A',
        border: '1px solid rgba(255,255,255,0.08)',
        transition: 'border-color 0.25s',
      }}
    >
      {/* ── Aqua cursor glow ── */}
      {isHovered && (
        <div
          className="pointer-events-none absolute inset-0 rounded-[14px] z-0"
          style={{
            background: `radial-gradient(280px circle at ${glowPos.x}px ${glowPos.y}px, rgba(0,212,255,0.12), transparent 65%)`,
          }}
        />
      )}

      <div className="flex flex-col flex-1 p-[14px] md:p-[20px] relative z-10 text-left">

        {/* ─── TOP: Owner + Domain badge + 3-dot menu ─── */}
        <div className="flex justify-between items-start mb-[14px]">
          {/* Left: owner avatar + name */}
          <div className="flex items-center gap-3 min-w-0">
            {ownerProfile ? (
              <Link
                href={`/profile/${ownerProfile.id}`}
                className="shrink-0"
                onClick={e => e.stopPropagation()}
              >
                {ownerProfile.avatar_url ? (
                  <img
                    src={ownerProfile.avatar_url}
                    alt={ownerProfile.full_name || 'Owner'}
                    className="w-[36px] h-[36px] rounded-full border-2 object-cover hover:opacity-80 transition-opacity"
                    style={{ borderColor: domainColor + '60' }}
                  />
                ) : (
                  <div
                    className="w-[36px] h-[36px] rounded-full flex items-center justify-center text-white font-bold text-sm hover:opacity-80 transition-opacity"
                    style={{ background: domainColor + '30', border: `2px solid ${domainColor}60` }}
                  >
                    {(ownerProfile.full_name || 'U')[0].toUpperCase()}
                  </div>
                )}
              </Link>
            ) : (
              <div className="w-[36px] h-[36px] rounded-full bg-slate-800 shrink-0" />
            )}

            <div className="flex flex-col min-w-0">
              <Link
                href={ownerProfile ? `/profile/${ownerProfile.id}` : '#'}
                className="hover:underline truncate"
                onClick={e => e.stopPropagation()}
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className="text-white truncate"
                    style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '14px' }}
                  >
                    {ownerProfile?.full_name || 'Team Owner'}
                  </span>
                  {/* Pro developer badge — blurred blue verified tick */}
                  {(ownerProfile as any)?.developer_plan === 'developer_pro' && (
                    <span
                      title="Pro Developer"
                      className="relative inline-flex items-center justify-center w-[16px] h-[16px] shrink-0"
                      style={{
                        filter: 'drop-shadow(0 0 4px rgba(0,212,255,0.9))',
                      }}
                    >
                      <BadgeCheck size={16} className="text-[#00D4FF]" strokeWidth={2.5} />
                    </span>
                  )}
                </span>
              </Link>
              {ownerProfile?.primary_domain && (
                <span
                  className="text-[#555555]"
                  style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px' }}
                >
                  {ownerProfile.primary_domain}
                </span>
              )}
            </div>
          </div>

          {/* Right: domain badge + owner 3-dot menu */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className="px-[10px] py-[3px] rounded-[20px]"
              style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: '10px',
                color: domainColor,
                background: `${domainColor}1A`,
                border: `1px solid ${domainColor}40`,
              }}
            >
              {post.tech_domain}
            </div>

            {/* ── Three-dot owner menu ── */}
            {isOwner && (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowOwnerMenu(v => !v);
                  }}
                  className="w-7 h-7 flex items-center justify-center rounded-md text-[#666] hover:text-white hover:bg-white/[0.06] transition-all"
                  title="Options"
                >
                  <MoreVertical size={15} />
                </button>

                <AnimatePresence>
                  {showOwnerMenu && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.92, y: -6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.92, y: -6 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-[34px] w-[140px] rounded-[10px] overflow-hidden shadow-2xl z-50"
                      style={{
                        background: '#1A1A1A',
                        border: '1px solid rgba(255,255,255,0.1)',
                      }}
                    >
                      {/* Edit */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowOwnerMenu(false);
                          if (onEdit) onEdit(post);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-white hover:bg-white/[0.06] transition-colors"
                        style={{ fontFamily: 'Lexend, sans-serif' }}
                      >
                        <Edit2 size={13} className="text-[#A0A0A0]" />
                        Edit
                      </button>
                      {/* Divider */}
                      <div className="h-px bg-white/[0.06]" />
                      {/* Delete */}
                      {onDelete && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowOwnerMenu(false);
                            if (confirm(`Permanently delete "${post.project_title}"?\n\nThis will remove all roles, proposals and comments. This cannot be undone.`)) {
                              onDelete(post);
                            }
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-[#EF4444] hover:bg-red-500/10 transition-colors"
                          style={{ fontFamily: 'Lexend, sans-serif' }}
                        >
                          <Trash2 size={13} />
                          Delete
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* ── Project Status + Type badges ── */}
        {((post as any).project_status || (post as any).project_type) && (
          <div className="flex items-center gap-2 mb-[10px] flex-wrap">
            {(post as any).project_status && (() => {
              const meta = PROJECT_STATUS_META[(post as any).project_status] || { label: (post as any).project_status, color: '#A0A0A0', bg: 'rgba(160,160,160,0.1)' };
              return (
                <span
                  className="inline-flex items-center gap-1 px-[8px] py-[2px] rounded-full"
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: '9px',
                    fontWeight: 700,
                    color: meta.color,
                    background: meta.bg,
                    border: `1px solid ${meta.color}40`,
                    letterSpacing: '0.05em',
                    textTransform: 'uppercase',
                  }}
                >
                  <span
                    className="w-[5px] h-[5px] rounded-full"
                    style={{ background: meta.color, boxShadow: `0 0 4px ${meta.color}` }}
                  />
                  {meta.label}
                </span>
              );
            })()}
            {(post as any).project_type && (() => {
              const meta = PROJECT_TYPE_META[(post as any).project_type] || { label: (post as any).project_type, icon: '📦' };
              return (
                <span
                  className="inline-flex items-center gap-1 px-[8px] py-[2px] rounded-full"
                  style={{
                    fontFamily: 'Lexend, sans-serif',
                    fontSize: '9px',
                    fontWeight: 500,
                    color: '#A0A0A0',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    letterSpacing: '0.03em',
                  }}
                >
                  {meta.icon} {meta.label}
                </span>
              );
            })()}
          </div>
        )}

        {/* ── Title ── */}
        <h3
          className="text-white mb-1 line-clamp-2"
          style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 700, fontSize: '20px' }}
        >
          {post.project_title}
        </h3>

        {post.team_name && post.team_name !== post.project_title && (
          <p className="text-[#555555] italic mb-2" style={{ fontFamily: 'Lexend, sans-serif', fontSize: '12px' }}>
            by {post.team_name}
          </p>
        )}

        <p
          className="text-[#C0C0C0] mb-4 line-clamp-3 leading-[1.7]"
          style={{ fontFamily: 'Lexend, sans-serif', fontSize: '13px' }}
        >
          {post.short_description}
        </p>

        {/* ── Tech stack ── */}
        {post.tech_stack.length > 0 && (
          <div className="mb-4">
            <div
              className="text-[#444444] uppercase mb-2"
              style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '9px' }}
            >
              BUILT WITH
            </div>
            <div className="flex flex-wrap gap-1.5">
              {post.tech_stack.slice(0, 5).map(tech => (
                <span
                  key={tech}
                  className="px-2 py-0.5 rounded-[6px]"
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: '10px',
                    color: domainColor,
                    background: `${domainColor}14`,
                    border: `1px solid ${domainColor}33`,
                  }}
                >
                  {tech}
                </span>
              ))}
              {post.tech_stack.length > 5 && (
                <span
                  className="px-2 py-0.5 rounded-[6px] text-[#A0A0A0] bg-white/[0.04] border border-white/[0.08]"
                  style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px' }}
                >
                  +{post.tech_stack.length - 5} more
                </span>
              )}
            </div>
          </div>
        )}

        {/* ── Open Roles ── */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-[10px]">
            <span
              className="text-[#555555]"
              style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px' }}
            >
              OPEN ROLES
            </span>
            <div className="flex items-center gap-3">
              {/* Feature 3: Add Role button — owner only */}
              {isOwner && onAddRole && (
                <button
                  onClick={(e) => { e.stopPropagation(); onAddRole(post); }}
                  className="flex items-center gap-1 transition-colors hover:opacity-80"
                  style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px', color: '#00D4FF' }}
                >
                  <Plus size={11} /> Add Role
                </button>
              )}
              {/* Feature 1: status-aware badge — non-owners only */}
              {isAcceptedOnCard && (
                <span
                  className="flex items-center gap-1"
                  style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px', color: '#22C55E' }}
                >
                  <CheckCircle2 size={11} /> In Team
                </span>
              )}
              {hasPendingOnCard && !isAcceptedOnCard && (
                <div className="flex items-center gap-2">
                  {/* Pending badge */}
                  <span
                    className="flex items-center gap-1"
                    style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '10px', color: '#F59E0B' }}
                  >
                    <CheckCircle2 size={11} /> Pending Review
                  </span>
                  {/* Withdraw button */}
                  <button
                    onClick={handleWithdraw}
                    disabled={isWithdrawing}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-[5px] transition-all hover:bg-red-500/10 disabled:opacity-50"
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: '10px',
                      color: '#EF4444',
                      border: '1px solid rgba(239,68,68,0.25)',
                    }}
                    title="Withdraw your proposal"
                  >
                    {isWithdrawing
                      ? <><Loader2 size={10} className="animate-spin" /> Withdrawing...</>
                      : <><Undo2 size={10} /> Withdraw</>
                    }
                  </button>
                </div>
              )}
              <span
                className="text-[#555555]"
                style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '11px' }}
              >
                {openRolesCount} open · {filledRolesCount} filled
              </span>
            </div>
          </div>

          <div className="space-y-0">
            <AnimatePresence initial={false}>
              {visibleRoles.map(role => (
                <motion.div
                  key={role.id}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                >
                  <RolePill
                    role={role}
                    isOwner={isOwner}
                    currentUserId={currentUserId}
                    // Smart per-role Apply guard based on proposal status
                    onApply={
                      isClientRole || isAcceptedOnCard || hasPendingOnCard || rejectedRoleIds.has(role.id)
                        ? undefined
                        : (r) => onApply(post, r)
                    }
                    onCloseRole={handleCloseRole}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {!isExpanded && hiddenRolesCount > 0 && (
            <button
              onClick={() => setIsExpanded(true)}
              className="mt-2 flex items-center gap-1 text-[#00D4FF] hover:text-[#00D4FF]/80 transition-colors"
              style={{ fontFamily: 'Lexend, sans-serif', fontSize: '12px' }}
            >
              <ChevronDown size={14} /> {hiddenRolesCount} more roles
            </button>
          )}
        </div>

        {/* ─── BOTTOM: Stats + Actions ─── */}
        <div className="mt-auto pt-4 border-t border-white/[0.06] flex flex-col gap-3">
          {/* Stats row */}
          <div className="flex items-center gap-[14px]">
            <div
              className="flex items-center gap-1.5 text-[#555555]"
              style={{ fontFamily: 'Lexend, sans-serif', fontSize: '12px' }}
            >
              <FileText size={13} />
              {post.proposal_count ?? 0} proposal{(post.proposal_count ?? 0) !== 1 ? 's' : ''}
            </div>
            <div
              className="flex items-center gap-1.5 text-[#555555]"
              style={{ fontFamily: 'Lexend, sans-serif', fontSize: '12px' }}
            >
              <Clock size={13} />
              {post.created_at ? formatDistanceToNow(new Date(post.created_at)) + ' ago' : '—'}
            </div>
          </div>

          {/* Action row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Like button */}
              <motion.button
                onClick={handleInterest}
                whileTap={{ scale: 0.88 }}
                className={`flex items-center gap-1.5 transition-colors ${
                  isLiked ? 'text-[#F59E0B]' : 'text-[#555555] hover:text-white'
                }`}
                style={{ fontFamily: 'Lexend, sans-serif', fontSize: '12px' }}
              >
                <motion.span
                  animate={isLiked ? { scale: [1, 1.5, 1] } : { scale: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <Heart size={14} fill={isLiked ? '#F59E0B' : 'transparent'} />
                </motion.span>
                {likeCount}
              </motion.button>

              {/* Comment toggle */}
              <motion.button
                onClick={() => setShowComments(v => !v)}
                whileTap={{ scale: 0.88 }}
                className={`flex items-center gap-1.5 transition-colors ${
                  showComments ? 'text-[#00D4FF]' : 'text-[#555555] hover:text-[#00D4FF]'
                }`}
                style={{ fontFamily: 'Lexend, sans-serif', fontSize: '12px' }}
              >
                <MessageSquare size={14} />
                {commentCount > 0 ? commentCount : 'Comment'}
              </motion.button>
            </div>

            <div className="flex items-center gap-2">
              {post.visibility === 'verified_only' && (
                <div className="flex items-center gap-1 text-[#3B82F6]">
                  <BadgeCheck size={15} />
                </div>
              )}

              {/* View / Manage button */}
              <button
                onClick={() => isOwner ? onViewOwnerPanel(post) : onViewFullBuild(post)}
                className="h-[32px] px-[14px] bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] rounded-lg text-white transition-colors flex items-center justify-center"
                style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 500, fontSize: '13px' }}
              >
                {isOwner ? 'Manage Proposals' : 'View Full Build →'}
              </button>
            </div>
          </div>
        </div>

        {/* ─── COMMENTS SECTION (expandable) ─── */}
        <AnimatePresence>
          {showComments && (
            <motion.div
              key="comments"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="mt-4 pt-4 border-t border-white/[0.06]">
                {/* Comment list */}
                <div data-lenis-prevent className="flex flex-col gap-2 max-h-[180px] overflow-y-auto mb-3 pr-1">
                  {isCommentsLoading ? (
                    <div className="text-[#555] text-xs py-2">Loading comments...</div>
                  ) : comments.length === 0 ? (
                    <div className="text-[#555] text-xs py-2">No comments yet. Be the first!</div>
                  ) : (
                    comments.map(c => (
                      <div key={c.id} className="flex gap-2 items-start">
                        <div className="w-[24px] h-[24px] rounded-full bg-slate-800 shrink-0 overflow-hidden mt-0.5">
                          {c.user?.avatar_url && (
                            <img src={c.user.avatar_url} className="w-full h-full object-cover" alt="" />
                          )}
                        </div>
                        <div
                          className="flex-1 rounded-[8px] px-2.5 py-2"
                          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
                        >
                          <div className="flex items-center justify-between mb-0.5">
                            <span
                              className="text-white text-[11px] font-semibold"
                              style={{ fontFamily: 'Lexend, sans-serif' }}
                            >
                              {c.user?.full_name || 'Anonymous'}
                            </span>
                            {(currentUserId === c.user_id || isOwner) && (
                              <button
                                onClick={() => handleDeleteComment(c.id)}
                                className="text-[#555] hover:text-red-400 transition-colors ml-2"
                              >
                                <X size={10} />
                              </button>
                            )}
                          </div>
                          <p
                            className="text-[#A0A0A0] text-[11px]"
                            style={{ fontFamily: 'Lexend, sans-serif' }}
                          >
                            {c.content}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Comment input */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={isAuthenticated ? 'Write a comment...' : 'Sign in to comment'}
                    value={newComment}
                    disabled={!isAuthenticated || isPostingComment}
                    onChange={e => setNewComment(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handlePostComment(); } }}
                    className="flex-1 rounded-[8px] px-3 py-2 text-[12px] text-white outline-none disabled:opacity-50"
                    style={{
                      fontFamily: 'Lexend, sans-serif',
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.1)',
                    }}
                  />
                  <button
                    onClick={handlePostComment}
                    disabled={!isAuthenticated || !newComment.trim() || isPostingComment}
                    className="h-[34px] px-3 rounded-[8px] text-[12px] font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      fontFamily: 'Lexend, sans-serif',
                      background: 'rgba(0,212,255,0.12)',
                      color: '#00D4FF',
                      border: '1px solid rgba(0,212,255,0.3)',
                    }}
                  >
                    {isPostingComment ? '...' : 'Post'}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
});

HubPostCard.displayName = 'HubPostCard';
