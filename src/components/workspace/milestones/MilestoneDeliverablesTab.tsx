'use client'

import React, { useState } from 'react'
import { CheckCircle2, Circle, Plus, ChevronDown, ChevronRight, Loader2, Link2, X, Search, Trash2 } from 'lucide-react'
import type { Milestone } from '@/types/milestone.types'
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
  completed:   <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0" />,
  in_progress: <Circle className="w-5 h-5 text-[#60A5FA] shrink-0" />,
  pending:     <Circle className="w-5 h-5 text-white/20 shrink-0" />,
  cancelled:   <Circle className="w-5 h-5 text-white/10 shrink-0" />,
}

export function MilestoneDeliverablesTab({ milestone: m, workspaceId, myRole, onRefresh }: MilestoneDeliverablesTabProps) {
  const deliverables = m.milestone_deliverables ?? []
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [addName, setAddName] = useState('')
  const [addDesc, setAddDesc] = useState('')
  const [addDate, setAddDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [linkingDeliverable, setLinkingDeliverable] = useState<string | null>(null)
  const [workspaceTasks, setWorkspaceTasks] = useState<any[]>([])
  const [taskSearch, setTaskSearch] = useState('')
  const [linkingTask, setLinkingTask] = useState<string | null>(null)

  const canEdit = myRole === 'owner' || myRole === 'admin'

  const fetchTasks = async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tasks`)
      if (res.ok) {
        const data = await res.json()
        setWorkspaceTasks(Array.isArray(data) ? data : (data.tasks ?? []))
      }
    } catch {}
  }

  const handleLinkTask = async (deliverableId: string, taskId: string) => {
    setLinkingTask(taskId)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/deliverables`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linkTask: true, deliverableId, taskId }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error ?? 'Failed to link task')
      }
      toast.success('Task linked!')
      setLinkingDeliverable(null)
      onRefresh()
    } catch (e: any) {
      toast.error(e?.message ?? 'Failed to link task')
    } finally {
      setLinkingTask(null)
    }
  }

  const handleUnlinkTask = async (deliverableId: string, taskId: string) => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/deliverables`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unlinkTask: true, deliverableId, taskId }),
      })
      if (!res.ok) throw new Error()
      toast.success('Task unlinked')
      onRefresh()
    } catch {
      toast.error('Failed to unlink task')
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
      if (!res.ok) throw new Error()
      toast.success('Deliverable added')
      setAddName(''); setAddDesc(''); setAddDate(''); setShowAddForm(false)
      onRefresh()
    } catch {
      toast.error('Failed to add deliverable')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (deliverableId: string, currentStatus: string, tasks: any[]) => {
    if (!canEdit) return
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed'
    
    if (newStatus === 'completed' && tasks.length > 0) {
      const allDone = tasks.every(t => t.task?.status === 'done')
      if (!allDone) {
        toast.error('Cannot mark complete: linked tasks are not all done')
        return
      }
    }

    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/deliverables`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliverableId, status: newStatus }),
      })
      if (!res.ok) throw new Error()
      toast.success(newStatus === 'completed' ? 'Marked complete' : 'Marked pending')
      onRefresh()
    } catch {
      toast.error('Failed to update status')
    }
  }

  const completed = deliverables.filter(d => d.status === 'completed').length
  const filteredTasks = workspaceTasks.filter(t => !taskSearch || t.title?.toLowerCase().includes(taskSearch.toLowerCase()))

  return (
    <div className="p-5 space-y-4 overflow-y-auto h-full font-[Manrope,sans-serif] relative">
      {linkingDeliverable && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setLinkingDeliverable(null)} />
          <div className="relative w-full max-w-md bg-[#111] border border-white/10 rounded-md shadow-2xl flex flex-col max-h-[70vh]">
            <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
              <p className="text-[14px] font-bold text-white">Link a Task</p>
              <button onClick={() => setLinkingDeliverable(null)} className="text-white/30 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-3 border-b border-white/[0.06]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
                <input autoFocus value={taskSearch} onChange={e => setTaskSearch(e.target.value)} placeholder="Search tasks..."
                  className="w-full pl-9 pr-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-sm text-[13px] text-white placeholder-white/30 outline-none" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredTasks.length === 0
                ? <p className="text-center text-[12px] text-white/30 py-8">No tasks found</p>
                : filteredTasks.map(t => {
                  const tid = t.task_id ?? t.id
                  // Check if already linked to the deliverable being linked
                  const currentDeliverable = deliverables.find(d => d.id === linkingDeliverable)
                  const alreadyLinked = (currentDeliverable as any)?.milestone_task_links?.some(
                    (link: any) => link.task_id === tid
                  )
                  return (
                    <button key={tid}
                      onClick={() => !alreadyLinked && handleLinkTask(linkingDeliverable!, tid)}
                      disabled={linkingTask === tid || alreadyLinked}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-left transition-colors ${
                        alreadyLinked ? 'opacity-50 cursor-not-allowed' : 'hover:bg-white/[0.05]'
                      }`}>
                      <div className={`w-2 h-2 rounded-full shrink-0 ${t.status === 'done' ? 'bg-[#22C55E]' : t.status === 'in_progress' ? 'bg-[#60A5FA]' : 'bg-white/20'}`} />
                      <span className="text-[13px] text-white flex-1 truncate">{t.title}</span>
                      {alreadyLinked && <span className="text-[10px] text-[#22C55E] font-semibold">Linked ✓</span>}
                      {linkingTask === tid && <Loader2 className="w-3.5 h-3.5 animate-spin text-white/40" />}
                    </button>
                  )
                })}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <p className="text-[14px] font-bold text-white">{completed}/{deliverables.length} Completed</p>
          <p className="text-[11px] text-white/30">Required outcomes for milestone completion</p>
        </div>
        {canEdit && (
          <button onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#7B2FFF]/10 border border-[#7B2FFF]/30 text-[#a78bfa] text-[12px] font-bold hover:bg-[#7B2FFF]/20 transition-colors">
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        )}
      </div>

      {deliverables.length > 0 && (
        <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
          <div className="h-full bg-[#7B2FFF] rounded-full transition-all" style={{ width: `${Math.round((completed / deliverables.length) * 100)}%` }} />
        </div>
      )}

      {showAddForm && (
        <form onSubmit={handleAdd} className="p-4 rounded-sm bg-[#7B2FFF]/[0.05] border border-[#7B2FFF]/20 space-y-3">
          <input autoFocus value={addName} onChange={e => setAddName(e.target.value)} placeholder="Deliverable name *"
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-sm px-3 py-2 text-[13px] text-white placeholder-white/20 outline-none focus:border-[#7B2FFF]/50" />
          <input value={addDesc} onChange={e => setAddDesc(e.target.value)} placeholder="Description (optional)"
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-sm px-3 py-2 text-[13px] text-white placeholder-white/20 outline-none focus:border-[#7B2FFF]/50" />
          <input type="date" value={addDate} onChange={e => setAddDate(e.target.value)}
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-sm px-3 py-2 text-[13px] text-white/70 outline-none focus:border-[#7B2FFF]/50" />
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="flex-1 py-2 rounded-sm bg-[#7B2FFF] text-white text-[13px] font-bold hover:bg-[#6920e0] disabled:opacity-50 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Add Deliverable
            </button>
            <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 rounded-sm border border-white/10 text-white/50 text-[13px] hover:text-white transition-colors">Cancel</button>
          </div>
        </form>
      )}

      <div className="space-y-2">
        {deliverables.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <CheckCircle2 className="w-8 h-8 text-white/10 mb-3" />
            <p className="text-[13px] text-white/30">No deliverables yet</p>
            <p className="text-[11px] text-white/20 mt-1">Add the outcomes required for this milestone</p>
          </div>
        ) : deliverables.map(d => {
          const tasks = (d as any).milestone_task_links ?? []
          const completedTasks = tasks.filter((t: any) => t.task?.status === 'done').length
          const isExpanded = expanded === d.id
          return (
            <div key={d.id} className={`rounded-sm border transition-all ${d.status === 'completed' ? 'border-[#22C55E]/20 bg-[#22C55E]/[0.03]' : 'border-white/[0.06] bg-white/[0.02]'}`}>
              <div className="flex items-center gap-3 p-3">
                <button 
                  onClick={() => handleToggleStatus(d.id, d.status, tasks)}
                  disabled={!canEdit}
                  className={`shrink-0 ${canEdit ? 'cursor-pointer hover:scale-110 transition-transform' : 'cursor-default'}`} 
                  title={canEdit ? "Click to toggle status" : "Status"}
                >
                  {STATUS_ICON[d.status]}
                </button>
                <div className="flex-1 min-w-0">
                  <p className={`text-[13px] font-bold ${d.status === 'completed' ? 'text-white/40 line-through' : 'text-white'}`}>{d.name}</p>
                  <div className="flex items-center gap-3 mt-0.5">
                    {(d as any).owner && <span className="text-[11px] text-white/30">{(d as any).owner.full_name}</span>}
                    {d.target_date && <span className="text-[11px] text-white/30">{formatDate(d.target_date)}</span>}
                    {tasks.length > 0 && <span className="text-[11px] text-white/30">{completedTasks}/{tasks.length} tasks</span>}
                  </div>
                </div>
                <button onClick={() => { setLinkingDeliverable(d.id); fetchTasks(); setTaskSearch('') }}
                  className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-sm border border-white/10 text-white/40 hover:text-[#60A5FA] hover:border-[#60A5FA]/30 transition-colors text-[10px] font-bold">
                  <Link2 className="w-3 h-3" /> Link Task
                </button>
                {tasks.length > 0 && (
                  <button onClick={() => setExpanded(isExpanded ? null : d.id)} className="p-1 text-white/30 hover:text-white/60 transition-colors">
                    {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                )}
              </div>
              {isExpanded && tasks.length > 0 && (
                <div className="px-4 pb-3 border-t border-white/[0.04] pt-3 space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-white/20 mb-1">Connected Tasks</p>
                  {tasks.map((t: any) => (
                    <div key={t.id} className="flex items-center gap-2 py-1 group/task">
                      {t.task?.status === 'done'
                        ? <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                        : <Circle className="w-3.5 h-3.5 text-white/20 shrink-0" />}
                      <span className={`text-[12px] flex-1 min-w-0 truncate ${
                        t.task?.status === 'done' ? 'text-white/30 line-through' : 'text-white/60'
                      }`}>{t.task?.title ?? t.task_id}</span>
                      {canEdit && (
                        <button
                          onClick={() => handleUnlinkTask(d.id, t.task_id ?? t.id)}
                          title="Unlink task"
                          className="opacity-0 group-hover/task:opacity-100 transition-opacity shrink-0 p-0.5 text-white/20 hover:text-[#EF4444] rounded"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
