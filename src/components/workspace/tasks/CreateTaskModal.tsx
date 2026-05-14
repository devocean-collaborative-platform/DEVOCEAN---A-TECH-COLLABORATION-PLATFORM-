'use client'

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { X, Calendar, Flag, Users, Loader2, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import { encryptForWorkspace } from '@/lib/encryption'
import { useTeamStore } from '@/store/useTeamStore'
import type { TaskPriority, TaskStatus } from '@/types/task.types'

interface CreateTaskModalProps {
  workspaceId: string
  currentUserId: string
  currentUserRole: 'owner' | 'admin' | 'member' | 'observer'
  initialStatus: TaskStatus
  teamKey: CryptoKey | null
  onClose: () => void
  onCreated: () => void
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
}

const PRIORITY_OPTIONS: { value: TaskPriority; label: string; color: string }[] = [
  { value: 'low', label: 'Low', color: 'text-emerald-400' },
  { value: 'medium', label: 'Medium', color: 'text-blue-400' },
  { value: 'high', label: 'High', color: 'text-orange-400' },
  { value: 'urgent', label: 'Urgent', color: 'text-red-400' },
]

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  workspaceId,
  currentUserId,
  currentUserRole,
  initialStatus,
  teamKey,
  onClose,
  onCreated,
}) => {
  const isAuthority = currentUserRole === 'owner' || currentUserRole === 'admin'
  const members = useTeamStore(s => s.members[workspaceId] || [])

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [status, setStatus] = useState<TaskStatus>(initialStatus)
  const [dueDate, setDueDate] = useState('')
  const [assigneeIds, setAssigneeIds] = useState<string[]>(
    currentUserRole === 'member' ? [currentUserId] : []
  )
  const [submitting, setSubmitting] = useState(false)

  const toggleAssignee = (userId: string) => {
    setAssigneeIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { toast.error('Title is required'); return }

    setSubmitting(true)
    try {
      let encryptedDesc: string | undefined
      if (description.trim() && teamKey) {
        encryptedDesc = await encryptForWorkspace(description.trim(), workspaceId)
      }

      const res = await fetch(`/api/workspaces/${workspaceId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: encryptedDesc,
          priority,
          status,
          assignee_ids: assigneeIds,
          due_date: dueDate ? new Date(dueDate).toISOString() : undefined,
        }),
      })

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ message: 'Failed to create task' }))
        throw new Error(errorData.message || errorData.error || 'Failed to create task')
      }
      toast.success('Task created!')
      onCreated()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create task')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />

      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 16 }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        className="relative w-full max-w-xl bg-[#080808] border border-white/[0.08] rounded-3xl shadow-[0_0_80px_rgba(0,0,0,0.9)] overflow-hidden"
      >
        {/* Shiny top border */}
        <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-blue-500/50 to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.05]">
          <div>
            <h3 className="font-lexend font-bold text-white text-lg">New Task</h3>
            <p className="text-[10px] font-jetbrains text-white/30 mt-0.5 uppercase tracking-widest">
              Adding to &rarr; {STATUS_LABELS[status]}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-white/40 hover:text-white hover:border-white/20 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">

          {/* Title */}
          <div>
            <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block">
              Task Title <span className="text-red-400">*</span>
            </label>
            <input
              autoFocus
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Fix login redirect bug"
              className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl px-4 py-3 text-white font-mona font-medium placeholder-white/20 focus:outline-none focus:border-blue-500/50 focus:bg-white/[0.05] transition-all text-sm"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block">
              Description <span className="text-white/15">(encrypted)</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Optional — supports markdown and code snippets…"
              className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl px-4 py-3 text-white/80 font-mona placeholder-white/20 focus:outline-none focus:border-blue-500/50 resize-none transition-all text-sm"
            />
          </div>

          {/* Priority (Admin Only) + Status + Due Date */}
          <div className="grid grid-cols-3 gap-3">
            {isAuthority ? (
              <div>
                <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block flex items-center gap-1">
                  <Flag className="w-3 h-3" /> Priority
                </label>
                <select
                  value={priority}
                  onChange={e => setPriority(e.target.value as TaskPriority)}
                  className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-xl px-3 py-2.5 text-white/70 text-xs font-mona focus:outline-none focus:border-blue-500/40 cursor-pointer"
                >
                  {PRIORITY_OPTIONS.map(p => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="opacity-40">
                <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block flex items-center gap-1">
                  <Flag className="w-3 h-3" /> Priority
                </label>
                <div className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-3 py-2.5 text-white/40 text-xs font-mona">
                  Medium
                </div>
              </div>
            )}

            <div>
              <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block">
                Column
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as TaskStatus)}
                className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-xl px-3 py-2.5 text-white/70 text-xs font-mona focus:outline-none focus:border-blue-500/40 cursor-pointer"
              >
                {Object.entries(STATUS_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 block flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Due
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/[0.08] rounded-xl px-3 py-2.5 text-white/70 text-xs font-mona focus:outline-none focus:border-blue-500/40 cursor-pointer"
              />
            </div>
          </div>

          {/* Assignees (Admin Only) */}
          {isAuthority && members.length > 0 && (
            <div>
              <label className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                <Users className="w-3 h-3" /> Assign To
              </label>
              <div className="flex flex-wrap gap-2">
                {members.map(member => {
                  const isSelected = assigneeIds.includes(member.user_id)
                  return (
                    <button
                      key={member.user_id}
                      type="button"
                      onClick={() => toggleAssignee(member.user_id)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-mona transition-all ${
                        isSelected
                          ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                          : 'bg-white/[0.02] border-white/[0.06] text-white/40 hover:bg-white/[0.05] hover:text-white/60'
                      }`}
                    >
                      {member.user?.avatar_url && (
                        <img src={member.user.avatar_url} className="w-4 h-4 rounded-full" alt="" />
                      )}
                      {member.user?.full_name?.split(' ')[0] || 'Member'}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-lexend font-bold text-sm rounded-xl transition-all shadow-lg shadow-blue-600/20"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {submitting ? 'Creating…' : 'Create Task'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 bg-white/[0.03] border border-white/[0.07] text-white/40 hover:text-white font-lexend font-bold text-sm rounded-xl transition-all hover:bg-white/[0.07]"
            >
              Cancel
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
