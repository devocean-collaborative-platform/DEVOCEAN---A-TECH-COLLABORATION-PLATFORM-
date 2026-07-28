"use client";
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUser } from '@clerk/nextjs';
import { useQueryClient } from '@tanstack/react-query';
import { useHubPosts } from '../hooks/useHubPosts';
import { useHubFilters } from '../hooks/useHubFilters';
import { useHubSearch } from '../hooks/useHubSearch';
import { useJoinTeam } from '../hooks/useJoinTeam';
import { hubPostService } from '../services/hubPostService';
import { HubPost, HubRole, HubProposal } from '../types';
import { toast } from 'sonner';

import { HubHeader } from './HubHeader';
import { HubFilters as HubFiltersComponent } from './HubFilters';
import { HubPostGrid } from './HubPostGrid';
import { PostHubModal } from './PostHubModal';
import { ProposalModal } from './ProposalModal';
import { OwnerProposalPanel } from './OwnerProposalPanel';
import { JoinTeamModal } from './JoinTeamModal';
import { AddRoleModal } from './AddRoleModal';
import { EditBuildModal } from './EditBuildModal';

// Full-build detail modal (inline, simple)
const FullBuildModal: React.FC<{ post: HubPost; onClose: () => void }> = ({ post, onClose }) => {
  const domainColor =
    ({ Frontend:'#00D4FF', Backend:'#22C55E', Fullstack:'#7B2FFF', Mobile:'#F59E0B', 'AI/ML':'#EC4899' } as any)[post.tech_domain] || '#A0A0A0';
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-[10px]" onClick={onClose} />
      <div
        data-lenis-prevent
        className="relative w-full max-w-[680px] max-h-[88vh] flex flex-col rounded-[16px] overflow-hidden"
        style={{ background: 'linear-gradient(165deg, #161616, #0A0A0A)', border: `1px solid ${domainColor}40` }}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/[0.06] flex justify-between items-start shrink-0">
          <div>
            <div className="text-[#555] text-[11px] mb-1" style={{ fontFamily: '"JetBrains Mono", monospace' }}>
              {post.tech_domain}
            </div>
            <h2 className="text-white text-[22px] font-bold" style={{ fontFamily: 'Lexend, sans-serif' }}>
              {post.project_title}
            </h2>
            {post.team_name && (
              <p className="text-[#555] text-[13px] mt-0.5" style={{ fontFamily: 'Lexend, sans-serif' }}>
                by {post.team_name}
              </p>
            )}
          </div>
          <button onClick={onClose} className="text-[#555] hover:text-white transition-colors text-2xl">×</button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-6 py-5 space-y-6 flex-1" style={{ maxHeight: 'calc(88vh - 180px)' }}>
          {/* Description */}
          <div>
            <div className="text-[#555] uppercase text-[10px] mb-2" style={{ fontFamily: '"JetBrains Mono", monospace' }}>About</div>
            <p className="text-[#C0C0C0] leading-relaxed" style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}>
              {post.full_description || post.short_description}
            </p>
          </div>

          {/* Tech Stack */}
          {post.tech_stack.length > 0 && (
            <div>
              <div className="text-[#555] uppercase text-[10px] mb-2" style={{ fontFamily: '"JetBrains Mono", monospace' }}>Built With</div>
              <div className="flex flex-wrap gap-2">
                {post.tech_stack.map(t => (
                  <span key={t} className="px-3 py-1 rounded-[6px] text-[13px]"
                    style={{ fontFamily: '"JetBrains Mono", monospace', color: domainColor, background: `${domainColor}14`, border: `1px solid ${domainColor}33` }}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Roles */}
          {post.roles && post.roles.length > 0 && (
            <div>
              <div className="text-[#555] uppercase text-[10px] mb-3" style={{ fontFamily: '"JetBrains Mono", monospace' }}>Open Roles</div>
              <div className="space-y-3">
                {post.roles.map(r => (
                  <div key={r.id} className="p-4 rounded-[10px]" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-white font-medium" style={{ fontFamily: 'Lexend, sans-serif', fontSize: '14px' }}>{r.role_title}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full" style={{
                        fontFamily: '"JetBrains Mono", monospace',
                        color: r.status === 'open' ? '#22C55E' : '#555',
                        background: r.status === 'open' ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.05)',
                        border: r.status === 'open' ? '1px solid rgba(34,197,94,0.3)' : '1px solid rgba(255,255,255,0.08)'
                      }}>
                        {r.status === 'open' ? 'OPEN' : 'FILLED'}
                      </span>
                    </div>
                    <p className="text-[#A0A0A0] text-[13px]" style={{ fontFamily: 'Lexend, sans-serif' }}>{r.key_requirement}</p>
                    {r.full_requirements && (
                      <p className="text-[#666] text-[12px] mt-2" style={{ fontFamily: 'Lexend, sans-serif' }}>{r.full_requirements}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Owner */}
          {(post as any).owner && (
            <div className="flex items-center gap-3 p-4 rounded-[10px]" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
              {(post as any).owner.avatar_url ? (
                <img src={(post as any).owner.avatar_url} alt="Owner" className="w-10 h-10 rounded-full object-cover" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-white font-bold">
                  {((post as any).owner.full_name || 'U')[0]}
                </div>
              )}
              <div>
                <div className="text-white text-[14px]" style={{ fontFamily: 'Lexend, sans-serif' }}>{(post as any).owner.full_name}</div>
                {(post as any).owner.primary_domain && (
                  <div className="text-[#555] text-[12px]" style={{ fontFamily: '"JetBrains Mono", monospace' }}>{(post as any).owner.primary_domain}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ExpertiseHubPage: React.FC = () => {
  const { user } = useUser();
  const clerkId = user?.id;
  const queryClient = useQueryClient();

  // Resolve supabase user id from Clerk for ownership checks
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [hasProjects, setHasProjects] = useState<boolean>(false);

  useEffect(() => {
    if (!clerkId) return;
    fetch('/api/users/me?full=true')
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.data) {
          setSupabaseUserId(d.data.id);
          setUserRole(d.data.user_role);
          setHasProjects(d.data.projects && d.data.projects.length > 0);
        }
      }).catch(() => {});
  }, [clerkId]);

  const [ownedWorkspaces, setOwnedWorkspaces] = useState<any[]>([]);
  useEffect(() => {
    if (!supabaseUserId) return;
    fetch('/api/workspaces')
      .then(r => r.json())
      .then(d => {
        if (d.workspaces) {
          const myWorkspaces = d.workspaces.filter((ws: any) => ws.my_role === 'owner' || ws.my_role === 'admin');
          setOwnedWorkspaces(myWorkspaces.map((ws: any) => ({
             id: ws.id, 
             name: ws.name, 
             memberCount: ws.member_count, 
             domainColor: ({ Frontend:'#00D4FF', Backend:'#22C55E', Fullstack:'#7B2FFF', Mobile:'#F59E0B', 'AI/ML':'#EC4899' } as any)[ws.tech_domain] || '#A0A0A0'
          })));
        }
      }).catch(console.error);
  }, [supabaseUserId]);

  // Real stats from DB
  const [stats, setStats] = useState({ activeBuilds: 0, openRoles: 0, developersBrowsing: 886 });
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    let startY = 0;
    let pulling = false;
    
    const handleTouchStart = (e: TouchEvent) => {
      // Only begin tracking if window (and touch target's parents) are at top
      if (window.scrollY <= 0) {
        startY = e.touches[0].clientY;
        pulling = true;
      } else {
        startY = 0;
        pulling = false;
      }
    };
    
    const handleTouchMove = (e: TouchEvent) => {
      // Cancel if the user or their container has scrolled away from top
      if (window.scrollY > 0) {
        pulling = false;
        startY = 0;
        return;
      }
      if (pulling && startY > 0) {
        const currentY = e.touches[0].clientY;
        if (currentY - startY > 100 && !isRefreshing) {
          pulling = false;
          setIsRefreshing(true);
          queryClient.invalidateQueries({ queryKey: ['hub-posts'] }).then(() => {
            setTimeout(() => setIsRefreshing(false), 1000);
          });
        }
      }
    };
    
    const handleTouchEnd = () => {
      startY = 0;
      pulling = false;
    };
    
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [queryClient, isRefreshing]);

  useEffect(() => {
    let isMounted = true;
    const fetchStats = async () => {
      try {
        const res = await fetch('/api/expertise-hub/stats');
        if (!res.ok) return;
        const data = await res.json();
        
        if (isMounted) {
          setStats({
            activeBuilds: data.activeBuilds ?? 0,
            openRoles: data.openRoles ?? 0,
            developersBrowsing: data.developersBrowsing ?? 886,
          });
        }
      } catch {}
    };
    fetchStats();
    const interval = setInterval(fetchStats, 30000);
    return () => { isMounted = false; clearInterval(interval); };
  }, []);

  const { filters, updateFilters } = useHubFilters();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useHubPosts(filters);
  const allPosts = useMemo(() => data?.pages.flatMap(page => page) || [], [data]);
  const { results: displayPosts } = useHubSearch(allPosts, (post: HubPost, term: string) => {
    const t = term.toLowerCase();
    return (
      (post.project_title?.toLowerCase() || '').includes(t) ||
      (post.short_description?.toLowerCase() || '').includes(t) ||
      (post.full_description?.toLowerCase() || '').includes(t) ||
      (post.tech_domain?.toLowerCase() || '').includes(t) ||
      (post.tech_stack || []).some(tech => tech.toLowerCase().includes(t)) ||
      (post.roles || []).some(r => 
        (r.role_title?.toLowerCase() || '').includes(t) || 
        (r.key_requirement?.toLowerCase() || '').includes(t)
      )
    );
  });

  // Sync stats with actual returned posts
  useEffect(() => {
    if (allPosts.length === 0) return;
    const openR = allPosts.reduce((acc, p) => acc + (p.roles?.filter(r => r.status === 'open').length || 0), 0);
    setStats(s => ({
      ...s,
      activeBuilds: Math.max(s.activeBuilds, allPosts.length),
      openRoles: Math.max(s.openRoles, openR),
    }));
  }, [allPosts]);

  // Modal states
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [selectedPostForProposal, setSelectedPostForProposal] = useState<{post: HubPost, role: HubRole} | null>(null);
  const [selectedPostForPanel, setSelectedPostForPanel] = useState<HubPost | null>(null);
  const [selectedPostForView, setSelectedPostForView] = useState<HubPost | null>(null);
  const [selectedProposalToJoin, setSelectedProposalToJoin] = useState<HubProposal | null>(null);
  const [addRoleTargetPost, setAddRoleTargetPost] = useState<HubPost | null>(null);
  const [editingPost, setEditingPost] = useState<HubPost | null>(null);

  const { mutateAsync: joinTeam } = useJoinTeam(selectedPostForPanel?.id || '');

  const handleApply = useCallback((post: HubPost, role: HubRole) => {
    setSelectedPostForProposal({ post, role });
  }, []);

  const handleToggleInterest = useCallback(async (post: HubPost) => {
    if (!supabaseUserId) return;
    try {
      await hubPostService.toggleInterest(post.id, supabaseUserId);
      // Invalidate to sync fresh interest_count from server
      queryClient.invalidateQueries({ queryKey: ['hub-posts'], exact: false });
    } catch (err) {
      console.error(err);
    }
  }, [supabaseUserId, queryClient]);

  const handleDeletePost = useCallback(async (post: HubPost) => {
    if (!confirm(`Delete "${post.project_title}"? This cannot be undone.`)) return;
    try {
      await hubPostService.hardDeleteHubPost(post.id);
      toast.success('Build card deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['hub-posts'], exact: false });
      setStats(s => ({ ...s, activeBuilds: Math.max(0, s.activeBuilds - 1) }));
    } catch (err) {
      toast.error('Failed to delete post');
      console.error('Failed to delete post', err);
    }
  }, [queryClient]);

  const handleJoinTeamConfirm = useCallback(async (workspaceId: string, closeRole: boolean) => {
    if (!selectedProposalToJoin) return false;
    try {
      await joinTeam({ proposalId: selectedProposalToJoin.id, workspaceId, closeRole });
      queryClient.invalidateQueries({ queryKey: ['proposals', selectedPostForPanel?.id] });
      return true;
    } catch (err: any) {
      if (!err.message?.includes('already an active member')) {
        console.error(err);
      }
      return err.message || 'Failed to add developer to team';
    }
  }, [selectedProposalToJoin, joinTeam, selectedPostForPanel, queryClient]);

  return (
    <div className="min-h-screen bg-black">
      <AnimatePresence>
        {isRefreshing && (
          <motion.div 
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -50, opacity: 0 }}
            className="fixed top-0 left-0 w-full flex justify-center z-[100] pt-6 pointer-events-none"
          >
            <div className="px-4 py-2 bg-black/80 border border-white/10 rounded-full flex items-center gap-3 backdrop-blur-md shadow-2xl">
              <div className="w-4 h-4 rounded-full border-2 border-[#00D4FF] border-t-transparent animate-spin" />
              <span className="text-white text-xs" style={{ fontFamily: '"JetBrains Mono", monospace' }}>Refreshing hub...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <HubHeader
        onShareBuild={() => setIsPostModalOpen(true)}
        stats={stats}
        userRole={userRole}
        hasProjects={hasProjects}
        hasWorkspaces={ownedWorkspaces.length > 0}
      />

      <HubFiltersComponent
        filters={filters}
        onFilterChange={updateFilters}
      />

      <HubPostGrid
        posts={displayPosts}
        isLoading={isLoading}
        hasNextPage={!!hasNextPage}
        fetchNextPage={fetchNextPage}
        isFetchingNextPage={isFetchingNextPage}
        currentUserId={supabaseUserId ?? undefined}
        onApply={handleApply}
        onViewOwnerPanel={setSelectedPostForPanel}
        onViewFullBuild={setSelectedPostForView}
        onToggleInterest={handleToggleInterest}
        onDelete={handleDeletePost}
        onEdit={setEditingPost}
        onAddRole={setAddRoleTargetPost}
      />

      {/* Modals */}
      <PostHubModal
        isOpen={isPostModalOpen}
        onClose={() => setIsPostModalOpen(false)}
        ownerId={supabaseUserId ?? ''}
      />

      {selectedPostForProposal && (
        <ProposalModal
          isOpen={true}
          onClose={() => setSelectedPostForProposal(null)}
          post={selectedPostForProposal.post}
          role={selectedPostForProposal.role}
          developerId={supabaseUserId ?? ''}
        />
      )}

      {selectedPostForView && (
        <FullBuildModal
          post={selectedPostForView}
          onClose={() => setSelectedPostForView(null)}
        />
      )}

      {selectedPostForPanel && (
        <OwnerProposalPanel
          isOpen={true}
          onClose={() => setSelectedPostForPanel(null)}
          post={selectedPostForPanel}
          onAccept={setSelectedProposalToJoin}
        />
      )}

      {selectedProposalToJoin && (
        <JoinTeamModal
          isOpen={true}
          onClose={() => setSelectedProposalToJoin(null)}
          proposal={selectedProposalToJoin}
          onConfirm={handleJoinTeamConfirm}
          workspaces={ownedWorkspaces}
          developerInfo={(selectedProposalToJoin as any).developer}
          roleInfo={(selectedProposalToJoin as any).role}
          showCloseRoleToggle={true}
        />
      )}

      {/* Feature 3: Add Role Modal — owner only */}
      {addRoleTargetPost && (
        <AddRoleModal
          isOpen={true}
          onClose={() => setAddRoleTargetPost(null)}
          post={addRoleTargetPost}
        />
      )}

      {editingPost && (
        <EditBuildModal
          isOpen={true}
          onClose={() => setEditingPost(null)}
          post={editingPost}
        />
      )}
    </div>
  );
};

export default ExpertiseHubPage;
