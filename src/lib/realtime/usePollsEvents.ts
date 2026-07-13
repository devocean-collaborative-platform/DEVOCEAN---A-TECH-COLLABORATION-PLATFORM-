'use client'

// ─────────────────────────────────────────────────────────────────────────────
// lib/realtime/usePollsEvents.ts  (v2 — singleton client, no connection leaks)
//
// KEY FIX: Replaced dedicated createClient() calls from '@supabase/supabase-js'
// with the shared singleton from '@/lib/supabase/client'. Auth is injected via
// supabase.realtime.setAuth(token), not by creating a new client per mount.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@clerk/nextjs'
import { useTeamStore } from '@/store/useTeamStore'
import { decryptMessage } from '@/lib/encryption/crypto'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

type PollRow     = Database['public']['Tables']['polls']['Row']
type OptionRow   = Database['public']['Tables']['poll_options']['Row']
type ResponseRow = Database['public']['Tables']['poll_responses']['Row']
type EventRow    = Database['public']['Tables']['meeting_events']['Row']

interface UsePollsEventsOptions {
  workspaceId: string | null | undefined
  teamKey: CryptoKey | null
}

export function usePollsEvents({ workspaceId, teamKey }: UsePollsEventsOptions) {
  const { getToken } = useAuth()
  const teamKeyRef = useRef(teamKey)
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    teamKeyRef.current = teamKey
  }, [teamKey])

  useEffect(() => {
    if (!workspaceId) return

    let isSubscribed = true

    // ✅ Use the shared singleton client — all channels multiplex over ONE WebSocket
    const supabase = createClient()

    const setup = async () => {
      if (!isSubscribed) return

      // Authenticate the SHARED realtime connection (no new client needed)
      try {
        const token = await getToken({ template: 'supabase' })
        if (token && isSubscribed) {
          await supabase.realtime.setAuth(token)
        }
      } catch (e) {
        console.warn('[usePollsEvents] Could not get auth token, realtime may be restricted')
      }

      if (!isSubscribed) return

      // Remove stale channel before creating a fresh one
      if (channelRef.current) {
        await supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }

      const channel = supabase
        .channel(`polls-events:${workspaceId}`)

        // ── 1. New Poll ─────────────────────────────────────────────────────
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'polls', filter: `workspace_id=eq.${workspaceId}` },
          async (payload: any) => {
            if (!isSubscribed) return
            const row = payload.new
            let decryptedQuestion = row.question
            if (teamKeyRef.current) {
              decryptedQuestion = (await decryptMessage(row.question, teamKeyRef.current)) || row.question
            }
            useTeamStore.getState().addPoll(workspaceId, { ...row, question: decryptedQuestion })
          }
        )

        // ── 2. New Poll Options ─────────────────────────────────────────────
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'poll_options' },
          async (payload: any) => {
            if (!isSubscribed) return
            const row = payload.new
            const store = useTeamStore.getState()
            const activePolls = store.polls[workspaceId] || []
            if (!activePolls.some((p: any) => p.id === row.poll_id)) return

            let decryptedText = row.option_text
            if (teamKeyRef.current) {
              decryptedText = (await decryptMessage(row.option_text, teamKeyRef.current)) || row.option_text
            }
            const currentOptions = store.pollOptions[row.poll_id] || []
            store.setPollOptions(row.poll_id, [...currentOptions, { ...row, option_text: decryptedText }])
          }
        )

        // ── 3. Vote Update (Broadcast) ──────────────────────────────────────────
        // The API broadcasts the full list of responses for a poll whenever
        // a user votes (this bypasses RLS/REPLICA IDENTITY limitations).
        .on(
          'broadcast',
          { event: 'poll_vote_update' },
          (payload: any) => {
            if (!isSubscribed) return
            const data = payload.payload
            if (!data?.poll_id || !data?.responses) return
            useTeamStore.getState().setPollResponses(data.poll_id, data.responses)
          }
        )

        // ── 5. New Meeting Event ────────────────────────────────────────────
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'meeting_events', filter: `workspace_id=eq.${workspaceId}` },
          async (payload: any) => {
            if (!isSubscribed) return
            const row = payload.new
            let decryptedTitle = row.title
            let decryptedDesc  = row.description
            if (teamKeyRef.current) {
              decryptedTitle = (await decryptMessage(row.title, teamKeyRef.current)) || row.title
              if (row.description) {
                decryptedDesc = (await decryptMessage(row.description, teamKeyRef.current)) || row.description
              }
            }
            useTeamStore.getState().addEvent(workspaceId, {
              ...row,
              title: decryptedTitle,
              description: decryptedDesc,
              created_at: row.created_at || new Date().toISOString(),
            })
          }
        )

        .subscribe((status: string) => {
          if (status === 'SUBSCRIBED') {
            console.log(`[usePollsEvents] ✅ Subscribed for workspace ${workspaceId}`)
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn(`[usePollsEvents] ⚠️ ${status} for workspace ${workspaceId}`)
          }
        })

      channelRef.current = channel
    }

    setup()

    return () => {
      isSubscribed = false
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [workspaceId, getToken])
}
