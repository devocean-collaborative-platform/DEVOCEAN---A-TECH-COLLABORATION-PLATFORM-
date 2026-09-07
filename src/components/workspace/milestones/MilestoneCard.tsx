'use client'

import React from 'react'
import { Calendar, Clock, AlertTriangle, ChevronRight } from 'lucide-react'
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
  if (!m.target_date || m.status === 'completed') return null
  const days = Math.round((new Date(m.target_date).getTime() - Date.now()) / 86400000)
  if (days < 0)  return { label: `${Math.abs(days)}d overdue`, color: 'text-[#EF4444]' }
  if (days === 0) return { label: 'Due today', color: 'text-[#F59E0B]' }
  if (days <= 7)  return { label: `${days}d left`, color: 'text-[#F59E0B]' }
  return { label: `${days}d left`, color: 'text-white/40' }
}

const priorityBorder: Record<string, string> = {
  low:      'border-white/10 shadow-white/5',
  medium:   'border-[#60A5FA]/30 shadow-[#60A5FA]/10',
  high:     'border-[#F59E0B]/30 shadow-[#F59E0B]/10',
  critical: 'border-[#EF4444]/30 shadow-[#EF4444]/10',
}

const healthBar: Record<string, string> = {
  on_track:  '#22C55E',
  at_risk:   '#F59E0B',
  delayed:   '#EF4444',
  completed: '#7B2FFF',
}

export function MilestoneCard({ milestone: mProp, onClick }: MilestoneCardProps) {
  const m = { ...mProp }
  if (m.status === 'upcoming' && m.start_date) {
    const start = new Date(m.start_date.split('T')[0] + 'T00:00:00')
    if (start <= new Date()) m.status = 'in_progress'
  }

  const daysInfo = getDaysInfo(m)
  const deliverables   = m.milestone_deliverables ?? []
  const completedDel   = deliverables.filter(d => d.status === 'completed').length
  const taskLinks      = m.milestone_task_links ?? []
  const completedTasks = taskLinks.filter(t => t.task?.status === 'done').length
  const openRisks      = (m.milestone_risks ?? []).filter(r => r.status !== 'resolved').length
  const criticalRisks  = (m.milestone_risks ?? []).filter(r => r.status !== 'resolved' && r.severity === 'critical').length

  const pStyle = priorityBorder[m.priority] ?? priorityBorder.medium

  return (
    <div
      onClick={onClick}
      className={`relative group cursor-pointer rounded-md border bg-[#111111] hover:bg-[#151515] hover:-translate-y-0.5 transition-all p-4 flex flex-col gap-3.5 font-[Manrope,sans-serif] shadow-[0_4px_12px_rgba(0,0,0,0.5)] hover:shadow-[0_8px_20px_rgba(0,0,0,0.6)] ${pStyle}`}
    >

      {/* Row 1: name + badges */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-[14px] text-white truncate">{m.name}</h3>
          {m.objective && (
            <p className="text-[11px] text-white/40 mt-0.5 line-clamp-1">{m.objective}</p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <MilestonePriorityBadge priority={m.priority} size="sm" />
          <MilestoneHealthBadge health={m.health} size="sm" />
          <ChevronRight className="w-3.5 h-3.5 text-white/20 group-hover:text-white/50 transition-colors ml-0.5" />
        </div>
      </div>

      {/* Row 2: progress bar */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] text-white/40">Progress</span>
          <span className="text-[12px] font-bold text-white">{m.progress}%</span>
        </div>
        <div className="h-1 bg-white/[0.06] rounded-sm overflow-hidden">
          <div
            className="h-full rounded-sm transition-all"
            style={{ width: `${m.progress}%`, background: healthBar[m.health] ?? '#7B2FFF' }}
          />
        </div>
      </div>

      {/* Row 3: stats grid */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {/* Owner */}
        <div className="flex items-center gap-1.5 col-span-2">
          {m.owner?.avatar_url ? (
            <img src={m.owner.avatar_url} alt="" className="w-4 h-4 rounded-sm border border-white/10 object-cover shrink-0" />
          ) : (
            <div className="w-4 h-4 rounded-sm bg-[#7B2FFF]/20 flex items-center justify-center shrink-0">
              <span className="text-[8px] font-bold text-[#a78bfa]">{m.owner?.full_name?.[0] ?? '?'}</span>
            </div>
          )}
          <span className="text-[11px] text-white/60 truncate">{m.owner?.full_name ?? 'Unassigned'}</span>
          {daysInfo && (
            <span className={`ml-auto text-[10px] flex items-center gap-1 ${daysInfo.color}`}>
              <Clock className="w-3 h-3 shrink-0" />
              {daysInfo.label}
            </span>
          )}
        </div>

        <div className="text-[11px] text-white/40">
          <span className="text-white font-semibold">{completedDel}</span>/{deliverables.length} deliverables
        </div>
        <div className="text-[11px] text-white/40">
          <span className="text-white font-semibold">{completedTasks}</span>/{taskLinks.length} tasks
        </div>
      </div>

      {/* Row 4: dates + risks */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-white/30">
          <Calendar className="w-3 h-3" />
          <span className="text-[10px]">
            {formatDate(m.start_date)} → {formatDate(m.target_date)}
          </span>
        </div>
        {openRisks > 0 && (
          <div className={`flex items-center gap-1 text-[10px] ${criticalRisks > 0 ? 'text-[#EF4444]' : 'text-[#F59E0B]'}`}>
            <AlertTriangle className="w-3 h-3" />
            {openRisks} risk{openRisks > 1 ? 's' : ''}
          </div>
        )}
      </div>
    </div>
  )
}
