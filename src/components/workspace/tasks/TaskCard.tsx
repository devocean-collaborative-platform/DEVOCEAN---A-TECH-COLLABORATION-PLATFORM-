'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { 
  Calendar, 
  MessageSquare, 
  CheckSquare, 
  MoreHorizontal,
  Paperclip,
  Clock
} from 'lucide-react'
import type { WorkspaceTask } from '@/types/task.types'
import { Avatar } from '@/components/ui/Avatar'
import { useTeamStore } from '@/store/useTeamStore'

interface TaskCardProps {
  task: WorkspaceTask
  workspaceId: string
  onClick: () => void
}

export const TaskCard: React.FC<TaskCardProps> = ({ task, workspaceId, onClick }) => {
  const members = useTeamStore(state => state.members[workspaceId] || [])
  
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-red-500/20 text-red-400 border-red-500/30'
      case 'high': return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
      case 'medium': return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      default: return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
    }
  }

  const assignees = members.filter(m => task.assignee_ids.includes(m.user_id))

  return (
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

      <div className="space-y-4 relative z-10">
        {/* Header: Priority + Actions */}
        <div className="flex items-center justify-between">
          <div className={`px-2 py-0.5 rounded-full border text-[9px] font-jetbrains uppercase tracking-widest font-bold ${getPriorityColor(task.priority)}`}>
            {task.priority}
          </div>
          <button className="text-white/20 hover:text-white transition-colors">
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Title */}
        <h3 className="text-[12px] font-lexend font-semibold text-white/90 leading-snug group-hover:text-white transition-colors">
          {task.title}
        </h3>

        {/* Metadata: Subtasks + Comments */}
        <div className="flex items-center gap-3 text-white/30 text-[10px] font-mona font-medium">
          {task.metadata?.subtasks_total > 0 && (
            <div className="flex items-center gap-1.5 bg-white/[0.03] px-2 py-1 rounded-md border border-white/[0.05]">
              <CheckSquare className="w-3 h-3" />
              <span>{task.metadata.subtasks_done}/{task.metadata.subtasks_total}</span>
            </div>
          )}
          {task.metadata?.comments_count > 0 && (
            <div className="flex items-center gap-1.5 hover:text-blue-400 transition-colors cursor-pointer">
              <MessageSquare className="w-3 h-3" />
              <span>{task.metadata.comments_count}</span>
            </div>
          )}
          {task.metadata?.attachments_count > 0 && (
            <div className="flex items-center gap-1.5">
              <Paperclip className="w-3 h-3" />
              <span>{task.metadata.attachments_count}</span>
            </div>
          )}
        </div>

        {/* Footer: Due Date + Assignees */}
        <div className="flex items-center justify-between pt-2 border-t border-white/[0.04]">
          {task.due_date ? (
            <div className="flex items-center gap-1.5 text-white/40">
              <Clock className="w-3.5 h-3.5" />
              <span className="text-[10px] font-jetbrains">
                {new Date(task.due_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </span>
            </div>
          ) : <div />}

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
        </div>
      </div>
    </motion.div>
  )
}
