'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Calendar, 
  MessageSquare, 
  CheckSquare, 
  MoreHorizontal,
  Paperclip,
  Clock
} from 'lucide-react'
import type { WorkspaceTask } from '@/types/task.types'
import { useTeamStore } from '@/store/useTeamStore'
import { useTaskStore } from '@/store/useTaskStore'
import { TaskCommentModal } from './TaskCommentModal'

interface TaskCardProps {
  task: WorkspaceTask
  workspaceId: string
  currentUserId: string
  currentUserRole: 'owner' | 'admin' | 'member' | 'observer'
  onClick: () => void
}

export const TaskCard: React.FC<TaskCardProps> = ({ task, workspaceId, currentUserId, currentUserRole, onClick }) => {
  const members = useTeamStore(state => state.members[workspaceId] || [])
  const tasks = useTaskStore(s => s.tasks[workspaceId] || [])
  const [showComments, setShowComments] = useState(false)
  const [liveCommentCount, setLiveCommentCount] = useState<number | null>(null)

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-red-500/20 text-red-400 border-red-500/30'
      case 'high': return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
      case 'medium': return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      default: return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
    }
  }

  const assignees = members.filter(m => task.assignee_ids.includes(m.user_id))

  // Subtask progress
  const subtasks = tasks.filter(t => t.parent_task_id === task.task_id)
  const subtaskTotal = subtasks.length
  const subtaskDone = subtasks.filter(t => t.status === 'done').length
  const progress = subtaskTotal > 0 ? Math.round((subtaskDone / subtaskTotal) * 100) : 0

  // Comment permissions
  const isAuthority = currentUserRole === 'owner' || currentUserRole === 'admin'
  const isAssigned = task.assignee_ids?.includes(currentUserId)
  const isCreator = task.created_by === currentUserId
  const canSeeComments = isAuthority || isAssigned || isCreator

  // Fetch comment count on mount so badge shows without opening modal
  useEffect(() => {
    let cancelled = false
    fetch(`/api/workspaces/${workspaceId}/tasks/${task.task_id}/comments`)
      .then(r => r.ok ? r.json() : [])
      .then(data => {
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          setLiveCommentCount(data.length)
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [workspaceId, task.task_id])

  const handleCommentClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setShowComments(true)
  }

  return (
    <>
      <motion.div
        layoutId={task.task_id}
        onClick={onClick}
        className="group relative bg-gradient-to-br from-[#1a1a1a] to-[#0a0a0a] shadow-[0_8px_16px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.1)] border border-white/[0.06] rounded-md p-4 cursor-grab active:cursor-grabbing hover:border-blue-500/30 hover:from-[#222222] hover:to-[#111111] transition-all"
        whileHover={{ y: -4 }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {/* Glow Effect */}
        <div className="absolute -inset-[1px] bg-gradient-to-br from-blue-500/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-md pointer-events-none" />

        <div className="space-y-3 relative z-10">
          {/* Header: Priority + Actions */}
          <div className="flex items-center justify-between">
            <div className={`px-2 py-0.5 rounded-full border text-[9px] font-jetbrains uppercase tracking-widest font-bold ${getPriorityColor(task.priority)}`}>
              {task.priority}
            </div>
            <button className="text-white/20 hover:text-white transition-colors" onClick={e => e.stopPropagation()}>
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>

          {/* Title */}
          <h3 className="text-[12px] font-lexend font-semibold text-white/90 leading-snug group-hover:text-white transition-colors">
            {task.title}
          </h3>

          {/* Internal State Badge */}
          {(() => {
            const state = task.metadata?.internal_state
            if (!state || state === 'normal') return null
            
            let label = ''
            let color = ''
            let waitName = ''
            
            if (state === 'blocked') {
              label = 'BLOCKED'
              color = 'bg-red-500/10 text-red-400 border-red-500/20'
            } else if (state === 'waiting_member') {
              label = 'WAITING MEMBER'
              color = 'bg-amber-500/10 text-amber-400 border-amber-500/20'
              if (task.metadata?.waiting_on_member_id) {
                const w = members.find(m => m.user_id === task.metadata.waiting_on_member_id)
                if (w) waitName = `Waiting On: ${w.user?.full_name}`
              }
            } else if (state === 'waiting_client') {
              label = 'WAITING CLIENT'
              color = 'bg-purple-500/10 text-purple-400 border-purple-500/20'
            } else if (state === 'pending_review') {
              label = 'PENDING REVIEW'
              color = 'bg-blue-500/10 text-blue-400 border-blue-500/20'
              if (task.metadata?.reviewer_id) {
                const r = members.find(m => m.user_id === task.metadata.reviewer_id)
                if (r) waitName = `Reviewer: ${r.user?.full_name}`
              }
            }

            if (!label) return null
            return (
              <div className={`mt-2 flex flex-col gap-1 items-start p-2 rounded-lg border ${color}`}>
                <span className="text-[9px] font-jetbrains font-bold uppercase tracking-widest">{label}</span>
                {waitName && <span className="text-[10px] font-mona opacity-80">{waitName}</span>}
              </div>
            )
          })()}

          {/* Subtask Progress Bar */}
          {subtaskTotal > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-white/30 text-[9px] font-mona">
                  <CheckSquare className="w-3 h-3" />
                  <span>{subtaskDone}/{subtaskTotal} subtasks</span>
                </div>
                <span className="text-[9px] font-jetbrains font-bold text-yellow-400">{progress}%</span>
              </div>
              <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-yellow-500 to-yellow-400 shadow-[0_0_6px_rgba(234,179,8,0.5)]"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
              </div>
            </div>
          )}

          {/* Metadata: Comments + Attachments */}
          {(task.metadata?.comments_count > 0 || task.metadata?.attachments_count > 0) && (
            <div className="flex items-center gap-3 text-white/30 text-[10px] font-mona font-medium">
              {task.metadata?.attachments_count > 0 && (
                <div className="flex items-center gap-1.5">
                  <Paperclip className="w-3 h-3" />
                  <span>{task.metadata.attachments_count}</span>
                </div>
              )}
            </div>
          )}

          {/* Footer: Due Date + Assignees + Comment */}
          <div className="flex items-center justify-between pt-2 border-t border-white/[0.04]">
            {task.due_date ? (
              <div className="flex items-center gap-1.5 text-white/40">
                <Clock className="w-3.5 h-3.5" />
                <span className="text-[10px] font-jetbrains">
                  {new Date(task.due_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </span>
              </div>
            ) : <div />}

            <div className="flex items-center gap-2">
              {/* Assignee Avatars */}
              <div className="flex -space-x-2">
                {assignees.map((member, i) => (
                  <div 
                    key={member.user_id} 
                    className="w-6 h-6 rounded-full border-2 border-[#0D0D0D] bg-[#1A1A1A] overflow-hidden"
                    style={{ zIndex: 10 - i }}
                  >
                    <img 
                      src={member.user?.avatar_url || '/placeholder-avatar.png'} 
                      alt={member.user?.full_name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
                {assignees.length === 0 && (
                  <div className="w-6 h-6 rounded-full border border-dashed border-white/10 flex items-center justify-center text-[10px] text-white/20">
                    ?
                  </div>
                )}
              </div>

              {/* Comment Icon */}
              <button
                onClick={handleCommentClick}
                className="flex items-center gap-1 text-white/30 hover:text-yellow-400 transition-colors group/comment"
                title="View/add comments"
              >
                <MessageSquare className="w-3.5 h-3.5 group-hover/comment:scale-110 transition-transform" />
                {((liveCommentCount ?? task.metadata?.comments_count ?? 0) > 0) && (
                  <span className="text-[9px] font-jetbrains text-yellow-400">
                    {liveCommentCount ?? task.metadata?.comments_count}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Comment Modal */}
      <AnimatePresence>
        {showComments && (
          <TaskCommentModal
            taskId={task.task_id}
            taskTitle={task.title}
            workspaceId={workspaceId}
            currentUserId={currentUserId}
            canComment={canSeeComments}
            onClose={() => setShowComments(false)}
            onCountChange={(count) => setLiveCommentCount(count)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
