'use client'

import React, { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle2, Users, Lock, BarChart3 } from 'lucide-react'
import { toast } from 'sonner'
import { PollOption, PollResponse } from '@/types/polls_events.types'
import { useTeamStore } from '@/store/useTeamStore'
import { Avatar } from '@/components/ui/Avatar'

interface PollCardProps {
  id: string
  question: string
  options: PollOption[]
  responses: PollResponse[]
  currentUserId: string
  expiresAt?: string | null
  workspaceId: string
}

export function PollCard({ id, question, options, responses, currentUserId, expiresAt, workspaceId }: PollCardProps) {
  const [isVoting, setIsVoting] = useState(false)
  const members = useTeamStore(s => s.members[workspaceId] || [])

  const memberByUserId = useMemo(() => {
    const map = new Map<string, { avatar_url?: string | null; full_name?: string | null }>()
    for (const m of members) {
      if (m.user_id && m.user) map.set(m.user_id, m.user)
    }
    return map
  }, [members])

  const totalVotes = responses.length
  const userVote = responses.find(r => r.user_id === currentUserId)
  const isExpired = expiresAt ? new Date(expiresAt).getTime() < Date.now() : false

  const handleVote = async (optionId: string) => {
    if (isVoting || isExpired) return
    // Prevent double-clicking the same option the user already voted on
    if (userVote?.option_id === optionId) return
    setIsVoting(true)

    const store = useTeamStore.getState()

    // ── Snapshot for rollback ──────────────────────────────────────────────
    const prevResponses = store.pollResponses[id] ?? []

    // ── Optimistic: remove old vote + add new vote immediately ────────────
    // 1. Remove any existing vote by this user for this poll
    const filtered = prevResponses.filter(r => r.user_id !== currentUserId)
    // 2. Add the new vote
    const optimisticResponse = {
      id: `temp-${Date.now()}`,
      poll_id: id,
      option_id: optionId,
      user_id: currentUserId,
      created_at: new Date().toISOString(),
    }
    store.setPollResponses(id, [...filtered, optimisticResponse])

    try {
      const res = await fetch('/api/polls/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ poll_id: id, option_id: optionId }),
      })

      if (!res.ok) throw new Error('Failed to vote')
      toast.success('Vote recorded!')
    } catch {
      // ── Rollback on failure ────────────────────────────────────────────
      useTeamStore.getState().setPollResponses(id, prevResponses)
      toast.error('Could not cast vote. Please try again.')
    } finally {
      setIsVoting(false)
    }
  }

  return (
    <div className={`w-full max-w-[340px] sm:max-w-[480px] md:max-w-[560px] border rounded-xl md:rounded-2xl overflow-hidden shadow-2xl backdrop-blur-md transition-all duration-300 ${
      isExpired
        ? 'bg-white/[0.01] border-white/[0.04] grayscale-[0.3]'
        : 'bg-white/[0.03] border-white/[0.08]'
    }`}>
      <div className={`px-5 py-4 border-b transition-colors ${isExpired ? 'bg-white/[0.01] border-white/[0.04]' : 'bg-white/[0.02] border-white/[0.06]'}`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-colors ${
              isExpired
                ? 'bg-white/5 text-white/20 border-white/10'
                : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
            }`}>
              {isExpired ? <Lock className="w-3.5 h-3.5" /> : <BarChart3 className="w-3.5 h-3.5" />}
            </div>
            <span className={`font-jetbrains text-[10px] uppercase tracking-[0.2em] transition-colors ${
              isExpired ? 'text-white/20' : 'text-white/30'
            }`}>
              {isExpired ? 'Closed Poll' : 'Live Poll'}
            </span>
          </div>
          {isExpired && (
            <span className="font-jetbrains text-[9px] text-white/10 bg-white/5 px-2 py-0.5 rounded-full uppercase tracking-tighter">
              Final Results
            </span>
          )}
        </div>
        <h4 className={`font-lexend font-bold text-[14px] md:text-[16px] leading-tight transition-colors ${isExpired ? 'text-white/40' : 'text-white'}`}>
          {question || 'Loading poll...'}
        </h4>
      </div>

      <div className="p-4 space-y-2.5">
        {options.map((option) => {
          const optionResponses = responses.filter(r => r.option_id === option.id)
          const optionVotes = optionResponses.length
          const percentage = totalVotes > 0 ? Math.round((optionVotes / totalVotes) * 100) : 0
          const isSelected = userVote?.option_id === option.id
          const voters = optionResponses
            .map(r => memberByUserId.get(r.user_id))
            .filter(Boolean) as Array<{ avatar_url?: string | null; full_name?: string | null }>

          return (
            <button
              key={option.id}
              onClick={() => handleVote(option.id)}
              disabled={isVoting || isExpired}
              className={`relative w-full text-left p-2.5 md:p-3 rounded-xl border transition-all overflow-hidden group ${
                isSelected
                  ? isExpired ? 'border-white/10 bg-white/[0.02]' : 'border-amber-500/50 bg-amber-500/5'
                  : isExpired ? 'border-white/[0.02] bg-transparent cursor-default' : 'border-white/[0.06] bg-white/5 hover:border-white/20'
              }`}
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${percentage}%` }}
                className={`absolute inset-0 h-full opacity-10 transition-colors ${
                  isSelected ? (isExpired ? 'bg-white' : 'bg-amber-500') : (isExpired ? 'bg-white/20' : 'bg-white')
                }`}
              />

              <div className="relative flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {isSelected && (
                    <CheckCircle2 className={`w-4 h-4 shrink-0 ${isExpired ? 'text-white/30' : 'text-amber-500'}`} />
                  )}
                  <span className={`font-mona text-[12px] md:text-[14px] truncate ${
                    isSelected
                      ? isExpired ? 'text-white/60 font-bold' : 'text-white font-bold'
                      : isExpired ? 'text-white/20' : 'text-white/70'
                  }`}>
                    {option.option_text}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {voters.length > 0 && (
                    <div className="flex -space-x-2">
                      {voters.slice(0, 4).map((voter, idx) => (
                        <Avatar
                          key={`${option.id}-${idx}`}
                          src={voter.avatar_url || undefined}
                          fallback={voter.full_name?.[0] || '?'}
                          className="w-6 h-6 border-2 border-[#0A0A0A] ring-1 ring-white/10"
                        />
                      ))}
                      {voters.length > 4 && (
                        <div className="w-6 h-6 rounded-full bg-white/10 border-2 border-[#0A0A0A] flex items-center justify-center text-[9px] font-bold text-white/60">
                          +{voters.length - 4}
                        </div>
                      )}
                    </div>
                  )}
                  <span className={`font-jetbrains text-[9px] md:text-[11px] ${isExpired ? 'text-white/10' : 'text-white/20'}`}>{optionVotes}</span>
                  <span className={`font-jetbrains text-[10px] md:text-[12px] ${
                    isSelected ? (isExpired ? 'text-white/40' : 'text-amber-500') : (isExpired ? 'text-white/10' : 'text-white/40')
                  }`}>
                    {percentage}%
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      <div className={`px-5 py-3 border-t flex items-center justify-between transition-colors ${isExpired ? 'bg-white/[0.01] border-white/[0.04]' : 'bg-white/[0.02] border-white/[0.06]'}`}>
        <div className={`flex items-center gap-1.5 font-mona text-[11px] transition-colors ${isExpired ? 'text-white/10' : 'text-white/20'}`}>
          <Users className="w-3.5 h-3.5" />
          <span>{totalVotes} total votes</span>
        </div>
        {isExpired ? (
          <span className="font-jetbrains text-[10px] text-white/20 uppercase tracking-tighter">Poll Ended</span>
        ) : userVote ? (
          <span className="font-jetbrains text-[10px] text-amber-500/80 uppercase tracking-wider">Vote Recorded</span>
        ) : (
          <span className="font-jetbrains text-[10px] text-white/20 uppercase tracking-wider italic">Waiting for your vote...</span>
        )}
      </div>
    </div>
  )
}
