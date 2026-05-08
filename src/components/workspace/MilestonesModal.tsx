'use client'

import React, { useEffect, useState } from 'react'
import {
  X,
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
import type { Milestone } from '@/types'

interface MilestonesModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
  workspaceName: string
  myRole: string
}

export function MilestonesModal({ isOpen, onClose, workspaceId, workspaceName, myRole }: MilestonesModalProps) {
  const { milestones, setMilestones, addMilestone, updateMilestone, removeMilestone } = useTeamStore()
  const [loading, setLoading] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const isOwnerOrLead = ['owner', 'admin', 'lead'].includes(myRole)
  const currentMilestones = milestones[workspaceId] || []

  // 1. Fetch milestones
  useEffect(() => {
    if (!isOpen) return
    setLoading(true)
    fetch(`/api/workspaces/${workspaceId}/milestones`)
      .then(r => r.json())
      .then(d => setMilestones(workspaceId, d.milestones))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [isOpen, workspaceId, setMilestones])

  // 2. Real-time subscription
  useEffect(() => {
    if (!isOpen) return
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
            // Fetch the full record with user info
            const { data } = await supabase
              .from('workspace_milestones')
              .select(`
                *,
                created_by_user:users!workspace_milestones_created_by_fkey (id, full_name, avatar_url),
                signed_off_by_user:users!workspace_milestones_signed_off_by_fkey (id, full_name, avatar_url)
              `)
              .eq('id', payload.new.id)
              .single()
            if (data) addMilestone(workspaceId, data as any)
          } else if (payload.eventType === 'UPDATE') {
            const { data } = await supabase
              .from('workspace_milestones')
              .select(`
                *,
                created_by_user:users!workspace_milestones_created_by_fkey (id, full_name, avatar_url),
                signed_off_by_user:users!workspace_milestones_signed_off_by_fkey (id, full_name, avatar_url)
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
  }, [isOpen, workspaceId, addMilestone, updateMilestone, removeMilestone])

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
      }
    } catch (err) {
      console.error(err)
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

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="relative w-full max-w-2xl bg-[#0d0d0f]/90 border border-white/10 rounded-3xl shadow-[0_0_80px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col animate-in zoom-in-95 duration-300"
        style={{ maxHeight: '85vh' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 border-b border-white/5 bg-white/[0.02] shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.1)]">
              <Target className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white font-mona tracking-tight">Workspace Milestones</h2>
              <p className="text-[12px] text-white/40 font-mona">{workspaceName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-all duration-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-8 space-y-8">
          
          {/* Add Milestone Button / Form */}
          {isOwnerOrLead && !isAdding && (
            <button 
              onClick={() => setIsAdding(true)}
              className="w-full py-4 rounded-2xl border-2 border-dashed border-white/5 hover:border-white/20 hover:bg-white/[0.02] flex items-center justify-center gap-3 text-white/40 hover:text-white transition-all duration-300 group"
            >
              <Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
              <span className="text-[14px] font-bold font-mona">Add New Milestone</span>
            </button>
          )}

          {isAdding && (
            <form onSubmit={handleCreate} className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4 animate-in slide-in-from-top-4 duration-300">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-white/30 uppercase tracking-widest font-mona ml-1">Milestone Title</label>
                <input 
                  autoFocus
                  required
                  placeholder="e.g. Design System V1 Completed"
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-[14px] font-mona text-white placeholder-white/20 focus:outline-none focus:border-emerald-500/50 transition-all"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-white/30 uppercase tracking-widest font-mona ml-1">Description (Optional)</label>
                <textarea 
                  placeholder="Additional details about this milestone..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-[14px] font-mona text-white placeholder-white/20 focus:outline-none focus:border-emerald-500/50 transition-all min-h-[100px]"
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button 
                  type="submit"
                  disabled={actionLoading === 'creating' || !newTitle.trim()}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-[13px] font-bold text-white font-mona transition-all shadow-[0_0_20px_rgba(16,185,129,0.2)]"
                >
                  {actionLoading === 'creating' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Milestone'}
                </button>
                <button 
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-6 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-[13px] font-bold text-white/60 font-mona transition-all"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* List */}
          <div className="space-y-4">
            {loading && (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-emerald-500/40 animate-spin" />
              </div>
            )}

            {!loading && currentMilestones.length === 0 && !isAdding && (
              <div className="py-20 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto opacity-20">
                  <Target className="w-8 h-8 text-white" />
                </div>
                <p className="text-white/30 font-mona text-[14px]">No milestones defined for this workspace yet.</p>
              </div>
            )}

            {currentMilestones.map((m) => {
              const isCompleted = m.status === 'completed'
              const isLoading = actionLoading === m.id
              
              return (
                <div 
                  key={m.id}
                  className={cn(
                    "group p-5 rounded-2xl border transition-all duration-500 relative overflow-hidden",
                    isCompleted 
                      ? "bg-emerald-500/[0.03] border-emerald-500/20 shadow-[inset_0_0_30px_rgba(16,185,129,0.05)]" 
                      : "bg-white/[0.02] border-white/5 hover:border-white/10"
                  )}
                >
                  <div className="flex items-start gap-4 relative z-10">
                    {/* Status Toggle */}
                    <button 
                      disabled={!isOwnerOrLead || isLoading}
                      onClick={() => toggleStatus(m)}
                      className={cn(
                        "mt-1 shrink-0 transition-all duration-300",
                        isOwnerOrLead ? "hover:scale-110 cursor-pointer" : "cursor-default opacity-60"
                      )}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                      ) : (
                        <Circle className="w-6 h-6 text-white/20 group-hover:text-white/40" />
                      )}
                    </button>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-4 mb-1">
                        <h4 className={cn(
                          "text-[15px] font-bold font-mona transition-all duration-500 truncate",
                          isCompleted ? "text-emerald-400/80 line-through" : "text-white"
                        )}>
                          {m.title}
                        </h4>
                        
                        {/* Authority Actions */}
                        {(myRole === 'owner' || myRole === 'admin') && (
                          <button 
                            onClick={() => handleDelete(m.id)}
                            disabled={isLoading}
                            className="p-2 rounded-lg bg-white/0 hover:bg-red-500/10 text-white/0 group-hover:text-red-500/40 hover:text-red-500 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {m.description && (
                        <p className={cn(
                          "text-[13px] font-mona leading-relaxed mb-4",
                          isCompleted ? "text-emerald-400/30" : "text-white/40"
                        )}>
                          {m.description}
                        </p>
                      )}

                      {/* Footer Info */}
                      <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-white/[0.03]">
                        <div className="flex items-center gap-1.5 text-[10px] text-white/20 font-bold uppercase tracking-widest font-mona">
                          <Calendar className="w-3 h-3" />
                          {new Date(m.created_at).toLocaleDateString()}
                        </div>
                        {m.created_by_user && (
                          <div className="flex items-center gap-1.5 text-[10px] text-white/20 font-bold uppercase tracking-widest font-mona">
                            <User className="w-3 h-3" />
                            By {m.created_by_user.full_name}
                          </div>
                        )}
                        {isCompleted && m.signed_off_by_user && (
                          <div className="flex items-center gap-1.5 text-[10px] text-emerald-400/40 font-bold uppercase tracking-widest font-mona">
                            <CheckCircle2 className="w-3 h-3" />
                            Verified by {m.signed_off_by_user.full_name}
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

        {/* Footer */}
        <div className="px-8 py-5 border-t border-white/5 bg-white/[0.01] flex items-center justify-between shrink-0">
          <div className="text-[11px] font-bold text-white/20 font-mona uppercase tracking-widest">
            {currentMilestones.filter(m => m.status === 'completed').length} / {currentMilestones.length} Completed
          </div>
          <p className="text-[11px] text-white/20 font-mona italic">
            * Only owners and leads can manage milestones.
          </p>
        </div>
      </div>
    </div>
  )
}

