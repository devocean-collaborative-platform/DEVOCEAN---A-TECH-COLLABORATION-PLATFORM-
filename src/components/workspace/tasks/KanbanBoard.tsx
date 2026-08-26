'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragStartEvent,
  type DragOverEvent,
  type DragEndEvent,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates, arrayMove } from '@dnd-kit/sortable'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, LayoutGrid, Loader2, RefreshCw, Archive, ArchiveRestore, Search, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'

import { COLUMNS, TaskColumn } from './TaskColumn'
import { TaskCard } from './TaskCard'
import { TaskModal } from './TaskModal'
import { CreateTaskModal } from './CreateTaskModal'
import { useTaskStore } from '@/store/useTaskStore'
import { useTasks } from '@/lib/realtime/useTasks'
import type { WorkspaceTask, TaskStatus } from '@/types/task.types'

interface KanbanBoardProps {
  workspaceId: string
  currentUserId: string
  currentUserRole: 'owner' | 'admin' | 'member' | 'observer'
  teamKey: CryptoKey | null
  isReadOnly?: boolean
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  workspaceId,
  currentUserId,
  currentUserRole,
  teamKey,
  isReadOnly = false
}) => {
  const { tasks: allTasks, setTasks, updateTask, deleteTask } = useTaskStore()
  const tasks = allTasks[workspaceId] || []

  const [loading, setLoading] = useState(true)
  const [activeTask, setActiveTask] = useState<WorkspaceTask | null>(null) // drag overlay
  const [selectedTask, setSelectedTask] = useState<WorkspaceTask | null>(null) // detail modal
  const [createStatus, setCreateStatus] = useState<TaskStatus | null>(null) // create modal
  const [showArchived, setShowArchived] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [scope, setScope] = useState<'all' | 'mine' | 'overdue'>('all')

  // Subscribe to real-time changes
  useTasks({ workspaceId, teamKey })

  // Initial fetch
  const fetchTasks = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tasks`)
      if (!res.ok) {
        if (res.status === 401) {
          toast.error('Authentication required')
        } else {
          const errData = await res.json().catch(() => ({}))
          toast.error(errData.message || 'Failed to fetch tasks')
        }
        setTasks(workspaceId, [])
        return
      }
      const data: WorkspaceTask[] = await res.json()

      // Decrypt descriptions for all tasks on initial load
      if (teamKey) {
        const { decryptMessage } = await import('@/lib/encryption/crypto')
        for (const task of data) {
          if (task.description) {
            try {
              task.decryptedDescription = await decryptMessage(task.description, teamKey) || undefined
            } catch (err) {
              console.error('[KanbanBoard] Failed to decrypt description for task:', task.task_id)
            }
          }
        }
      }

      setTasks(workspaceId, data || [])
    } catch (e) {
      toast.error('Could not load tasks')
      setTasks(workspaceId, [])
    } finally {
      setLoading(false)
    }
  }, [workspaceId, setTasks])

  useEffect(() => { fetchTasks() }, [fetchTasks])

  // Sync selected task with store updates
  useEffect(() => {
    if (selectedTask) {
      const updated = tasks.find(t => t.task_id === selectedTask.task_id)
      if (updated) setSelectedTask(updated)
    }
  }, [tasks])

  // DnD sensors — pointer + touch + keyboard
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const getTasksByStatus = (status: TaskStatus) =>
    tasks
      .filter(t => {
        const matchingText = !searchQuery || `${t.title} ${t.metadata?.labels?.join(' ') || ''}`.toLowerCase().includes(searchQuery.toLowerCase())
        const inScope = scope === 'all' || (scope === 'mine' && t.assignee_ids.includes(currentUserId)) || (scope === 'overdue' && t.status !== 'done' && !!t.due_date && new Date(t.due_date).getTime() < Date.now())
        return t.status === status && (showArchived ? true : !t.is_archived) && !t.parent_task_id && matchingText && inScope
      })
      .sort((a, b) => a.order_index - b.order_index)

  const isAuthority = currentUserRole === 'owner' || currentUserRole === 'admin'

  // ─── Drag Handlers ─────────────────────────────────────────────────────────

  const onDragStart = ({ active }: DragStartEvent) => {
    const task = tasks.find(t => t.task_id === active.id)
    if (!task) return

    const isAssigned = task.assignee_ids?.includes(currentUserId)
    const isCreator = task.created_by === currentUserId
    
    if (!isAuthority && !isAssigned && !isCreator) {
      return // Members cannot drag tasks they aren't involved in
    }

    setActiveTask(task)
  }

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return
    const activeId = active.id as string
    const overId = over.id as string

    const activeTask = tasks.find(t => t.task_id === activeId)
    if (!activeTask) return

    // Detect if dropping over a column (not a task)
    const overIsColumn = COLUMNS.some(c => c.id === overId)
    const targetStatus = overIsColumn
      ? (overId as TaskStatus)
      : tasks.find(t => t.task_id === overId)?.status

    if (!targetStatus || activeTask.status === targetStatus) return

    // Optimistic update
    updateTask(workspaceId, activeId, { status: targetStatus })
  }

  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    setActiveTask(null)
    if (!over) return

    const activeId = active.id as string
    const overId = over.id as string
    const task = tasks.find(t => t.task_id === activeId)
    if (!task) return

    const overIsColumn = COLUMNS.some(c => c.id === overId)
    const targetStatus: TaskStatus = overIsColumn
      ? (overId as TaskStatus)
      : (tasks.find(t => t.task_id === overId)?.status ?? task.status)

    // Compute new order
    const columnTasks = getTasksByStatus(targetStatus)
    const oldIndex = columnTasks.findIndex(t => t.task_id === activeId)
    const newIndex = columnTasks.findIndex(t => t.task_id === overId)
    const reordered = arrayMove(columnTasks, oldIndex, newIndex < 0 ? columnTasks.length : newIndex)

    // Optimistic reorder
    const updatedTasks = tasks.map(t => {
      const idx = reordered.findIndex(r => r.task_id === t.task_id)
      if (idx >= 0) return { ...t, status: targetStatus, order_index: idx }
      return t
    })
    setTasks(workspaceId, updatedTasks)

    // Persist
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tasks/${activeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: targetStatus,
          order_index: reordered.findIndex(t => t.task_id === activeId),
          from_status: task.status,
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.message || 'Server rejected the update')
      }
    } catch (e: any) {
      toast.error(e.message || 'Failed to save task position')
      fetchTasks() // rollback
    }
  }

  // ─── Update & Delete ────────────────────────────────────────────────────────

  const handleUpdate = async (taskId: string, updates: Partial<WorkspaceTask>) => {
    // Optimistic update
    updateTask(workspaceId, taskId, updates)
    
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.message || 'Update failed on server')
      }
      
      // If the modal is open for this task, we might want to refresh to get updated_at etc.
      // But real-time hook usually handles this.
    } catch (e: any) {
      toast.error(e.message || 'Update failed')
      fetchTasks() // rollback
    }
  }

  const handleCreateSubtask = async (parentTaskId: string, title: string) => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          parent_task_id: parentTaskId,
          status: 'todo',
          priority: 'medium',
        }),
      })

      if (!res.ok) throw new Error('Failed to create subtask')
      
      const newTask = await res.json()
      // Add immediately so the UI updates instantly
      useTaskStore.getState().addTask(workspaceId, newTask)
      toast.success('Subtask added')
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const handleDelete = async (taskId: string) => {
    deleteTask(workspaceId, taskId)
    try {
      await fetch(`/api/workspaces/${workspaceId}/tasks/${taskId}`, { method: 'DELETE' })
      toast.success('Task deleted')
    } catch (e) {
      toast.error('Delete failed')
      fetchTasks()
    }
  }

  // ─── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
            <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
          </div>
          <p className="text-sm font-mona text-white/30">Loading task board…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* Board Header */}
      <div className="shrink-0 px-3 md:px-8 py-2.5 md:py-4 border-b border-cyan-100/[0.05] flex items-center justify-between gap-3 bg-[#07090b]/90 backdrop-blur-xl sticky top-0 z-10">
        <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/30 via-50% to-violet-400/25" />
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-cyan-400/[0.06] border border-cyan-300/[0.14] flex items-center justify-center">
            <LayoutGrid className="w-3.5 h-3.5 text-cyan-100/80" />
          </div>
          <div>
            <h2 className="font-lexend font-bold text-white text-[14px] tracking-tight">Task Board</h2>
            <p className="text-[9px] font-jetbrains text-white/30 tracking-[.12em] uppercase">
              {tasks.filter(t => !t.is_archived).length} active tasks
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden lg:flex items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.025] px-2 py-1">
            <Search className="h-3.5 w-3.5 text-white/30" />
            <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search tasks" className="w-24 bg-transparent text-[10px] font-mona text-white/75 outline-none placeholder:text-white/25" />
          </div>
          {isAuthority && (
            <button
              onClick={() => setShowArchived(!showArchived)}
              className={`p-2 rounded-lg border transition-all group ${
                showArchived
                  ? 'bg-blue-600/20 border-blue-500/50 text-blue-400'
                  : 'bg-white/[0.03] border-white/[0.07] text-white/30 hover:text-white hover:border-white/20'
              }`}
              title={showArchived ? "Hide Archived Tasks" : "Show Archived Tasks"}
            >
              {showArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
            </button>
          )}
          <button
            onClick={fetchTasks}
            className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.07] text-white/30 hover:text-white hover:border-cyan-200/30 transition-all group"
          >
            <RefreshCw className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" />
          </button>
          {!isReadOnly && (
            <button
              onClick={() => setCreateStatus('todo')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-lexend font-bold text-[10px] rounded-lg transition-all shadow-lg shadow-cyan-950 hover:-translate-y-0.5 active:translate-y-0"
            >
              <Plus className="w-4 h-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      {/* Smart Summary */}
      <div className="shrink-0 overflow-x-auto px-3 md:px-8 py-2.5 bg-[#090c0f] border-b border-cyan-100/[0.04] custom-scrollbar">
        <div className="flex min-w-max items-center gap-2.5">
        <div className="mr-1 flex rounded-lg border border-white/[0.06] bg-black/20 p-0.5">
          {([['all', 'All'], ['mine', 'Mine'], ['overdue', 'At risk']] as const).map(([value, label]) => <button key={value} onClick={() => setScope(value)} className={`px-2.5 py-1 text-[10px] font-jetbrains transition ${scope === value ? 'rounded-md bg-cyan-400/15 text-cyan-200' : 'text-white/35 hover:text-white/70'}`}>{value === 'mine' && <UserRound className="mr-1 inline h-3 w-3" />}{label}</button>)}
        </div>
        {(() => {
          const activeTasks = tasks.filter(t => !t.is_archived && !t.parent_task_id)
          const blocked = activeTasks.filter(t => t.metadata?.internal_state === 'blocked').length
          const review = activeTasks.filter(t => t.metadata?.internal_state === 'pending_review').length
          const completed = activeTasks.filter(t => t.status === 'done').length
          const plannedPoints = activeTasks.reduce((sum, task) => sum + (task.metadata?.estimate_points ?? 0), 0)
          const overdue = activeTasks.filter(task => task.status !== 'done' && task.due_date && new Date(task.due_date).getTime() < Date.now()).length
          
          return (
            <>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.025] border border-white/[0.06]">
                <span className="text-[9px] font-jetbrains text-white/35 uppercase tracking-[.12em]">Active</span>
                <span className="text-[11px] font-lexend font-bold text-white/90">{activeTasks.length}</span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-rose-500/[0.07] border border-rose-400/[0.16]">
                <span className="text-[9px] font-jetbrains text-rose-300/65 uppercase tracking-[.12em]">Blocked</span>
                <span className="text-[11px] font-lexend font-bold text-rose-300">{blocked}</span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-violet-500/[0.07] border border-violet-400/[0.16]">
                <span className="text-[9px] font-jetbrains text-violet-300/70 uppercase tracking-[.12em]">Review</span>
                <span className="text-[11px] font-lexend font-bold text-violet-300">{review}</span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-500/[0.07] border border-emerald-400/[0.16]">
                <span className="text-[9px] font-jetbrains text-emerald-300/65 uppercase tracking-[.12em]">Done</span>
                <span className="text-[11px] font-lexend font-bold text-emerald-300">{completed}</span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-cyan-500/[0.07] border border-cyan-400/[0.16]">
                <span className="text-[9px] font-jetbrains text-cyan-200/70 uppercase tracking-[.12em]">Planned</span>
                <span className="text-[11px] font-lexend font-bold text-cyan-100">{plannedPoints} pts</span>
              </div>
              {overdue > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-500/[0.07] border border-amber-400/[0.16]">
                  <span className="text-[9px] font-jetbrains text-amber-200/70 uppercase tracking-[.12em]">At risk</span>
                  <span className="text-[11px] font-lexend font-bold text-amber-200">{overdue}</span>
                </div>
              )}
            </>
          )
        })()}
        </div>
      </div>

      {/* Board Body — horizontally scrollable */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden">
        <div className="flex gap-5 p-6 lg:p-8 h-full">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
          >
            {COLUMNS.map(column => (
              <TaskColumn
                key={column.id}
                column={column}
                tasks={getTasksByStatus(column.id)}
                workspaceId={workspaceId}
                currentUserId={currentUserId}
                currentUserRole={currentUserRole}
                isReadOnly={isReadOnly}
                onTaskClick={(task) => setSelectedTask(task)}
                onAddTask={(status) => setCreateStatus(status)}
              />
            ))}

            {/* Drag Overlay */}
            <DragOverlay dropAnimation={{ duration: 200, easing: 'cubic-bezier(0.18,0.67,0.6,1.22)' }}>
              {activeTask && (
                <div className="rotate-2 scale-105 opacity-90">
                  <TaskCard
                    task={activeTask}
                    workspaceId={workspaceId}
                    currentUserId={currentUserId}
                    currentUserRole={currentUserRole}
                    onClick={() => {}}
                  />
                </div>
              )}
            </DragOverlay>
          </DndContext>
        </div>
      </div>

      {/* Task Detail Modal */}
      <AnimatePresence>
        {selectedTask && (
          <TaskModal
            task={selectedTask}
            workspaceId={workspaceId}
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
            teamKey={teamKey}
            onClose={() => setSelectedTask(null)}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
            onCreateSubtask={(title) => handleCreateSubtask(selectedTask.task_id, title)}
          />
        )}
      </AnimatePresence>

      {/* Create Task Modal */}
      <AnimatePresence>
        {createStatus && (
          <CreateTaskModal
            workspaceId={workspaceId}
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
            initialStatus={createStatus}
            teamKey={teamKey}
            onClose={() => setCreateStatus(null)}
            onCreated={() => { setCreateStatus(null); fetchTasks() }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
