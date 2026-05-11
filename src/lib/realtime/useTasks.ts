'use client'

import { useEffect } from 'react'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '@clerk/nextjs'
import { useTaskStore } from '@/store/useTaskStore'
import { decryptForWorkspace } from '@/lib/encryption'
import type { Database } from '@/lib/supabase/types'
import type { WorkspaceTask } from '@/types/task.types'

interface UseTasksOptions {
  workspaceId: string | null | undefined
  teamKey?: CryptoKey | null  // kept for API compatibility; key resolved internally
}

export function useTasks({ workspaceId }: UseTasksOptions) {
  const { getToken } = useAuth()

  useEffect(() => {
    if (!workspaceId) return

    let isSubscribed = true
    const channelName = `tasks:${workspaceId}`
    let localSupabaseClient: any = null

    const setupRealtime = async () => {
      const token = await getToken({ template: 'supabase' })
      if (!token || !isSubscribed) return

      localSupabaseClient = createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          global: { headers: { Authorization: `Bearer ${token}` } }
        }
      )

      const channel = localSupabaseClient
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'workspace_tasks',
            filter: `workspace_id=eq.${workspaceId}`
          },
          async (payload: any) => {
            const { addTask, updateTask, deleteTask } = useTaskStore.getState()
            
            if (payload.eventType === 'INSERT') {
              const newTask = payload.new as WorkspaceTask
              if (newTask.description) {
                try {
                  newTask.decryptedDescription = (await decryptForWorkspace(newTask.description, workspaceId)) ?? undefined
                } catch (e) {
                  console.error('[TASKS_REALTIME] Decryption failed', e)
                }
              }
              addTask(workspaceId, newTask)
            } else if (payload.eventType === 'UPDATE') {
              const updatedTask = payload.new as WorkspaceTask
              if (updatedTask.description) {
                try {
                  updatedTask.decryptedDescription = (await decryptForWorkspace(updatedTask.description, workspaceId)) ?? undefined
                } catch (e) {
                  console.error('[TASKS_REALTIME] Decryption failed', e)
                }
              }
              updateTask(workspaceId, updatedTask.task_id, updatedTask)
            } else if (payload.eventType === 'DELETE') {
              deleteTask(workspaceId, payload.old.task_id)
            }
          }
        )
        .subscribe()

      return () => {
        if (localSupabaseClient) {
          localSupabaseClient.removeChannel(channel)
        }
      }
    }

    setupRealtime()

    return () => {
      isSubscribed = false
    }
  }, [workspaceId, getToken])
}
