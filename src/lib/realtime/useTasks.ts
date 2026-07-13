'use client'

// ─────────────────────────────────────────────────────────────────────────────
// lib/realtime/useTasks.ts  (v2 — singleton client, no connection leaks)
//
// KEY FIX: Replaced dedicated createClient() calls from '@supabase/supabase-js'
// with the shared singleton from '@/lib/supabase/client'. This ensures all
// Realtime channels multiplex over ONE WebSocket instead of opening a new
// WebSocket per hook invocation.
//
// Auth: The Clerk JWT is set on the shared client's realtime connection via
// supabase.realtime.setAuth(token) — no need to create a new client.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@clerk/nextjs'
import { useTaskStore } from '@/store/useTaskStore'
import { decryptForWorkspace } from '@/lib/encryption'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { WorkspaceTask } from '@/types/task.types'

interface UseTasksOptions {
  workspaceId: string | null | undefined
  teamKey?: CryptoKey | null  // kept for API compatibility; key resolved internally
}

export function useTasks({ workspaceId }: UseTasksOptions) {
  const { getToken } = useAuth()
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    if (!workspaceId) return

    let isSubscribed = true
    const channelName = `tasks:${workspaceId}`

    // ✅ Use the shared singleton client — NO new WebSocket per hook call
    const supabase = createClient()

    const setupRealtime = async () => {
      if (!isSubscribed) return

      // Authenticate the SHARED realtime connection (no new client needed)
      try {
        const token = await getToken({ template: 'supabase' })
        if (token && isSubscribed) {
          await supabase.realtime.setAuth(token)
        }
      } catch (e) {
        console.warn('[useTasks] Could not get Supabase token. Realtime may be restricted.')
      }

      if (!isSubscribed) return

      // Remove any stale channel before creating a fresh one
      if (channelRef.current) {
        await supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }

      const channel = supabase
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
            if (!isSubscribed) return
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
        .subscribe((status: string) => {
          if (status === 'SUBSCRIBED') {
            console.log(`[useTasks] ✅ Subscribed to tasks for workspace ${workspaceId}`)
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn(`[useTasks] ⚠️ ${status} for workspace ${workspaceId}`)
          }
        })

      channelRef.current = channel
    }

    setupRealtime()

    return () => {
      isSubscribed = false
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [workspaceId, getToken])
}
