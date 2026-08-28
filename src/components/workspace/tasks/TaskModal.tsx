'use client'

import React, { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  X, 
  Calendar, 
  User, 
  Flag, 
  CheckSquare, 
  Square,
  MessageSquare,
  Tag,
  Clock,
  Trash2,
  Edit3,
  Send,
  ChevronDown,
  Plus,
  AlertCircle,
  Eye,
  UserCheck,
  Github
} from 'lucide-react'
import type { WorkspaceTask, TaskPriority, TaskStatus } from '@/types/task.types'
import { useTeamStore } from '@/store/useTeamStore'
import { useTaskStore } from '@/store/useTaskStore'

interface TaskModalProps {
  task: WorkspaceTask
  workspaceId: string
  currentUserId: string
  currentUserRole: 'owner' | 'admin' | 'member' | 'observer'
  teamKey: CryptoKey | null
  onClose: () => void
  onUpdate: (taskId: string, updates: Partial<WorkspaceTask>) => Promise<void>
  onDelete: (taskId: string) => Promise<void>
  onCreateSubtask: (title: string) => Promise<void>
}

const PRIORITY_OPTIONS: { value: TaskPriority; label: string; color: string }[] = [
  { value: 'low', label: 'Low', color: 'text-emerald-400' },
  { value: 'medium', label: 'Medium', color: 'text-blue-400' },
  { value: 'high', label: 'High', color: 'text-orange-400' },
  { value: 'urgent', label: 'Urgent', color: 'text-red-400' },
]

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
]

type InternalState = 'normal' | 'blocked' | 'waiting_member' | 'waiting_client' | 'pending_review'

const INTERNAL_STATE_OPTIONS: { value: InternalState; label: string; icon: any; color: string }[] = [
  { value: 'normal', label: 'In Progress (Normal)', icon: CheckSquare, color: 'text-white/70' },
  { value: 'blocked', label: 'Blocked', icon: AlertCircle, color: 'text-red-400' },
  { value: 'waiting_member', label: 'Waiting Member', icon: UserCheck, color: 'text-amber-400' },
  { value: 'waiting_client', label: 'Waiting Client', icon: Clock, color: 'text-purple-400' },
  { value: 'pending_review', label: 'Pending Review', icon: Eye, color: 'text-blue-400' },
]

export const TaskModal: React.FC<TaskModalProps> = ({
  task,
  workspaceId,
  currentUserId,
  currentUserRole,
  teamKey,
  onClose,
  onUpdate,
  onDelete,
  onCreateSubtask,
}) => {
  const isAuthority = currentUserRole === 'owner' || currentUserRole === 'admin'
  const isCreator = task.created_by === currentUserId
  const canDelete = isAuthority || isCreator
  const isAssigned = (task.assignee_ids || []).includes(currentUserId)
  const canEdit = isAuthority || isAssigned
  const members = useTeamStore(s => s.members[workspaceId] || [])
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleInput, setTitleInput] = useState(task.title)
  const [descInput, setDescInput] = useState(task.decryptedDescription || '')
  const [editingDesc, setEditingDesc] = useState(false)
  const [saving, setSaving] = useState(false)
  const [newSubtask, setNewSubtask] = useState('')
  const [isAddingSubtask, setIsAddingSubtask] = useState(false)
  const [detailsWidth, setDetailsWidth] = useState(320)
  const [isCompactViewport, setIsCompactViewport] = useState(false)
  const resizingRef = useRef(false)

  React.useEffect(() => {
    const updateViewport = () => setIsCompactViewport(window.innerWidth < 1024)
    updateViewport()
    window.addEventListener('resize', updateViewport)
    return () => window.removeEventListener('resize', updateViewport)
  }, [])
  
  // Activities state
  const [activities, setActivities] = useState<any[]>([])
  const [loadingActivities, setLoadingActivities] = useState(true)

  const tasks = useTaskStore(s => s.tasks[workspaceId] || [])
  const subtasks = tasks.filter(t => t.parent_task_id === task.task_id)

  const meta = task.metadata || {}
  const internalState = (meta.internal_state as InternalState) || 'normal'

  // Sync state with props
  React.useEffect(() => {
    setTitleInput(task.title)
    setDescInput(task.decryptedDescription || '')
  }, [task.task_id, task.title, task.decryptedDescription])

  // Fetch activities
  React.useEffect(() => {
    let cancelled = false
    setLoadingActivities(true)
    fetch(`/api/workspaces/${workspaceId}/tasks/${task.task_id}/activities`)
      .then(res => res.json())
      .then(data => {
        if (!cancelled && Array.isArray(data)) {
          setActivities(data)
        }
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoadingActivities(false) })
      
    return () => { cancelled = true }
  }, [workspaceId, task.task_id])

  const handleSaveTitle = async () => {
    if (titleInput.trim() === task.title) { setEditingTitle(false); return }
    setSaving(true)
    await onUpdate(task.task_id, { title: titleInput.trim() })
    setSaving(false)
    setEditingTitle(false)
  }

  const handleSaveDesc = async () => {
    setSaving(true)
    try {
      let encrypted = descInput
      if (descInput && teamKey) {
        const { encryptForWorkspace } = await import('@/lib/encryption')
        encrypted = await encryptForWorkspace(descInput, workspaceId)
      }
      await onUpdate(task.task_id, { 
        description: encrypted,
        decryptedDescription: descInput // Keep plaintext so UI doesn't lose it optimistically
      })
    } finally {
      setSaving(false)
      setEditingDesc(false)
    }
  }

  const handleAddSubtask = async () => {
    if (!newSubtask.trim()) return
    setSaving(true)
    try {
      await onCreateSubtask(newSubtask.trim())
      setNewSubtask('')
      setIsAddingSubtask(false)
    } finally {
      setSaving(false)
    }
  }

  const handleToggleAssignee = async (userId: string) => {
    const current = task.assignee_ids || []
    const updated = current.includes(userId)
      ? current.filter(id => id !== userId)
      : [...current, userId]
    await onUpdate(task.task_id, { assignee_ids: updated })
  }

  const getPriorityBg = (p: TaskPriority) => {
    switch (p) {
      case 'urgent': return 'bg-red-500/20 text-red-400 border-red-500/30'
      case 'high': return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
      case 'medium': return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      default: return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
    }
  }

  const handleMetadataChange = (key: string, value: any) => {
    onUpdate(task.task_id, {
      metadata: { ...meta, [key]: value }
    })
  }

  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth < 1024) return
    resizingRef.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const resizeDetails = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!resizingRef.current) return
    setDetailsWidth(Math.min(520, Math.max(280, window.innerWidth - event.clientX)))
  }

  const stopResize = () => { resizingRef.current = false }

  const renderActivityFeed = (className: string) => (
    <div className={`pt-6 border-t border-white/[0.04] ${className}`}>
      <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-4 block">
        Activity Feed
      </label>
      
      {loadingActivities ? (
        <div className="text-xs font-mona text-white/30 animate-pulse">Loading activity...</div>
      ) : activities.length === 0 ? (
        <div className="text-xs font-mona text-white/30 italic">No recent activity.</div>
      ) : (
        <div className="space-y-4">
          {activities.map(activity => {
            let icon = <CheckSquare className="w-3.5 h-3.5 text-blue-400" />
            let message = ''
            
            if (activity.action === 'moved') {
              message = `moved task from ${activity.from_value} to ${activity.to_value}`
            } else if (activity.action === 'internal_state_change') {
              icon = <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
              message = `changed state from ${activity.from_value} to ${activity.to_value}`
            } else {
              message = activity.action
            }

            return (
              <div key={activity.activity_id} className="flex gap-3 relative">
                <div className="w-6 h-6 rounded-full shrink-0 border border-white/10 bg-[#141414] overflow-hidden flex items-center justify-center relative z-10">
                  {activity.user?.avatar_url ? (
                    <img src={activity.user.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-3 h-3 text-white/40" />
                  )}
                </div>
                
                <div className="flex-1 min-w-0 pt-0.5">
                  <p className="text-[11px] font-mona text-white/60 leading-relaxed">
                    <span className="text-white/90 font-medium">{activity.user?.full_name || 'Someone'}</span>{' '}
                    {message}
                  </p>
                  <span className="text-[9px] font-jetbrains text-white/30">
                    {new Date(activity.timestamp).toLocaleString(undefined, { 
                      month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' 
                    })}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-stretch justify-end"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />

      <motion.div
        initial={{ opacity: 0, x: 64 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 64 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="relative ml-auto flex h-full w-full flex-col overflow-hidden bg-[#080808] shadow-[-24px_0_80px_rgba(0,0,0,0.72)] md:w-[min(1080px,78vw)] md:border-l md:border-white/[0.08]"
      >
        {/* Shiny top border */}
        <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-blue-500/40 to-transparent" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.05] p-6 md:p-8">
          <div className="flex-1 min-w-0">
            {editingTitle && canEdit ? (
              <input
                autoFocus
                value={titleInput}
                onChange={e => setTitleInput(e.target.value)}
                onBlur={handleSaveTitle}
                onKeyDown={e => e.key === 'Enter' && handleSaveTitle()}
                className="w-full bg-white/[0.04] border border-white/[0.1] rounded-xl px-3 py-2 text-white font-lexend font-bold text-xl focus:outline-none focus:border-blue-500/50"
              />
            ) : (
              <h2
                onClick={() => canEdit && setEditingTitle(true)}
                className={`text-xl font-lexend font-bold text-white transition-colors flex items-center gap-2 group ${canEdit ? 'cursor-text hover:text-blue-300' : 'cursor-default'}`}
              >
                {task.title}
                {canEdit && <Edit3 className="w-4 h-4 opacity-0 group-hover:opacity-40 transition-opacity shrink-0" />}
              </h2>
            )}
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              <span className={`px-2 py-0.5 rounded-full border text-[9px] font-jetbrains uppercase tracking-widest font-bold ${getPriorityBg(task.priority)}`}>
                {task.priority}
              </span>
              <span className="text-[10px] font-mona text-white/30">
                Created {new Date(task.created_at).toLocaleDateString()}
              </span>
              {task.github_issue_number && (
                <a
                  href={task.github_issue_url ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[9px] font-mono text-emerald-400/70 bg-emerald-500/5 border border-emerald-500/15 px-2 py-0.5 rounded-full hover:bg-emerald-500/10 hover:text-emerald-400 transition-all"
                >
                  <Github className="w-2.5 h-2.5" />
                  GitHub Issue #{task.github_issue_number}
                </a>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-white/40 hover:text-white hover:border-white/20 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 divide-white/[0.04]">
            
            {/* Left: Main Content */}
            <div className="flex-1 space-y-7 p-6 md:p-8">
              {/* Description */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest">Description</label>
                  {!editingDesc && canEdit && (
                    <button onClick={() => setEditingDesc(true)} className="text-[10px] font-mona text-blue-400/60 hover:text-blue-400 transition-colors">
                      Edit
                    </button>
                  )}
                </div>
                {editingDesc && canEdit ? (
                  <div className="space-y-2">
                    <textarea
                      autoFocus
                      value={descInput}
                      onChange={e => setDescInput(e.target.value)}
                      rows={5}
                      placeholder="Add a description... (supports markdown)"
                      className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl p-3 text-sm font-mona text-white/80 placeholder-white/20 focus:outline-none focus:border-blue-500/40 resize-none"
                    />
                    <div className="flex gap-2">
                      <button onClick={handleSaveDesc} disabled={saving} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-lexend font-bold rounded-lg transition-colors disabled:opacity-50">
                        {saving ? 'Saving…' : 'Save'}
                      </button>
                      <button onClick={() => setEditingDesc(false)} className="px-3 py-1.5 bg-white/[0.04] text-white/50 text-xs font-lexend rounded-lg hover:bg-white/[0.08] transition-colors">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => canEdit && setEditingDesc(true)}
                    className={`min-h-[80px] bg-white/[0.02] border border-white/[0.05] rounded-xl p-3 text-sm font-mona text-white/50 whitespace-pre-wrap break-words transition-colors ${canEdit ? 'cursor-text hover:border-white/10' : 'cursor-default'}`}
                  >
                    {descInput || <span className="text-white/20 italic">No description provided.</span>}
                  </div>
                )}
              </div>

              {/* Subtasks placeholder */}
              <div>
                <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-3 block">
                  Subtasks
                </label>
                <div className="space-y-2">
                  {subtasks.length > 0 ? (
                    subtasks.map(st => (
                      <div key={st.task_id} className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05] group">
                        <button
                          disabled={!canEdit || Boolean(st.status === 'done' && st.metadata?.completed_by_id && st.metadata.completed_by_id !== currentUserId)}
                          onClick={() => onUpdate(st.task_id, { 
                            status: st.status === 'done' ? 'todo' : 'done',
                            metadata: {
                              ...(st.metadata || {}),
                              completed_by_id: st.status === 'done' ? null : currentUserId
                            }
                          })}
                          className="shrink-0 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {st.status === 'done' ? (
                            <CheckSquare className="w-4 h-4 text-blue-400" />
                          ) : (
                            <Square className="w-4 h-4 text-white/20 group-hover:text-white/40" />
                          )}
                        </button>
                        <span className={`text-sm font-mona truncate flex-1 ${st.status === 'done' ? 'text-white/30 line-through' : 'text-white/70'}`}>
                          {st.title}
                        </span>
                        {st.status === 'done' && st.metadata?.completed_by_id && (
                          <div className="shrink-0 ml-auto flex items-center">
                            {(() => {
                              const completer = members.find(m => m.user_id === st.metadata.completed_by_id);
                              if (!completer) return null;
                              return (
                                <img
                                  src={completer.user?.avatar_url || '/placeholder-avatar.png'}
                                  alt={completer.user?.full_name || 'Member'}
                                  title={`Completed by ${completer.user?.full_name}`}
                                  className="w-5 h-5 rounded-full object-cover border border-white/10 shadow-sm"
                                />
                              );
                            })()}
                          </div>
                        )}
                        {(isAuthority || st.created_by === currentUserId) && (
                          <button onClick={() => onDelete(st.task_id)} className="ml-1 shrink-0 rounded-md p-1 text-white/25 hover:bg-red-500/10 hover:text-red-400" title="Delete subtask" aria-label={`Delete ${st.title}`}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-white/[0.02] group">
                      <Square className="w-4 h-4 text-white/20" />
                      <span className="text-sm font-mona text-white/30 italic">No subtasks yet…</span>
                    </div>
                  )}
                  {canEdit && (
                    <>
                      {isAddingSubtask ? (
                        <div className="mt-2 flex gap-2">
                          <input
                            autoFocus
                            value={newSubtask}
                            onChange={e => setNewSubtask(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleAddSubtask()}
                            placeholder="Subtask title..."
                            className="flex-1 bg-white/[0.03] border border-white/[0.1] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50"
                          />
                          <button
                            onClick={handleAddSubtask}
                            disabled={saving || !newSubtask.trim()}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50"
                          >
                            Add
                          </button>
                          <button
                            onClick={() => { setIsAddingSubtask(false); setNewSubtask('') }}
                            className="px-3 py-1.5 bg-white/[0.04] text-white/50 text-[10px] rounded-lg hover:bg-white/[0.08]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setIsAddingSubtask(true)}
                          className="mt-2 text-[11px] font-mona text-blue-400/60 hover:text-blue-400 transition-colors flex items-center gap-1.5 group"
                        >
                          <Plus className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                          <span>Add subtask</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Activity Timeline (Desktop) */}
              {renderActivityFeed('hidden lg:block')}
            </div>

            {/* Right: Sidebar */}
            <div onPointerDown={startResize} onPointerMove={resizeDetails} onPointerUp={stopResize} onPointerCancel={stopResize} className="group relative hidden w-2 shrink-0 cursor-col-resize touch-none lg:block" title="Drag to resize details"><div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/[0.08] group-hover:w-0.5 group-hover:bg-cyan-400/70" /></div>
            <div style={{ width: isCompactViewport ? '100%' : detailsWidth }} className="space-y-5 p-6 md:p-8 shrink-0 lg:w-auto min-w-0">
              
              {/* Status */}
              <div>
                <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block">Status</label>
                <select
                  disabled={!canEdit}
                  value={task.status}
                  onChange={(e) => onUpdate(task.task_id, { status: e.target.value as TaskStatus })}
                  className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-xl px-3 py-2 text-sm font-mona text-white/70 focus:outline-none focus:border-blue-500/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {STATUS_OPTIONS.map(s => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>

              {/* Internal State (Sub-Status) */}
              <div className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3 space-y-3">
                <div>
                  <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-1.5 block flex items-center gap-1.5">
                    Internal State
                  </label>
                  <select
                    disabled={!canEdit}
                    value={internalState}
                    onChange={(e) => handleMetadataChange('internal_state', e.target.value)}
                    className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-xl px-3 py-2 text-sm font-mona text-white focus:outline-none focus:border-blue-500/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {INTERNAL_STATE_OPTIONS.map(s => (
                      <option key={s.value} value={s.value} className="bg-[#141414] text-white">{s.label}</option>
                    ))}
                  </select>
                </div>

                {/* Conditional Fields Based on State */}
                {internalState === 'blocked' && (
                  <div className="pt-2 border-t border-white/[0.05]">
                    <label className="text-[10px] font-mona text-red-400/80 mb-1 block">Blocked Reason</label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={meta.blocked_reason || ''}
                      onChange={(e) => handleMetadataChange('blocked_reason', e.target.value)}
                      placeholder="Why is this blocked?"
                      className="w-full bg-[#0D0D0D] border border-red-500/20 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-red-500/50 disabled:opacity-50"
                    />
                  </div>
                )}

                {internalState === 'waiting_member' && (
                  <div className="pt-2 border-t border-white/[0.05] space-y-2">
                    <div>
                      <label className="text-[10px] font-mona text-amber-400/80 mb-1 block">Reason</label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={meta.waiting_reason || ''}
                        onChange={(e) => handleMetadataChange('waiting_reason', e.target.value)}
                        placeholder="What are we waiting for?"
                        className="w-full bg-[#0D0D0D] border border-amber-500/20 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500/50 disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-mona text-amber-400/80 mb-1 block">Waiting On</label>
                      <select
                        disabled={!canEdit}
                        value={meta.waiting_on_member_id || ''}
                        onChange={(e) => handleMetadataChange('waiting_on_member_id', e.target.value)}
                        className="w-full bg-[#0D0D0D] border border-amber-500/20 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500/50 disabled:opacity-50"
                      >
                        <option value="" className="bg-[#141414]">Select member...</option>
                        {members.map(m => (
                          <option key={m.user_id} value={m.user_id} className="bg-[#141414] text-white">{m.user?.full_name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {internalState === 'waiting_client' && (
                  <div className="pt-2 border-t border-white/[0.05]">
                    <label className="text-[10px] font-mona text-purple-400/80 mb-1 block">Client Reason</label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={meta.waiting_client_reason || ''}
                      onChange={(e) => handleMetadataChange('waiting_client_reason', e.target.value)}
                      placeholder="e.g. Need approval on landing page"
                      className="w-full bg-[#0D0D0D] border border-purple-500/20 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-purple-500/50 disabled:opacity-50"
                    />
                  </div>
                )}

                {internalState === 'pending_review' && (
                  <div className="pt-2 border-t border-white/[0.05]">
                    <label className="text-[10px] font-mona text-blue-400/80 mb-1 block">Reviewer</label>
                    <select
                      disabled={!canEdit}
                      value={meta.reviewer_id || ''}
                      onChange={(e) => handleMetadataChange('reviewer_id', e.target.value)}
                      className="w-full bg-[#0D0D0D] border border-blue-500/20 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50 disabled:opacity-50"
                    >
                      <option value="" className="bg-[#141414]">Select reviewer...</option>
                      {members.map(m => (
                        <option key={m.user_id} value={m.user_id} className="bg-[#141414] text-white">{m.user?.full_name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Priority */}
              <div>
                <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block">Priority</label>
                <select
                  disabled={!isAuthority}
                  value={task.priority}
                  onChange={(e) => onUpdate(task.task_id, { priority: e.target.value as TaskPriority })}
                  className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-xl px-3 py-2 text-sm font-mona text-white/70 focus:outline-none focus:border-blue-500/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {PRIORITY_OPTIONS.map(p => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>

              {/* Due Date */}
              <div>
                <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block">Due Date</label>
                <input
                  type="date"
                  disabled={!isAuthority}
                  value={task.due_date ? task.due_date.split('T')[0] : ''}
                  onChange={(e) => onUpdate(task.task_id, { due_date: e.target.value ? new Date(e.target.value).toISOString() : undefined })}
                  className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-xl px-3 py-2 text-sm font-mona text-white/70 focus:outline-none focus:border-blue-500/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>

              {/* Delivery planning */}
              <div className="rounded-xl border border-cyan-400/10 bg-cyan-400/[0.025] p-3 space-y-3">
                <label className="text-[10px] font-jetbrains text-cyan-200/50 uppercase tracking-widest block">Delivery Planning</label>
                <input
                  disabled={!isAuthority}
                  value={meta.labels?.join(', ') || ''}
                  onChange={(e) => handleMetadataChange('labels', e.target.value.split(',').map(v => v.trim()).filter(Boolean))}
                  placeholder="Labels: frontend, api"
                  className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-lg px-2.5 py-2 text-xs font-mona text-white/70 placeholder:text-white/20 focus:outline-none focus:border-cyan-400/40 disabled:opacity-50"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    disabled={!isAuthority}
                    type="number" min="0" max="100"
                    value={meta.estimate_points ?? ''}
                    onChange={(e) => handleMetadataChange('estimate_points', e.target.value === '' ? undefined : Number(e.target.value))}
                    placeholder="Points"
                    className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-lg px-2.5 py-2 text-xs font-mona text-white/70 placeholder:text-white/20 focus:outline-none focus:border-cyan-400/40 disabled:opacity-50"
                  />
                  <input
                    disabled={!isAuthority}
                    value={meta.sprint || ''}
                    onChange={(e) => handleMetadataChange('sprint', e.target.value)}
                    placeholder="Sprint"
                    className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-lg px-2.5 py-2 text-xs font-mona text-white/70 placeholder:text-white/20 focus:outline-none focus:border-cyan-400/40 disabled:opacity-50"
                  />
                </div>
                <input
                  disabled={!isAuthority}
                  value={meta.milestone || ''}
                  onChange={(e) => handleMetadataChange('milestone', e.target.value)}
                  placeholder="Milestone or release"
                  className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-lg px-2.5 py-2 text-xs font-mona text-white/70 placeholder:text-white/20 focus:outline-none focus:border-cyan-400/40 disabled:opacity-50"
                />
                <select
                  disabled={!isAuthority}
                  value={meta.dependency_ids?.[0] || ''}
                  onChange={(e) => handleMetadataChange('dependency_ids', e.target.value ? [e.target.value] : [])}
                  className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-lg px-2.5 py-2 text-xs font-mona text-white/70 focus:outline-none focus:border-cyan-400/40 disabled:opacity-50"
                >
                  <option value="">No blocking dependency</option>
                  {tasks.filter(candidate => candidate.task_id !== task.task_id && !candidate.parent_task_id).map(candidate => (
                    <option key={candidate.task_id} value={candidate.task_id}>{candidate.title}</option>
                  ))}
                </select>
              </div>

              {/* Assignees */}
              <div>
                <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block">Assignees</label>
                <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                  {members.map((member) => {
                    const isAssigned = task.assignee_ids.includes(member.user_id)
                    return (
                      <button
                        key={member.user_id}
                        disabled={!isAuthority}
                        onClick={() => handleToggleAssignee(member.user_id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl transition-all text-left disabled:cursor-not-allowed ${
                          isAssigned
                            ? 'bg-blue-500/10 border border-blue-500/20 text-white'
                            : 'bg-white/[0.02] border border-white/[0.05] text-white/40 hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="w-6 h-6 rounded-full overflow-hidden shrink-0 bg-white/[0.05]">
                          {member.user?.avatar_url
                            ? <img src={member.user.avatar_url} alt="" className="w-full h-full object-cover" />
                            : <div className="w-full h-full flex items-center justify-center text-[9px] text-white/30">{member.user?.full_name?.[0]}</div>
                          }
                        </div>
                        <span className="text-[11px] font-mona truncate">{member.user?.full_name || 'Member'}</span>
                        {isAssigned && <div className="w-1.5 h-1.5 rounded-full bg-blue-400 ml-auto shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Archiving (Admin/Owner Only) */}
              {isAuthority && (
                <div>
                  <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block">Management</label>
                  <button
                    onClick={() => { onUpdate(task.task_id, { is_archived: !task.is_archived }); onClose() }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white/50 hover:text-white hover:bg-white/[0.06] transition-all text-xs font-mona"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {task.is_archived ? 'Unarchive Task' : 'Archive Task'}
                  </button>
                </div>
              )}

              {/* Danger Zone */}
              {(isAuthority || isCreator) && (
                <div className="pt-4 border-t border-white/[0.04]">
                  <button
                    onClick={() => { onDelete(task.task_id); onClose() }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-red-500/5 border border-red-500/10 text-red-400/50 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20 transition-all text-xs font-mona"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Task
                  </button>
                </div>
              )}

              {/* Activity Timeline (Mobile) */}
              {renderActivityFeed('block lg:hidden')}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
