'use client'

import { useEffect, useRef } from 'react'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '@clerk/nextjs'
import { useTeamStore } from '@/store/useTeamStore'
import { decryptMessage } from '@/lib/encryption/crypto'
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

  useEffect(() => {
    teamKeyRef.current = teamKey
  }, [teamKey])

  useEffect(() => {
    if (!workspaceId) return

    let isSubscribed = true
    let localClient: any = null

    const setup = async () => {
      // 1. Get a fresh JWT so RLS lets realtime events through
      let token: string | null = null
      try {
        token = await getToken({ template: 'supabase' })
      } catch (e) {
        console.warn('[usePollsEvents] Could not get auth token, realtime may be restricted')
      }

      if (!isSubscribed) return

      // 2. Create dedicated, authenticated Supabase client
      localClient = createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        token
          ? { global: { headers: { Authorization: `Bearer ${token}` } } }
          : {}
      )

      if (token) {
        await localClient.realtime.setAuth(token)
      }

      const channel = localClient
        .channel(`polls-events:${workspaceId}`)

        // ── 1. New Poll ─────────────────────────────────────────────────────
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'polls', filter: `workspace_id=eq.${workspaceId}` },
          async (payload: any) => {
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

        // ── 3. Vote Recorded (INSERT) ───────────────────────────────────────
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'poll_responses' },
          (payload: any) => {
            // addPollResponse already handles "one vote per user" deduplication
            useTeamStore.getState().addPollResponse(payload.new.poll_id, payload.new)
          }
        )

        // ── 4. Vote Removed (DELETE) ────────────────────────────────────────
        .on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'poll_responses' },
          (payload: any) => {
            if (!payload.old?.poll_id) return
            const store = useTeamStore.getState()
            const current = store.pollResponses[payload.old.poll_id] || []
            store.setPollResponses(
              payload.old.poll_id,
              current.filter((r: any) => r.id !== payload.old.id)
            )
          }
        )

        // ── 5. New Meeting Event ────────────────────────────────────────────
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'meeting_events', filter: `workspace_id=eq.${workspaceId}` },
          async (payload: any) => {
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

      return channel
    }

    let channelRef: any = null
    setup().then(ch => { channelRef = ch })

    return () => {
      isSubscribed = false
      if (localClient && channelRef) {
        void localClient.removeChannel(channelRef)
      }
    }
  }, [workspaceId, getToken])
}
