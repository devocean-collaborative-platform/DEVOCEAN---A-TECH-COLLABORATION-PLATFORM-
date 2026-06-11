'use client'

import React, { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, MoreHorizontal } from 'lucide-react'
import type { WorkspaceTask, TaskStatus } from '@/types/task.types'
import { SortableTaskCard } from './SortableTaskCard'

interface ColumnMeta {
  id: TaskStatus
  label: string
  color: string
  dotColor: string
  glow: string
}

export const COLUMNS: ColumnMeta[] = [
  {
    id: 'backlog',
    label: 'Backlog',
    color: 'text-white/40',
    dotColor: 'bg-white/30',
    glow: 'group-hover:shadow-white/5',
  },
  {
    id: 'todo',
    label: 'To Do',
    color: 'text-blue-400',
    dotColor: 'bg-blue-400',
    glow: 'group-hover:shadow-blue-500/10',
  },
  {
    id: 'in_progress',
    label: 'In Progress',
    color: 'text-amber-400',
    dotColor: 'bg-amber-400',
    glow: 'group-hover:shadow-amber-500/10',
  },
  {
    id: 'done',
    label: 'Done',
    color: 'text-emerald-400',
    dotColor: 'bg-emerald-400',
    glow: 'group-hover:shadow-emerald-500/10',
  },
]

interface TaskColumnProps {
  column: ColumnMeta
  tasks: WorkspaceTask[]
  workspaceId: string
  currentUserId: string
  currentUserRole: 'owner' | 'admin' | 'member' | 'observer'
  onTaskClick: (task: WorkspaceTask) => void
  onAddTask: (status: TaskStatus) => void
}

export const TaskColumn: React.FC<TaskColumnProps> = ({
  column,
  tasks,
  workspaceId,
  currentUserId,
  currentUserRole,
  onTaskClick,
  onAddTask,
}) => {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  const taskIds = tasks.map((t) => t.task_id)

  return (
    <div className="flex flex-col w-72 min-w-[18rem] flex-shrink-0">
      {/* Column Header */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2.5">
          <div className={`w-2 h-2 rounded-full ${column.dotColor} shadow-lg`} />
          <span className={`font-lexend font-bold text-[12px] tracking-wide ${column.color}`}>
            {column.label}
          </span>
          <span className="font-jetbrains text-[10px] text-white/20 bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 rounded-full">
            {tasks.length}
          </span>
        </div>
        <button className="text-white/20 hover:text-white/60 transition-colors">
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Drop Zone */}
      <div
        ref={setNodeRef}
        className={`flex-1 flex flex-col gap-3 min-h-[200px] overflow-y-auto custom-scrollbar rounded-2xl p-3 transition-all duration-300 relative ${
          isOver
            ? 'bg-blue-500/[0.04] border border-blue-500/30 shadow-[inset_0_0_30px_rgba(59,130,246,0.1),0_8px_30px_rgba(0,0,0,0.6)]'
            : 'bg-gradient-to-b from-white/[0.05] to-transparent bg-[#050505] border border-white/[0.08] shadow-[0_12px_24px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.15)]'
        }`}
      >
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          <AnimatePresence>
            {tasks.map((task) => (
              <SortableTaskCard
                key={task.task_id}
                task={task}
                workspaceId={workspaceId}
                currentUserId={currentUserId}
                currentUserRole={currentUserRole}
                onClick={() => onTaskClick(task)}
              />
            ))}
          </AnimatePresence>
        </SortableContext>

        {tasks.length === 0 && !isOver && (
          <div className="flex-1 flex flex-col items-center justify-center py-8 opacity-30">
            <div className="w-10 h-10 rounded-xl border border-dashed border-white/20 flex items-center justify-center mb-2">
              <Plus className="w-4 h-4 text-white/40" />
            </div>
            <p className="text-[10px] font-mona text-white/30 text-center">
              Drop tasks here
            </p>
          </div>
        )}

        {/* Add Task Button */}
        <button
          onClick={() => onAddTask(column.id)}
          className="group flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-white/[0.06] hover:border-white/20 text-white/20 hover:text-white/60 transition-all hover:bg-white/[0.02] mt-1"
        >
          <Plus className="w-3.5 h-3.5 group-hover:rotate-90 transition-transform duration-200" />
          <span className="text-[11px] font-mona font-medium">Add Task</span>
        </button>
      </div>
    </div>
  )
}
