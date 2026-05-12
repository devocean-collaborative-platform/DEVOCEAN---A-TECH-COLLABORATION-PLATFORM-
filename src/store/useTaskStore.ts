import { create } from 'zustand'
import type { WorkspaceTask, TaskComment, TaskActivity } from '@/types/task.types'

interface TaskStore {
  tasks: Record<string, WorkspaceTask[]> // workspaceId -> tasks
  comments: Record<string, TaskComment[]> // taskId -> comments
  activities: Record<string, TaskActivity[]> // taskId -> activities
  isLoading: boolean
  
  setTasks: (workspaceId: string, tasks: WorkspaceTask[]) => void
  addTask: (workspaceId: string, task: WorkspaceTask) => void
  updateTask: (workspaceId: string, taskId: string, updates: Partial<WorkspaceTask>) => void
  deleteTask: (workspaceId: string, taskId: string) => void
  
  setComments: (taskId: string, comments: TaskComment[]) => void
  addComment: (taskId: string, comment: TaskComment) => void
  
  setActivities: (taskId: string, activities: TaskActivity[]) => void
  addActivity: (taskId: string, activity: TaskActivity) => void
}

export const useTaskStore = create<TaskStore>((set) => ({
  tasks: {},
  comments: {},
  activities: {},
  isLoading: false,

  setTasks: (workspaceId, tasks) => 
    set((state) => ({ 
      tasks: { ...state.tasks, [workspaceId]: tasks } 
    })),

  addTask: (workspaceId, task) => 
    set((state) => {
      const currentTasks = state.tasks[workspaceId] || []
      if (currentTasks.find(t => t.task_id === task.task_id)) return state
      return { 
        tasks: { 
          ...state.tasks, 
          [workspaceId]: [task, ...currentTasks] 
        } 
      }
    }),

  updateTask: (workspaceId, taskId, updates) => 
    set((state) => ({ 
      tasks: { 
        ...state.tasks, 
        [workspaceId]: (state.tasks[workspaceId] || []).map((t) => 
          t.task_id === taskId ? { ...t, ...updates } : t
        ) 
      } 
    })),

  deleteTask: (workspaceId, taskId) => 
    set((state) => ({ 
      tasks: { 
        ...state.tasks, 
        [workspaceId]: (state.tasks[workspaceId] || []).filter((t) => t.task_id !== taskId) 
      } 
    })),

  setComments: (taskId, comments) => 
    set((state) => ({ 
      comments: { ...state.comments, [taskId]: comments } 
    })),

  addComment: (taskId, comment) => 
    set((state) => ({ 
      comments: { 
        ...state.comments, 
        [taskId]: [comment, ...(state.comments[taskId] || [])] 
      } 
    })),

  setActivities: (taskId, activities) => 
    set((state) => ({ 
      activities: { ...state.activities, [taskId]: activities } 
    })),

  addActivity: (taskId, activity) => 
    set((state) => ({ 
      activities: { 
        ...state.activities, 
        [taskId]: [activity, ...(state.activities[taskId] || [])] 
      } 
    }))
}))
