'use client'

import React, { useEffect, useState, useCallback } from 'react'
import {
  Target,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Loader2,
  Calendar,
  User,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useTeamStore } from '@/store/useTeamStore'
import { cn } from '@/lib/utils/cn'
import { toast } from 'sonner'
import type { Milestone } from '@/types'

interface MilestonesTabProps {
  workspaceId: string
  workspaceName: string
  myRole: string
}

export function MilestonesTab({ workspaceId, workspaceName, myRole }: MilestonesTabProps) {
  const { milestones, setMilestones, addMilestone, updateMilestone, removeMilestone } = useTeamStore()
  const [loading, setLoading] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const isOwnerOrLead = ['owner', 'admin', 'lead'].includes(myRole)
  const currentMilestones = milestones[workspaceId] || []

  const fetchMilestones = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones`)
      if (!res.ok) {
        if (res.status === 401) {
          toast.error('Session expired. Please sign in again.')
        } else {
          const err = await res.json().catch(() => ({}))
          toast.error(err.message || 'Failed to load milestones')
        }
        return
      }
      const d = await res.json()
      setMilestones(workspaceId, d.milestones || [])
    } catch (err) {
      console.error(err)
      toast.error('Connection error')
    } finally {
      setLoading(false)
    }
  }, [workspaceId, setMilestones])

  // 1. Fetch milestones
  useEffect(() => {
    fetchMilestones()
  }, [fetchMilestones])

  // 2. Real-time subscription
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`workspace-milestones-${workspaceId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'workspace_milestones',
          filter: `workspace_id=eq.${workspaceId}`
        },
        async (payload) => {
          if (payload.eventType === 'INSERT') {
            const { data } = await supabase
              .from('workspace_milestones')
              .select(`
                *,
                created_by_user:users!created_by (id, full_name, avatar_url),
                signed_off_by_user:users!signed_off_by (id, full_name, avatar_url)
              `)
              .eq('id', payload.new.id)
              .single()
            if (data) addMilestone(workspaceId, data as any)
          } else if (payload.eventType === 'UPDATE') {
            const { data } = await supabase
              .from('workspace_milestones')
              .select(`
                *,
                created_by_user:users!created_by (id, full_name, avatar_url),
                signed_off_by_user:users!signed_off_by (id, full_name, avatar_url)
              `)
              .eq('id', payload.new.id)
              .single()
            if (data) updateMilestone(workspaceId, payload.new.id, data as any)
          } else if (payload.eventType === 'DELETE') {
            removeMilestone(workspaceId, payload.old.id)
          }
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [workspaceId, addMilestone, updateMilestone, removeMilestone])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    setActionLoading('creating')
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle, description: newDesc })
      })
      if (res.ok) {
        setIsAdding(false)
        setNewTitle('')
        setNewDesc('')
        await fetchMilestones()
        toast.success('Milestone created!')
      } else {
        const errorData = await res.json()
        toast.error(errorData.message || 'Failed to create milestone')
      }
    } catch (err) {
      console.error(err)
      toast.error('An unexpected error occurred')
    } finally {
      setActionLoading(null)
    }
  }

  const toggleStatus = async (m: Milestone) => {
    if (!isOwnerOrLead) return
    setActionLoading(m.id)
    try {
      const newStatus = m.status === 'pending' ? 'completed' : 'pending'
      await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      })
    } catch (err) {
      console.error(err)
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (id: string) => {
    if (myRole !== 'owner' && myRole !== 'admin') return
    if (!confirm('Delete this milestone?')) return
    setActionLoading(id)
    try {
      await fetch(`/api/workspaces/${workspaceId}/milestones/${id}`, { method: 'DELETE' })
    } catch (err) {
      console.error(err)
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#080808]">
      {/* Header */}
      <div className="px-8 py-6 border-b border-white/5 bg-white/[0.01]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <Target className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white font-lexend tracking-tight">Milestones</h2>
              <p className="text-[11px] text-white/40 font-lexend">Track key progress points for {workspaceName}</p>
            </div>
          </div>
          <div className="text-[11px] font-bold text-white/20 font-mona uppercase tracking-widest bg-white/5 px-3 py-1.5 rounded-lg border border-white/5">
            {currentMilestones.filter(m => m.status === 'completed').length} / {currentMilestones.length} Done
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
        <div className="max-w-4xl mx-auto space-y-8">
          
          {/* Add Milestone Section */}
          {isOwnerOrLead && (
            <div className="animate-in fade-in slide-in-from-top-4 duration-500">
              {!isAdding ? (
                <button 
                  onClick={() => setIsAdding(true)}
                  className="w-full py-6 rounded-3xl border-2 border-dashed border-white/5 hover:border-emerald-500/30 hover:bg-emerald-500/[0.02] flex items-center justify-center gap-3 text-white/30 hover:text-emerald-400 transition-all duration-500 group"
                >
                  <Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  <span className="text-[13px] font-bold font-lexend">Define New Milestone</span>
                </button>
              ) : (
                <form onSubmit={handleCreate} className="p-8 rounded-3xl bg-[#0D0D0F] border border-white/10 shadow-2xl space-y-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-white/30 uppercase tracking-widest font-mona ml-1">Milestone Title</label>
                    <input 
                      autoFocus
                      required
                      placeholder="e.g. Beta Launch Phase"
                      className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-[13px] font-mona text-white placeholder-white/10 focus:outline-none focus:border-emerald-500/50 transition-all"
                      value={newTitle}
                      onChange={e => setNewTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-white/30 uppercase tracking-widest font-mona ml-1">Description (Optional)</label>
                    <textarea 
                      placeholder="What needs to be achieved?"
                      className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-[13px] font-mona text-white placeholder-white/10 focus:outline-none focus:border-emerald-500/50 transition-all min-h-[120px] resize-none"
                      value={newDesc}
                      onChange={e => setNewDesc(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button 
                      type="submit"
                      disabled={actionLoading === 'creating' || !newTitle.trim()}
                      className="px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-[14px] font-bold text-white font-lexend transition-all shadow-lg shadow-emerald-600/20"
                    >
                      {actionLoading === 'creating' ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Create Milestone'}
                    </button>
                    <button 
                      type="button"
                      onClick={() => setIsAdding(false)}
                      className="px-8 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-[14px] font-bold text-white/60 font-lexend transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* List */}
          <div className="space-y-4">
            {loading && (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
                <p className="text-white/20 font-mona text-sm animate-pulse">Syncing milestones...</p>
              </div>
            )}

            {!loading && currentMilestones.length === 0 && !isAdding && (
              <div className="py-32 text-center space-y-6 bg-white/[0.01] rounded-3xl border border-white/5 border-dashed">
                <div className="w-20 h-20 rounded-full bg-emerald-500/5 flex items-center justify-center mx-auto">
                  <Target className="w-10 h-10 text-emerald-500/20" />
                </div>
                <div className="space-y-2">
                  <p className="text-white/60 font-lexend text-lg font-bold">No Milestones Yet</p>
                  <p className="text-white/20 font-mona text-sm max-w-xs mx-auto">Start by defining your first major project goal to track progress.</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4">
              {currentMilestones.map((m) => {
                const isCompleted = m.status === 'completed'
                const isLoading = actionLoading === m.id
                
                return (
                  <div 
                    key={m.id}
                    className={cn(
                      "group p-6 rounded-3xl border transition-all duration-500 relative overflow-hidden",
                      isCompleted 
                        ? "bg-emerald-500/[0.02] border-emerald-500/20 shadow-[inset_0_0_40px_rgba(16,185,129,0.03)]" 
                        : "bg-white/[0.01] border-white/5 hover:border-white/10 hover:bg-white/[0.02]"
                    )}
                  >
                    <div className="flex items-start gap-5 relative z-10">
                      {/* Status Toggle */}
                      <button 
                        disabled={!isOwnerOrLead || isLoading}
                        onClick={() => toggleStatus(m)}
                        className={cn(
                          "mt-1.5 shrink-0 transition-all duration-300",
                          isOwnerOrLead ? "hover:scale-110 cursor-pointer" : "cursor-default opacity-40"
                        )}
                      >
                        {isCompleted ? (
                          <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30">
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          </div>
                        ) : (
                          <div className="w-7 h-7 rounded-full border-2 border-white/10 group-hover:border-white/30 flex items-center justify-center">
                            <Circle className="w-4 h-4 text-transparent group-hover:text-white/10" />
                          </div>
                        )}
                      </button>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-4 mb-2">
                          <h4 className={cn(
                            "text-[15px] font-bold font-lexend transition-all duration-500",
                            isCompleted ? "text-emerald-400/60 line-through" : "text-white/90"
                          )}>
                            {m.title}
                          </h4>
                          
                          {(myRole === 'owner' || myRole === 'admin') && (
                            <button 
                              onClick={() => handleDelete(m.id)}
                              disabled={isLoading}
                              className="p-2.5 rounded-xl bg-white/0 hover:bg-red-500/10 text-white/0 group-hover:text-white/10 hover:text-red-500 transition-all"
                            >
                              <Trash2 className="w-4.5 h-4.5" />
                            </button>
                          )}
                        </div>

                        {m.description && (
                          <p className={cn(
                            "text-[12px] font-mona leading-relaxed mb-5",
                            isCompleted ? "text-emerald-400/20" : "text-white/40"
                          )}>
                            {m.description}
                          </p>
                        )}

                        {/* Footer Info */}
                        <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-white/[0.03]">
                          <div className="flex items-center gap-2 text-[10px] text-white/20 font-bold uppercase tracking-widest font-jetbrains">
                            <Calendar className="w-3.5 h-3.5" />
                            {new Date(m.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </div>
                          {m.created_by_user && (
                            <div className="flex items-center gap-2 text-[10px] text-white/20 font-bold uppercase tracking-widest font-jetbrains">
                              <User className="w-3.5 h-3.5" />
                              By {m.created_by_user.full_name?.split(' ')[0] || 'User'}
                            </div>
                          )}
                          {isCompleted && m.signed_off_by_user && (
                            <div className="flex items-center gap-2 text-[10px] text-emerald-400/40 font-bold uppercase tracking-widest font-jetbrains">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Signed: {m.signed_off_by_user.full_name?.split(' ')[0] || 'User'}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
