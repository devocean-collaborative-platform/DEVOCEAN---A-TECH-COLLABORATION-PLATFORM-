'use client'

import React, { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CheckCircle2, Circle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface PollOption {
  id: string
  option_text: string
  vote_count: number
  has_voted: boolean
}

interface PollMessageProps {
  messageId: string
  workspaceId: string
  currentUserId: string
}

export function PollMessage({ messageId, workspaceId, currentUserId }: PollMessageProps) {
  const [poll, setPoll] = useState<any>(null)
  const [options, setOptions] = useState<PollOption[]>([])
  const [loading, setLoading] = useState(true)
  const [votingId, setVotingId] = useState<string | null>(null)

  const supabase = createClient()

  const fetchPollData = async () => {
    try {
      // 1. Fetch poll object
      const { data: pollData } = await supabase
        .from('polls')
        .select('*')
        .eq('message_id', messageId)
        .single()

      if (!pollData) return

      // 2. Fetch options
      const { data: optionsData } = await supabase
        .from('poll_options')
        .select('*')
        .eq('poll_id', (pollData as any).id)

      // 3. Fetch responses to calculate counts
      const { data: responsesData } = await supabase
        .from('poll_responses')
        .select('option_id, user_id')
        .eq('poll_id', (pollData as any).id)

      if (optionsData && responsesData) {
        const mappedOptions = (optionsData as any[]).map(opt => {
          const votes = (responsesData as any[]).filter(r => r.option_id === opt.id)
          return {
            id: opt.id,
            option_text: opt.option_text,
            vote_count: votes.length,
            has_voted: votes.some(r => r.user_id === currentUserId)
          }
        })
        setOptions(mappedOptions)
      }
      setPoll(pollData)
    } catch (err) {
      console.error('Failed to fetch poll:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPollData()

    // Real-time subscription for poll responses
    const channel = supabase
      .channel(`poll:${messageId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'poll_responses',
      }, () => {
        fetchPollData() // Simple refresh
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [messageId])

  const totalVotes = useMemo(() => options.reduce((acc, opt) => acc + opt.vote_count, 0), [options])

  const handleVote = async (optionId: string) => {
    if (!poll || votingId) return
    setVotingId(optionId)
    try {
      const res = await fetch(`/api/polls/${poll.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId })
      })
      if (!res.ok) throw new Error('Failed to vote')
      // Refresh will happen via realtime or manual fetch
      await fetchPollData()
    } catch (err) {
      console.error(err)
    } finally {
      setVotingId(null)
    }
  }

  if (loading) return <div className="flex items-center gap-2 text-white/40 text-xs"><Loader2 className="w-3 h-3 animate-spin"/> Loading poll...</div>
  if (!poll) return null

  return (
    <div className="w-full max-w-sm bg-white/5 border border-white/10 rounded-xl p-4 mt-2 space-y-4">
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-white/90">{poll.question}</h4>
        <p className="text-[10px] text-white/40">
          {totalVotes} total votes {poll.allow_multiple && '• Multiple choice'}
        </p>
      </div>

      <div className="space-y-2">
        {options.map((opt) => {
          const percentage = totalVotes > 0 ? (opt.vote_count / totalVotes) * 100 : 0
          return (
            <button
              key={opt.id}
              onClick={() => handleVote(opt.id)}
              disabled={!!votingId}
              className="group w-full relative h-10 bg-white/5 hover:bg-white/10 rounded-lg overflow-hidden border border-white/5 transition-all text-left px-3 flex items-center justify-between"
            >
              {/* Progress Bar Background */}
              <div 
                className="absolute left-0 top-0 bottom-0 bg-purple-500/20 transition-all duration-500" 
                style={{ width: `${percentage}%` }}
              />

              <div className="relative z-10 flex items-center gap-2">
                {opt.has_voted ? (
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                ) : (
                  <Circle className="w-4 h-4 text-white/20 group-hover:text-white/40" />
                )}
                <span className={cn("text-xs font-medium", opt.has_voted ? "text-white" : "text-white/70")}>
                  {opt.option_text}
                </span>
              </div>

              <div className="relative z-10 flex items-center gap-2 text-[10px] font-mono">
                <span className="text-white/40 group-hover:text-white/60">{opt.vote_count}</span>
                <span className="text-purple-400/60 font-bold">{Math.round(percentage)}%</span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

