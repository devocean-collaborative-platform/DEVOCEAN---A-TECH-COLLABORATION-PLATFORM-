'use client'

import React, { useEffect, useState, useMemo, useCallback } from 'react'
import { CheckCircle2, Circle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { useTeamStore } from '@/store/useTeamStore'

interface PollMessageProps {
  messageId: string
  workspaceId: string
  currentUserId: string
}

export function PollMessage({ messageId, workspaceId, currentUserId }: PollMessageProps) {
  const [votingId, setVotingId] = useState<string | null>(null)

  // ── Read from the central store (kept in sync by usePollsEvents in TeamChat) ──
  const polls        = useTeamStore(s => s.polls[workspaceId] || [])
  const pollOptions  = useTeamStore(s => s.pollOptions)
  const pollResponses = useTeamStore(s => s.pollResponses)

  // Locate the poll that belongs to this message
  const poll = useMemo(() => polls.find(p => (p as any).message_id === messageId), [polls, messageId])

  const options  = useMemo(() => poll ? (pollOptions[poll.id]  || []) : [], [poll, pollOptions])
  const responses = useMemo(() => poll ? (pollResponses[poll.id] || []) : [], [poll, pollResponses])

  const totalVotes = responses.length

  // ── Handle initial load: if the poll isn't in the store yet, fetch it ──────
  useEffect(() => {
    if (!messageId || poll) return  // already loaded

    const loadPoll = async () => {
      try {
        const { createClient } = await import('@/lib/supabase/client')
        const supabase = createClient()

        const { data: pollData } = await supabase
          .from('polls')
          .select('*')
          .eq('message_id', messageId)
          .single()

        if (!pollData) return

        // Hydrate store
        const store = useTeamStore.getState()
        store.addPoll(workspaceId, pollData as any)

        // Fetch options
        const { data: optionsData } = await supabase
          .from('poll_options')
          .select('*')
          .eq('poll_id', (pollData as any).id)

        if (optionsData) {
          store.setPollOptions((pollData as any).id, optionsData as any[])
        }

        // Fetch responses
        const { data: responsesData } = await supabase
          .from('poll_responses')
          .select('*')
          .eq('poll_id', (pollData as any).id)

        if (responsesData) {
          store.setPollResponses((pollData as any).id, responsesData as any[])
        }
      } catch (err) {
        console.error('[PollMessage] Failed to fetch poll:', err)
      }
    }

    loadPoll()
  }, [messageId, poll, workspaceId])

  const handleVote = useCallback(async (optionId: string) => {
    if (!poll || votingId) return
    setVotingId(optionId)

    // ── Optimistic update: add response immediately ──────────────────────────
    const tempResponse = {
      id: `temp-${Date.now()}`,
      poll_id: poll.id,
      option_id: optionId,
      user_id: currentUserId,
      created_at: new Date().toISOString(),
    }
    useTeamStore.getState().addPollResponse(poll.id, tempResponse as any)

    try {
      const res = await fetch(`/api/polls/${poll.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId }),
      })

      if (!res.ok) {
        // Rollback optimistic update on failure
        const store = useTeamStore.getState()
        const current = store.pollResponses[poll.id] || []
        store.setPollResponses(poll.id, current.filter(r => r.id !== tempResponse.id))
        throw new Error('Failed to record vote')
      }

      // The real-time hook (usePollsEvents) will receive the DB INSERT and
      // replace the temp response with the real one automatically.
    } catch (err) {
      console.error('[PollMessage] Vote error:', err)
    } finally {
      setVotingId(null)
    }
  }, [poll, votingId, currentUserId])

  if (!poll) {
    return (
      <div className="flex items-center gap-2 text-white/40 text-xs mt-2">
        <Loader2 className="w-3 h-3 animate-spin" />
        Loading poll...
      </div>
    )
  }

  return (
    <div className="w-full max-w-sm bg-white/5 border border-white/10 rounded-xl p-4 mt-2 space-y-4">
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-white/90">{(poll as any).question}</h4>
        <p className="text-[10px] text-white/40">
          {totalVotes} total vote{totalVotes !== 1 ? 's' : ''}{(poll as any).allow_multiple && ' • Multiple choice'}
        </p>
      </div>

      <div className="space-y-2">
        {options.map((opt: any) => {
          const voteCount = responses.filter((r: any) => r.option_id === opt.id).length
          const hasVoted  = responses.some((r: any) => r.option_id === opt.id && r.user_id === currentUserId)
          const percentage = totalVotes > 0 ? (voteCount / totalVotes) * 100 : 0
          const isVoting = votingId === opt.id

          return (
            <button
              key={opt.id}
              onClick={() => handleVote(opt.id)}
              disabled={!!votingId}
              className="group w-full relative h-10 bg-white/5 hover:bg-white/10 rounded-lg overflow-hidden border border-white/5 transition-all text-left px-3 flex items-center justify-between"
            >
              {/* Progress Bar — animated */}
              <div
                className="absolute left-0 top-0 bottom-0 bg-purple-500/20 transition-all duration-500"
                style={{ width: `${percentage}%` }}
              />

              <div className="relative z-10 flex items-center gap-2">
                {isVoting ? (
                  <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />
                ) : hasVoted ? (
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                ) : (
                  <Circle className="w-4 h-4 text-white/20 group-hover:text-white/40" />
                )}
                <span className={cn('text-xs font-medium', hasVoted ? 'text-white' : 'text-white/70')}>
                  {opt.option_text}
                </span>
              </div>

              <div className="relative z-10 flex items-center gap-2 text-[10px] font-mono">
                <span className="text-white/40 group-hover:text-white/60">{voteCount}</span>
                <span className="text-purple-400/60 font-bold">{Math.round(percentage)}%</span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
