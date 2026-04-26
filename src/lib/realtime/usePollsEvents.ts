'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useTeamStore } from '@/store/useTeamStore'
import { decryptMessage } from '@/lib/encryption/crypto'
import type { Database } from '@/lib/supabase/types'

type PollRow = Database['public']['Tables']['polls']['Row']
type OptionRow = Database['public']['Tables']['poll_options']['Row']
type ResponseRow = Database['public']['Tables']['poll_responses']['Row']
type EventRow = Database['public']['Tables']['meeting_events']['Row']

interface UsePollsEventsOptions {
  workspaceId: string | null | undefined
  teamKey: CryptoKey | null
}

export function usePollsEvents({ workspaceId, teamKey }: UsePollsEventsOptions) {
  const [isConnected, setIsConnected] = useState(false)
  const teamKeyRef = useRef(teamKey)
  
  useEffect(() => {
    teamKeyRef.current = teamKey
  }, [teamKey])

  useEffect(() => {
    if (!workspaceId) return

    const supabase = createClient()
    const channelName = `polls-events:${workspaceId}`
    const store = useTeamStore.getState()

    const channel = supabase
      .channel(channelName)
      
      // 1. New Poll
      .on<PollRow>(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'polls', filter: `workspace_id=eq.${workspaceId}` },
        async (payload) => {
          const row = payload.new
          let decryptedQuestion = row.question
          if (teamKeyRef.current) {
            decryptedQuestion = await decryptMessage(row.question, teamKeyRef.current) || row.question
          }
          store.addPoll(workspaceId, { ...row, question: decryptedQuestion })
        }
      )

      // 2. New Options
      .on<OptionRow>(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'poll_options' },
        async (payload) => {
          const row = payload.new
          // Check if this option belongs to a poll in our active list
          const activePolls = useTeamStore.getState().polls[workspaceId] || []
          if (activePolls.some(p => p.id === row.poll_id)) {
            let decryptedText = row.option_text
            if (teamKeyRef.current) {
              decryptedText = await decryptMessage(row.option_text, teamKeyRef.current) || row.option_text
            }
            const currentOptions = useTeamStore.getState().pollOptions[row.poll_id] || []
            store.setPollOptions(row.poll_id, [...currentOptions, { ...row, option_text: decryptedText }])
          }
        }
      )

      // 3. New Responses (Votes)
      .on<ResponseRow>(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'poll_responses' },
        (payload) => {
          store.addPollResponse(payload.new.poll_id, payload.new)
        }
      )
      .on<ResponseRow>(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'poll_responses' },
        (payload) => {
          // Supabase DELETE payload normally only has .old.id. We might need a full sync or more filters.
        }
      )

      // 4. New Events
      .on<EventRow>(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'meeting_events', filter: `workspace_id=eq.${workspaceId}` },
        async (payload) => {
          const row = payload.new
          let decryptedTitle = row.title
          let decryptedDesc = row.description
          if (teamKeyRef.current) {
            decryptedTitle = await decryptMessage(row.title, teamKeyRef.current) || row.title
            if (row.description) {
              decryptedDesc = await decryptMessage(row.description, teamKeyRef.current) || row.description
            }
          }
          store.addEvent(workspaceId, { 
            ...row, 
            title: decryptedTitle, 
            description: decryptedDesc,
            created_at: row.created_at || new Date().toISOString()
          })
        }
      )

      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED')
      })

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [workspaceId])

  return { isConnected }
}

