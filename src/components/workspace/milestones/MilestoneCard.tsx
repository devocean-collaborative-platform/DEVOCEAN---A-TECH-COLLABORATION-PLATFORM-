'use client'

import React from 'react'
import { Calendar, Users, AlertTriangle, ChevronRight, Clock } from 'lucide-react'
import type { Milestone } from '@/types/milestone.types'
import { MilestoneHealthBadge, MilestonePriorityBadge } from './MilestoneBadges'

interface MilestoneCardProps {
  milestone: Milestone
  onClick?: () => void
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function getDaysInfo(m: Milestone): { label: string; color: string } | null {
  if (!m.target_date) return null
  if (m.status === 'completed') return null
  const days = Math.round((new Date(m.target_date).getTime() - Date.now()) / 86400000)
  if (days < 0) return { label: `${Math.abs(days)}d overdue`, color: 'text-[#EF4444]' }
  if (days === 0) return { label: 'Due today', color: 'text-[#F59E0B]' }
  if (days <= 7) return { label: `${days}d left`, color: 'text-[#F59E0B]' }
  return { label: `${days}d left`, color: 'text-white/40' }
}

export function MilestoneCard({ milestone: m, onClick }: MilestoneCardProps) {
  const daysInfo = getDaysInfo(m)
  const deliverables = m.milestone_deliverables ?? []
  const completedDeliverables = deliverables.filter(d => d.status === 'completed').length
  const taskLinks = m.milestone_task_links ?? []
  const completedTasks = taskLinks.filter(t => t.task?.status === 'done').length
  const openRisks = (m.milestone_risks ?? []).filter(r => r.status !== 'resolved').length
  const criticalRisks = (m.milestone_risks ?? []).filter(r => r.status !== 'resolved' && r.severity === 'critical').length

  const healthColorMap: Record<string, string> = {
    on_track:  'border-[#22C55E]/20',
    at_risk:   'border-[#F59E0B]/20',
    delayed:   'border-[#EF4444]/20',
    completed: 'border-[#7B2FFF]/20',
  }

  return (
    <div
      onClick={onClick}
      className={`relative group cursor-pointer rounded-xl border bg-[#0D0D0D] hover:bg-[#111] transition-all p-5 flex flex-col gap-4 ${healthColorMap[m.health] ?? 'border-white/[0.07]'}`}
    >
      {/* Accent strip */}
      <div
        className="absolute left-0 top-4 bottom-4 w-0.5 rounded-full"
        style={{
          background: m.health === 'on_track' ? '#22C55E' : m.health === 'at_risk' ? '#F59E0B' : m.health === 'delayed' ? '#EF4444' : '#7B2FFF'
        }}
      />

      {/* Row 1: name + badges */}
      <div className="flex items-start justify-between gap-3 pl-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-lexend font-bold text-[15px] text-white truncate group-hover:text-white/90">
            {m.name}
          </h3>
          {m.objective && (
            <p className="text-[12px] font-mona text-white/40 mt-0.5 line-clamp-1">{m.objective}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <MilestonePriorityBadge priority={m.priority} size="sm" />
          <MilestoneHealthBadge health={m.health} size="sm" />
          <ChevronRight className="w-4 h-4 text-white/20 group-hover:text-white/50 transition-colors" />
        </div>
      </div>

      {/* Row 2: progress bar */}
      <div className="pl-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-mona text-white/40">Progress</span>
          <span className="text-[13px] font-lexend font-bold text-white">{m.progress}%</span>
        </div>
        <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${m.progress}%`,
              background: m.health === 'completed' ? '#7B2FFF' : m.health === 'delayed' ? '#EF4444' : m.health === 'at_risk' ? '#F59E0B' : '#22C55E',
            }}
          />
        </div>
      </div>

      {/* Row 3: key stats */}
      <div className="pl-3 grid grid-cols-2 gap-x-4 gap-y-2">
        {/* Owner */}
        <div className="flex items-center gap-2">
          {m.owner?.avatar_url ? (
            <img src={m.owner.avatar_url} alt={m.owner.full_name ?? ''} className="w-5 h-5 rounded-full border border-white/10 object-cover shrink-0" />
          ) : (
            <div className="w-5 h-5 rounded-full bg-[#7B2FFF]/20 flex items-center justify-center shrink-0">
              <span className="text-[9px] font-bold text-[#a78bfa]">{m.owner?.full_name?.[0] ?? '?'}</span>
            </div>
          )}
          <span className="text-[12px] font-mona text-white/60 truncate">{m.owner?.full_name ?? 'Unassigned'}</span>
        </div>

        {/* Days info */}
        {daysInfo && (
          <div className={`flex items-center gap-1.5 ${daysInfo.color}`}>
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[12px] font-mona">{daysInfo.label}</span>
          </div>
        )}

        {/* Deliverables */}
        <div className="flex items-center gap-1.5 text-white/40">
          <span className="text-[12px] font-mona">
            <span className="text-white font-semibold">{completedDeliverables}</span>/{deliverables.length} deliverables
          </span>
        </div>

        {/* Tasks */}
        <div className="flex items-center gap-1.5 text-white/40">
          <span className="text-[12px] font-mona">
            <span className="text-white font-semibold">{completedTasks}</span>/{taskLinks.length} tasks
          </span>
        </div>
      </div>

      {/* Row 4: dates + risks */}
      <div className="pl-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-white/30">
          <Calendar className="w-3.5 h-3.5" />
          <span className="text-[11px] font-mona">
            {formatDate(m.start_date)} → {formatDate(m.target_date)}
          </span>
        </div>
        {openRisks > 0 && (
          <div className={`flex items-center gap-1 text-[11px] font-mona ${criticalRisks > 0 ? 'text-[#EF4444]' : 'text-[#F59E0B]'}`}>
            <AlertTriangle className="w-3.5 h-3.5" />
            {openRisks} risk{openRisks > 1 ? 's' : ''}
          </div>
        )}
      </div>
    </div>
  )
}
