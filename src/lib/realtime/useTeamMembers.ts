// ─────────────────────────────────────────────────────────────────────────────
// lib/realtime/useTeamMembers.ts  (v3 — stable deps, no infinite loops)
//
// Subscribes to `workspace_members` for a given workspace.
// On INSERT: adds new member to keyed store slice.
// On UPDATE: updates member fields; if status = 'removed', calls removeMember.
//
// Channel: workspace-members:{workspaceId}
// Filter:  workspace_id=eq.{workspaceId}
// Events:  INSERT | UPDATE
//
// FIX: Store actions accessed via useTeamStore.getState() inside the effect,
// never in the dependency array. Callback props stabilized via refs.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useTeamStore } from '@/store/useTeamStore'
import type { WorkspaceMember, MemberWithUser } from '@/types/workspace.types'
import type { Database } from '@/lib/supabase/types'

// ─── DB Row type ──────────────────────────────────────────────────────────────

type WorkspaceMemberRow = Database['public']['Tables']['workspace_members']['Row']

// ─── Map DB row → domain WorkspaceMember ─────────────────────────────────────

function toWorkspaceMember(row: any): MemberWithUser {
  return {
    id: row.id,
    workspace_id: row.workspace_id,
    user_id: row.user_id,
    role: (row.role as WorkspaceMember['role']) ?? 'member',
    status: (row.status as WorkspaceMember['status']) ?? 'active',
    removed_by: row.removed_by ?? null,
    removal_reason: row.removal_reason ?? null,
    removal_scheduled_at: row.removal_scheduled_at ?? null,
    project_role: row.project_role ?? null,
    joined_at: row.joined_at ?? new Date().toISOString(),
    user: row.user,
  }
}

// ─── Hook Options ─────────────────────────────────────────────────────────────

interface UseTeamMembersOptions {
  /** Workspace ID to watch. Pass null/undefined to skip. */
  workspaceId: string | null | undefined
  /** Called when a new member joins. */
  onMemberJoined?: (member: WorkspaceMember) => void
  /** Called when a member leaves or is removed. */
  onMemberLeft?: (member: WorkspaceMember) => void
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

interface UseTeamMembersReturn {
  isConnected: boolean
}

export function useTeamMembers({
  workspaceId,
  onMemberJoined,
  onMemberLeft,
}: UseTeamMembersOptions): UseTeamMembersReturn {
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [isConnected, setIsConnected] = useState(false)

  // ── Stabilize callback props so they don't trigger re-runs ────────────────
  const onJoinedRef = useRef(onMemberJoined)
  const onLeftRef = useRef(onMemberLeft)
  useEffect(() => {
    onJoinedRef.current = onMemberJoined
    onLeftRef.current = onMemberLeft
  })

  // ── Track initial fetch per workspaceId ───────────────────────────────────
  const fetchedRef = useRef<string | null>(null)

  useEffect(() => {
    if (!workspaceId) return

    const supabase = createClient()
    const channelName = `workspace-members:${workspaceId}`

    if (channelRef.current) {
      void supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }

    // ── Fetch initial member list (once per workspaceId) ─────────────────
    if (fetchedRef.current !== workspaceId) {
      fetchedRef.current = workspaceId

      const fetchInitialMembers = async (): Promise<void> => {
        const { data, error } = await supabase
          .from('workspace_members')
          .select(`
            *,
            user:users!workspace_members_user_id_fkey (
              id,
              full_name,
              avatar_url,
              primary_domain,
              username
            )
          `)
          .eq('workspace_id', workspaceId)
          .in('status', ['active', 'joined'])

        if (error) {
          console.error('[useTeamMembers] Failed to fetch initial members:', error.message)
          return
        }

        if (data && data.length > 0) {
          useTeamStore.getState().setMembers(workspaceId, data.map(toWorkspaceMember))
        }
      }

      void fetchInitialMembers()
    }

    // ── Realtime subscription ─────────────────────────────────────────────
    const channel = supabase
      .channel(channelName)

      // INSERT: new member joined
      .on<WorkspaceMemberRow>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'workspace_members',
          filter: `workspace_id=eq.${workspaceId}`,
        },
        async (payload) => {
          // For INSERT, we need to fetch the user details because the payload doesn't include joins
          const { data: userData } = await supabase
            .from('users')
            .select('id, full_name, avatar_url, primary_domain, username')
            .eq('id', payload.new.user_id)
            .single()

          const member = toWorkspaceMember({ 
            ...payload.new, 
            user: userData 
          })
          
          useTeamStore.getState().addMember(workspaceId, member)
          onJoinedRef.current?.(member)
        },
      )

      // UPDATE: role / status change
      .on<WorkspaceMemberRow>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'workspace_members',
          filter: `workspace_id=eq.${workspaceId}`,
        },
        async (payload) => {
          const memberId = payload.new.id
          
          // Try to get the existing member to preserve their user info
          const existingMembers = useTeamStore.getState().members[workspaceId] || []
          const existing = existingMembers.find(m => m.id === memberId) as MemberWithUser | undefined
          
          const { status } = payload.new
          
          if (status === 'removed' || status === 'left') {
            useTeamStore.getState().removeMember(workspaceId, memberId)
            onLeftRef.current?.(toWorkspaceMember({ ...payload.new, user: existing?.user }))
          } else {
            // Update the member but preserve the user object
            useTeamStore.getState().updateMember(workspaceId, memberId, {
              role: payload.new.role as any,
              status: payload.new.status as any,
              project_role: (payload.new as any).project_role,
              // Keep old user if we don't have new
              user: existing?.user
            } as any)
          }
        },
      )

      .subscribe((status, err) => {
        setIsConnected(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED') {
          console.log(`[useTeamMembers] ✅ Subscribed to members for workspace ${workspaceId}`)
        }
        if (status === 'CHANNEL_ERROR') {
          console.error(
            `[useTeamMembers] ❌ Realtime channel error for workspace ${workspaceId}:`,
            err || 'Unknown rejection (check RLS and Publication)'
          )
        }
        if (status === 'TIMED_OUT') {
          console.warn(`[useTeamMembers] ⚠️ Connection timed out for workspace ${workspaceId}`)
        }
      })

    channelRef.current = channel

    return () => {
      setIsConnected(false)
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
    // Store actions accessed via getState() — intentionally omitted from deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId])

  return { isConnected }
}

