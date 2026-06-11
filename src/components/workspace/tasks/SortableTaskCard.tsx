'use client'

import React from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { WorkspaceTask } from '@/types/task.types'
import { TaskCard } from './TaskCard'

interface SortableTaskCardProps {
  task: WorkspaceTask
  workspaceId: string
  currentUserId: string
  currentUserRole: 'owner' | 'admin' | 'member' | 'observer'
  onClick: () => void
}

export const SortableTaskCard: React.FC<SortableTaskCardProps> = ({
  task,
  workspaceId,
  currentUserId,
  currentUserRole,
  onClick,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.task_id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 9999 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <TaskCard
        task={task}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        currentUserRole={currentUserRole}
        onClick={onClick}
      />
    </div>
  )
}
