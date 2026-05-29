"use client"

import React, { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Plus, Clock, Users2, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { TeamCard, type TeamItem } from '@/components/active-team/TeamCard'
import { TeamCardSkeleton } from '@/components/active-team/TeamCardSkeleton'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { Badge } from '@/components/ui/Badge'
import { useUser } from '@clerk/nextjs'
import { toast } from 'sonner'
import { CreateWorkspaceModal } from '@/components/active-team/CreateWorkspaceModal'
import { WorkspaceGuidanceModal } from '@/components/active-team/WorkspaceGuidanceModal'
import { useUserStore } from '@/store/useUserStore'
import { AnimatedIcon } from '@/components/ui/AnimatedIcon'

export default function ActiveTeamPage() {
  const router = useRouter()
  const { user, isLoaded } = useUser()
  
  const [activeTab, setActiveTab] = useState<'all' | 'recent' | 'pending' | 'archived' | 'completed'>('all')
  const [teams, setTeams] = useState<TeamItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null)
  const [isGuidanceModalOpen, setIsGuidanceModalOpen] = useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // ── Resolve supabase user id ──────────────────────────────────────────────
  useEffect(() => {
    if (!isLoaded || !user) return
    fetch('/api/users/me')
      .then(r => {
        if (!r.ok) throw new Error('Not found')
        return r.json()
      })
      .then(d => {
        if (d?.data?.id) setSupabaseUserId(d.data.id)
      })
      .catch(() => {})
  }, [isLoaded, user])

  // ── Fetch workspaces ──────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    if (!isLoaded || !user) return
    try {
      setIsLoading(true)
      const res = await fetch('/api/workspaces', {
        headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' },
        cache: 'no-store'
      })
      if (!res.ok) throw new Error('failed')
      const data = await res.json()

      // Resolve supabase ID from /api/users/me if not yet loaded
      let resolvedUserId = supabaseUserId
      if (!resolvedUserId) {
        try {
          const meRes = await fetch('/api/users/me')
          if (meRes.ok) {
            const meData = await meRes.json()
            if (meData?.data?.id) {
              resolvedUserId = meData.data.id
              setSupabaseUserId(resolvedUserId)
            }
          }
        } catch {}
      }
      
      const mapped: TeamItem[] = (data.workspaces || []).map((ws: any) => {
        // Resolve the user's specific display role (project_role)
        const myMember = ws.members?.find((m: any) => m.user_id === resolvedUserId)
        const displayRole = myMember?.project_role || ws.my_role || 'Member'

        // A user is the sender if they created the workspace but it's still pending
        // OR if the pending_request shows isSender=true
        const isSender = ws.pending_request?.isSender === true ||
          (ws.workspace_status === 'pending' && ws.created_by === resolvedUserId)

        return {
          id: ws.id,
          workspace: {
            ...ws,
            members: ws.members ?? [],
            message_count: ws.message_count ?? 0,
            thread_count: ws.thread_count ?? 0,
          },
          status: (ws.my_status || ws.workspace_status) as 'active' | 'pending' | 'rejected',
          role: displayRole, // Keep display role for UI
          baseRole: myMember?.role || ws.my_role || 'member', // Add base role for auth
          currentUserId: resolvedUserId ?? '',
          pendingRequest: ws.pending_request ?? undefined,
          isSender,
        }
      })
      setTeams(mapped)
    } catch (err) {
      console.error('Failed to fetch teams', err)
    } finally {
      setIsLoading(false)
    }
  }, [isLoaded, user, supabaseUserId])

  useEffect(() => {
    fetchData()
    // Secondary fetch after 5s to catch workspace status changes that
    // arrive just after the initial load (e.g. pending → active from trigger)
    const timer = setTimeout(fetchData, 5000)
    return () => clearTimeout(timer)
  }, [fetchData])

  // ── Listen for cross-component refresh signal ─────────────────────────────
  useEffect(() => {
    const handler = () => {
      // Small debounce so rapid events don't flood the API
      setTimeout(fetchData, 300)
    }
    window.addEventListener('DEVOCEAN:workspace:refresh', handler)
    return () => window.removeEventListener('DEVOCEAN:workspace:refresh', handler)
  }, [fetchData])

  // ── Realtime Subscription for Metrics ─────────────────────────────────────
  useEffect(() => {
    const { createClient } = require('@/lib/supabase/client')
    const supabase = createClient()
    
    const channel = supabase
      .channel('workspace_metrics_realtime')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'workspaces' },
        (payload: any) => {
          setTeams(prev => prev.map(team => 
            team.id === payload.new.id 
              ? { 
                  ...team, 
                  workspace: { 
                    ...team.workspace, 
                    message_count: payload.new.message_count ?? team.workspace.message_count,
                    thread_count: payload.new.thread_count ?? team.workspace.thread_count,
                    workspace_status: payload.new.workspace_status ?? team.workspace.workspace_status
                  },
                  // Also update the UI status if it's based on workspace_status
                  status: (team.status === 'active' || team.status === 'pending') 
                    ? (payload.new.workspace_status === 'archived' ? 'rejected' : team.status) 
                    : team.status
                } 
              : team
          ))
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  // ── Accept collaboration request ──────────────────────────────────────────
  const handleAccept = async (requestId: string) => {
    try {
      const res = await fetch('/api/collaboration/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId, action: 'accepted' }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to accept')
      }
      toast.success('Collaboration request accepted! Workspace is now active.')
      fetchData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to accept request')
    }
  }

  // ── Reject collaboration request ──────────────────────────────────────────
  const handleReject = async (requestId: string, reason: string) => {
    try {
      const res = await fetch('/api/collaboration/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId, action: 'rejected', rejection_reason: reason }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to reject')
      }
      toast.info('Collaboration request declined.')
      fetchData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to reject request')
    }
  }

  // ── Cancel collaboration request ──────────────────────────────────────────
  const handleCancel = async (requestId: string) => {
    try {
      const res = await fetch('/api/collaboration/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId, action: 'cancelled' }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to cancel')
      }
      toast.info('Collaboration request cancelled.')
      fetchData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to cancel request')
    }
  }

  // ── Delete workspace directly ──────────────────────────────────────────────
  const handleDeleteWorkspace = async (workspaceId: string) => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to delete workspace')
      }
      toast.success('Workspace deleted successfully.')
      fetchData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete workspace')
    }
  }

  const pendingCount = teams.filter(t => t.status === 'pending').length
  const activeCount = teams.filter(t => t.status === 'active' && t.workspace.workspace_status !== 'archived' && t.workspace.workspace_status !== 'completed').length
  const completedCount = teams.filter(t => t.workspace.workspace_status === 'completed').length
  const archivedCount = teams.filter(t => t.status === 'rejected' || t.workspace.workspace_status === 'cancelled' || t.workspace.workspace_status === 'archived').length

  const filteredTeams = teams.filter(team => {
    // 1. Search Query Filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const matches = 
        team.workspace.name?.toLowerCase().includes(q) ||
        team.workspace.tech_domain?.toLowerCase().includes(q) ||
        team.workspace.members?.some(m => 
          m.user?.full_name?.toLowerCase().includes(q)
        )
      if (!matches) return false
    }

    // 2. Tab Filter
    const isUserPending = team.status === 'pending'
    
    if (activeTab === 'pending') return isUserPending && team.workspace.workspace_status !== 'completed'
    if (activeTab === 'recent') return team.status === 'active' && !isUserPending && team.workspace.workspace_status !== 'archived' && team.workspace.workspace_status !== 'completed'
    if (activeTab === 'all') return team.status !== 'rejected' && team.workspace.workspace_status !== 'archived'
    if (activeTab === 'completed') return team.workspace.workspace_status === 'completed'
    if (activeTab === 'archived') return team.status === 'rejected' || team.workspace.workspace_status === 'cancelled' || team.workspace.workspace_status === 'archived'
    return true
  })


  const { profile: userStoreProfile } = useUserStore()
  const isClient = userStoreProfile?.user_role === 'client'

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0A0A]">
        <div className="w-8 h-8 border-4 border-brand-purple border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background pt-24 pb-32 px-4 md:px-6 lg:px-12 flex flex-col relative overflow-hidden">
      {/* Optional Top Right Glow */}
      <div className="absolute top-[-20%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-brand-purple opacity-[0.03] blur-[120px] pointer-events-none" />

      {/* PAGE HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 relative z-10 w-full max-w-[1400px] mx-auto">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="font-lexend font-bold text-4xl text-foreground">
              {isClient ? 'Managed Projects' : 'Active Teams'}
            </h1>
            {pendingCount > 0 && (
              <Badge variant="outline" className="bg-[#F59E0B]/10 border-[#F59E0B]/30 text-[#F59E0B] font-jetbrains text-xs flex items-center gap-1.5 px-3 py-1">
                <Clock className="w-3.5 h-3.5" />
                {pendingCount} PENDING
              </Badge>
            )}
          </div>
          <p className="font-mona text-[15px] text-muted-foreground max-w-xl">
            {isClient 
              ? 'Your active collaboration hubs with technical partners. Manage discussions and team members.'
              : 'Your private collaboration workspaces — only you and your team can see these.'
            }
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto shrink-0">
          <div className="relative w-full sm:w-64 md:w-80 group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-brand-purple transition-colors" />
            <input
              type="text"
              placeholder="Search teams by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand-purple/50 focus:bg-white/[0.05] transition-all font-mona placeholder:text-muted-foreground/50"
            />
          </div>

          <ShinyButton 
            variant="primary" 
            onClick={() => setIsGuidanceModalOpen(true)}
            className="w-full sm:w-auto shrink-0"
          >
            <Plus className="w-4 h-4 mr-2" />
            New Project Workspace
          </ShinyButton>
        </div>
      </div>

      {/* TAB FILTERS */}
      <div className="w-full max-w-[1400px] mx-auto mb-8 border-b border-[var(--card-border)] flex items-center gap-8 relative z-10 overflow-x-auto scroll-hide whitespace-nowrap">
        {[
          { id: 'all', label: `All Teams (${teams.length})` },
          { id: 'recent', label: `Recently Active (${activeCount})` },
          { id: 'pending', label: `Pending (${pendingCount})` },
          { id: 'completed', label: `Completed (${completedCount})` },
          { id: 'archived', label: `Archived (${archivedCount})` }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`pb-3 font-mona text-[14px] transition-colors relative ${
              activeTab === tab.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/80'
            }`}
          >
            {tab.label}
            {activeTab === tab.id && (
              <motion.div
                layoutId="activeTabUnderline"
                className="absolute left-0 right-0 bottom-[-1px] h-[2px] bg-[#7B2FFF]"
              />
            )}
          </button>
        ))}
      </div>

      {/* GRID AREA */}
      <div className="flex-1 w-full max-w-[1400px] mx-auto relative z-10 mb-20">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[20px]">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <TeamCardSkeleton key={i} />
            ))}
          </div>
        ) : filteredTeams.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[20px]">
            {filteredTeams.map((team, idx) => (
              <motion.div
                key={team.workspace.id || `pending-${idx}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
              >
                <TeamCard 
                  team={team} 
                   onAccept={handleAccept} 
                  onReject={handleReject}
                  onCancel={handleCancel}
                  onDeleteWorkspace={handleDeleteWorkspace}
                />
              </motion.div>
            ))}
          </div>
        ) : (
          /* EMPTY STATE */
          <div className="flex flex-col items-center justify-center h-[50vh] text-center">
            <div className="w-24 h-24 rounded-full bg-[#7B2FFF]/10 border border-[#7B2FFF]/20 flex items-center justify-center mb-6">
              {searchQuery ? (
                <AnimatedIcon src="https://cdn.lordicon.com/msoeawqm.json" size={48} colors="primary:#7B2FFF,secondary:#7B2FFF" trigger="loop" />
              ) : (
                <AnimatedIcon src="https://cdn.lordicon.com/lupuorrc.json" size={64} colors="primary:#7B2FFF,secondary:#7B2FFF" trigger="loop" />
              )}
            </div>
            <h3 className="font-lexend text-[22px] font-bold text-foreground mb-2">
              {searchQuery ? 'No matching teams' : 'No active teams yet'}
            </h3>
            <p className="font-mona text-[15px] text-muted-foreground mb-8 max-w-sm">
              {searchQuery 
                ? `We couldn't find any team names matching "${searchQuery}".`
                : 'Browse talent and send your first collaboration request to start a workspace.'}
            </p>
            {!searchQuery && (
              <ShinyButton 
                variant="primary" 
                onClick={() => router.push('/profession')}
              >
                Browse Tech Talent
              </ShinyButton>
            )}
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="text-brand-purple hover:text-brand-purple/80 font-mona text-sm underline underline-offset-4"
              >
                Clear search filter
              </button>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM STATS BAR */}
      <div className="w-full bg-[var(--background)]/40 border-t border-[var(--card-border)] backdrop-blur-xl fixed bottom-0 left-0 z-20">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 sm:gap-8">
            <div className="text-center sm:text-left">
              <p className="font-jetbrains text-[8px] sm:text-[10px] text-muted-foreground uppercase mb-0.5 sm:mb-1">Total Active</p>
              <p className="font-lexend font-bold text-xl sm:text-[28px] text-foreground leading-none">
                {activeCount} <span className="text-xs sm:text-lg">Teams</span>
              </p>
            </div>
          </div>
          
          <div className="hidden md:flex font-mona text-[12px] text-[#A0A0A0] items-center gap-3">
            <span className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-[#7B2FFF]" />
              DEVOCEAN System
            </span>
            <span>·</span>
            <span className="hover:text-white cursor-pointer transition-colors">Security Center</span>
            <span>·</span>
            <span className="hover:text-white cursor-pointer transition-colors">Help Docs</span>
          </div>
        </div>
      </div>

      <WorkspaceGuidanceModal
        isOpen={isGuidanceModalOpen}
        onClose={() => setIsGuidanceModalOpen(false)}
      />

      <CreateWorkspaceModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => fetchData()}
      />
    </div>
  )
}

