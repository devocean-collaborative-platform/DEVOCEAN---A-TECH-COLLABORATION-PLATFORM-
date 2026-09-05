'use client'

import React, { useState } from 'react'
import { CheckCircle2, Circle, Plus, ChevronDown, ChevronRight, User, Calendar, ExternalLink, Loader2 } from 'lucide-react'
import type { Milestone, MilestoneDeliverable } from '@/types/milestone.types'
import toast from 'react-hot-toast'

interface MilestoneDeliverablesTabProps {
  milestone: Milestone
  workspaceId: string
  myRole: string
  onRefresh: () => void
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const STATUS_ICON: Record<string, React.ReactNode> = {
  completed: <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0" />,
  in_progress: <Circle className="w-5 h-5 text-[#60A5FA] shrink-0" />,
  pending: <Circle className="w-5 h-5 text-white/20 shrink-0" />,
  cancelled: <Circle className="w-5 h-5 text-white/10 shrink-0" />,
}

const STATUS_OPTIONS = ['pending', 'in_progress', 'completed', 'cancelled'] as const

export function MilestoneDeliverablesTab({ milestone: m, workspaceId, myRole, onRefresh }: MilestoneDeliverablesTabProps) {
  const deliverables = m.milestone_deliverables ?? []
  const [expanded, setExpanded] = useState<string | null>(null)
  const [updating, setUpdating] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [addName, setAddName] = useState('')
  const [addDesc, setAddDesc] = useState('')
  const [addDate, setAddDate] = useState('')
  const [saving, setSaving] = useState(false)

  const canEdit = myRole === 'owner' || myRole === 'admin'

  const handleStatusChange = async (deliverableId: string, newStatus: string) => {
    setUpdating(deliverableId)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/deliverables`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliverableId, status: newStatus }),
      })
      if (!res.ok) throw new Error('Failed to update')
      toast.success('Deliverable updated')
      onRefresh()
    } catch {
      toast.error('Failed to update deliverable')
    } finally {
      setUpdating(null)
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addName.trim()) return
    setSaving(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/deliverables`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: addName, description: addDesc, target_date: addDate || null }),
      })
      if (!res.ok) throw new Error('Failed')
      toast.success('Deliverable added')
      setAddName(''); setAddDesc(''); setAddDate(''); setShowAddForm(false)
      onRefresh()
    } catch {
      toast.error('Failed to add deliverable')
    } finally {
      setSaving(false)
    }
  }

  const completed = deliverables.filter(d => d.status === 'completed').length

  return (
    <div className="p-5 space-y-4 overflow-y-auto h-full">
      {/* Summary */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[14px] font-lexend font-bold text-white">
            {completed}/{deliverables.length} Completed
          </p>
          <p className="text-[11px] font-mona text-white/30">Required outcomes for milestone completion</p>
        </div>
        {canEdit && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7B2FFF]/10 border border-[#7B2FFF]/30 text-[#a78bfa] text-[12px] font-lexend font-semibold hover:bg-[#7B2FFF]/20 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        )}
      </div>

      {/* Progress bar */}
      {deliverables.length > 0 && (
        <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#7B2FFF] rounded-full transition-all"
            style={{ width: `${Math.round((completed / deliverables.length) * 100)}%` }}
          />
        </div>
      )}

      {/* Add form */}
      {showAddForm && (
        <form onSubmit={handleAdd} className="p-4 rounded-xl bg-[#7B2FFF]/[0.05] border border-[#7B2FFF]/20 space-y-3">
          <input
            autoFocus
            value={addName}
            onChange={e => setAddName(e.target.value)}
            placeholder="Deliverable name *"
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-[13px] font-mona text-white placeholder-white/20 outline-none focus:border-[#7B2FFF]/50"
          />
          <input
            value={addDesc}
            onChange={e => setAddDesc(e.target.value)}
            placeholder="Description (optional)"
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-[13px] font-mona text-white placeholder-white/20 outline-none focus:border-[#7B2FFF]/50"
          />
          <input
            type="date"
            value={addDate}
            onChange={e => setAddDate(e.target.value)}
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-[13px] font-mona text-white/70 outline-none focus:border-[#7B2FFF]/50"
          />
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="flex-1 py-2 rounded-lg bg-[#7B2FFF] text-white text-[13px] font-lexend font-semibold hover:bg-[#6920e0] transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Add Deliverable
            </button>
            <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 rounded-lg border border-white/10 text-white/50 text-[13px] font-lexend hover:text-white transition-colors">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Deliverable list */}
      <div className="space-y-2">
        {deliverables.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-10 h-10 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-3">
              <CheckCircle2 className="w-5 h-5 text-white/20" />
            </div>
            <p className="text-[13px] font-mona text-white/30">No deliverables yet</p>
            <p className="text-[11px] font-mona text-white/20 mt-1">Add the outcomes required for this milestone</p>
          </div>
        ) : (
          deliverables.map(d => {
            const tasks = d.milestone_task_links ?? []
            const completedTasks = tasks.filter(t => t.task?.status === 'done').length
            const isExpanded = expanded === d.id

            return (
              <div key={d.id} className={`rounded-xl border transition-all ${d.status === 'completed' ? 'border-[#22C55E]/20 bg-[#22C55E]/[0.03]' : 'border-white/[0.06] bg-white/[0.02]'}`}>
                <div className="flex items-center gap-3 p-3">
                  {/* Status toggle */}
                  {canEdit && updating !== d.id ? (
                    <select
                      value={d.status}
                      onChange={e => handleStatusChange(d.id, e.target.value)}
                      className="w-0 h-0 opacity-0 absolute"
                      id={`del-status-${d.id}`}
                    />
                  ) : null}
                  <button
                    onClick={() => canEdit && handleStatusChange(d.id, d.status === 'completed' ? 'in_progress' : 'completed')}
                    disabled={!canEdit || updating === d.id}
                    className="shrink-0 disabled:cursor-default"
                  >
                    {updating === d.id ? <Loader2 className="w-5 h-5 animate-spin text-white/30" /> : STATUS_ICON[d.status]}
                  </button>

                  <div className="flex-1 min-w-0">
                    <p className={`text-[13px] font-lexend font-semibold ${d.status === 'completed' ? 'text-white/40 line-through' : 'text-white'}`}>
                      {d.name}
                    </p>
                    <div className="flex items-center gap-3 mt-0.5">
                      {d.owner && (
                        <span className="text-[11px] font-mona text-white/30">{d.owner.full_name}</span>
                      )}
                      {d.target_date && (
                        <span className="text-[11px] font-mona text-white/30">{formatDate(d.target_date)}</span>
                      )}
                      {tasks.length > 0 && (
                        <span className="text-[11px] font-mona text-white/30">{completedTasks}/{tasks.length} tasks</span>
                      )}
                    </div>
                  </div>

                  {(d.description || tasks.length > 0) && (
                    <button onClick={() => setExpanded(isExpanded ? null : d.id)} className="p-1 text-white/30 hover:text-white/60 transition-colors">
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div className="px-4 pb-3 space-y-2 border-t border-white/[0.04] pt-3">
                    {d.description && <p className="text-[12px] font-mona text-white/40">{d.description}</p>}
                    {tasks.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-lexend uppercase tracking-wider text-white/20">Connected Tasks</p>
                        {tasks.map(t => (
                          <div key={t.id} className="flex items-center gap-2 py-1">
                            {t.task?.status === 'done'
                              ? <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                              : <Circle className="w-3.5 h-3.5 text-white/20 shrink-0" />
                            }
                            <span className={`text-[12px] font-mona ${t.task?.status === 'done' ? 'text-white/30 line-through' : 'text-white/60'}`}>
                              {t.task?.title ?? t.task_id}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
