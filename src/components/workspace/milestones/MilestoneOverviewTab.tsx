'use client'

import React from 'react'
import { Calendar, Users, Target, CheckCircle2, Circle, AlertTriangle, TrendingUp, Clock, ChevronRight } from 'lucide-react'
import type { Milestone } from '@/types/milestone.types'
import { MilestoneHealthBadge, MilestonePriorityBadge } from './MilestoneBadges'
import { MilestoneProgressRing } from './MilestoneProgressRing'

interface MilestoneOverviewTabProps {
  milestone: Milestone
  members: Array<{ id: string; full_name: string | null; avatar_url: string | null }>
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function getDuration(start: string | null, end: string | null): string {
  if (!start || !end) return '—'
  const days = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000)
  if (days < 0) return '—'
  return `${days} day${days !== 1 ? 's' : ''}`
}

function getDaysRemaining(target: string | null): { value: number; label: string; color: string } | null {
  if (!target) return null
  const days = Math.round((new Date(target).getTime() - Date.now()) / 86400000)
  if (days < 0) return { value: Math.abs(days), label: `${Math.abs(days)}d overdue`, color: '#EF4444' }
  if (days === 0) return { value: 0, label: 'Due today', color: '#F59E0B' }
  return { value: days, label: `${days}d remaining`, color: days <= 7 ? '#F59E0B' : '#22C55E' }
}

export function MilestoneOverviewTab({ milestone: mProp, members }: MilestoneOverviewTabProps) {
  const m = { ...mProp }
  if (m.status === 'upcoming' && m.start_date) {
    const start = new Date(m.start_date.split('T')[0] + 'T00:00:00')
    if (start <= new Date()) m.status = 'in_progress'
  }

  const deliverables = m.milestone_deliverables ?? []
  const completedDeliverables = deliverables.filter(d => d.status === 'completed').length
  const taskLinks = m.milestone_task_links ?? []
  const completedTasks = taskLinks.filter(t => t.task?.status === 'done').length
  const daysInfo = getDaysRemaining(m.target_date)
  const openCriticalRisks = (m.milestone_risks ?? []).filter(r => r.status !== 'resolved' && r.severity === 'critical')
  const delayedDeps = (m.milestone_dependencies ?? []).filter(dep => dep.depends_on?.health === 'delayed' || dep.depends_on?.status !== 'completed')

  const taskProgress = taskLinks.length > 0 ? Math.round((completedTasks / taskLinks.length) * 100) : 0
  const deliverableProgress = deliverables.length > 0 ? Math.round((completedDeliverables / deliverables.length) * 100) : 0

  // Supporting members
  const supportingMembers = members.filter(mem => (m.supporting_member_ids ?? []).includes(mem.id))

  return (
    <div className="p-5 space-y-6 overflow-y-auto h-full">

      {/* Progress rings */}
      <div className="flex items-center justify-around p-4 bg-white/[0.02] rounded-xl border border-white/[0.06]">
        <div className="flex flex-col items-center gap-2">
          <MilestoneProgressRing value={m.progress} size={76} color={m.health === 'delayed' ? '#EF4444' : m.health === 'at_risk' ? '#F59E0B' : '#22C55E'} label={`${m.progress}%`} subLabel="Overall" />
          <span className="text-[10px] font-mona text-white/40 text-center">Overall</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <MilestoneProgressRing value={taskProgress} size={64} color="#60A5FA" label={`${taskProgress}%`} subLabel="Tasks" />
          <span className="text-[10px] font-mona text-white/40 text-center">Tasks</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <MilestoneProgressRing value={deliverableProgress} size={64} color="#7B2FFF" label={`${deliverableProgress}%`} subLabel="Deliv." />
          <span className="text-[10px] font-mona text-white/40 text-center">Deliverables</span>
        </div>
        {daysInfo && (
          <div className="flex flex-col items-center gap-2">
            <div className="w-16 h-16 rounded-full border-2 flex items-center justify-center flex-col" style={{ borderColor: daysInfo.color + '40', background: daysInfo.color + '10' }}>
              <span className="font-lexend font-bold text-[18px] leading-none" style={{ color: daysInfo.color }}>{daysInfo.value}</span>
              <span className="font-mona text-[8px]" style={{ color: daysInfo.color + 'aa' }}>days</span>
            </div>
            <span className="text-[10px] font-mona text-white/40 text-center">{daysInfo.value === 0 ? 'Due Today' : daysInfo.label.includes('overdue') ? 'Overdue' : 'Remaining'}</span>
          </div>
        )}
      </div>

      {/* Dependency warnings */}
      {delayedDeps.length > 0 && (
        <div className="p-3 rounded-xl bg-[#F59E0B]/[0.06] border border-[#F59E0B]/20 space-y-2">
          <div className="flex items-center gap-2 text-[#F59E0B]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-lexend font-semibold text-[13px]">Dependency Warning</span>
          </div>
          {delayedDeps.map(dep => (
            <p key={dep.id} className="text-[12px] font-mona text-[#F59E0B]/80 pl-6">
              <strong>{dep.depends_on?.name}</strong> is {dep.depends_on?.health === 'delayed' ? 'delayed' : 'not yet completed'} and may affect this milestone.
            </p>
          ))}
        </div>
      )}

      {/* Critical risks */}
      {openCriticalRisks.length > 0 && (
        <div className="p-3 rounded-xl bg-[#EF4444]/[0.06] border border-[#EF4444]/20 space-y-2">
          <div className="flex items-center gap-2 text-[#EF4444]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-lexend font-semibold text-[13px]">{openCriticalRisks.length} Critical Risk{openCriticalRisks.length > 1 ? 's' : ''} Open</span>
          </div>
          {openCriticalRisks.map(r => (
            <p key={r.id} className="text-[12px] font-mona text-[#EF4444]/80 pl-6">{r.title}</p>
          ))}
        </div>
      )}

      {/* Objective */}
      {m.objective && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-lexend font-semibold text-white/30 uppercase tracking-widest flex items-center gap-2">
            <Target className="w-3.5 h-3.5" />
            Objective
          </h4>
          <div className="text-[14px] font-mona text-white/70 leading-relaxed whitespace-pre-wrap break-words">{m.objective}</div>
        </div>
      )}

      {m.description && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-lexend font-semibold text-white/30 uppercase tracking-widest">Description</h4>
          <div className="text-[13px] font-mona text-white/50 leading-relaxed whitespace-pre-wrap break-words">{m.description}</div>
        </div>
      )}

      {/* Accountability */}
      <div className="space-y-3">
        <h4 className="text-[11px] font-lexend font-semibold text-white/30 uppercase tracking-widest flex items-center gap-2">
          <Users className="w-3.5 h-3.5" />
          Accountability
        </h4>
        {/* Owner */}
        <div className="flex items-center gap-3 p-3 bg-white/[0.03] rounded-xl border border-white/[0.06]">
          {m.owner?.avatar_url ? (
            <img src={m.owner.avatar_url} alt={m.owner.full_name ?? ''} className="w-9 h-9 rounded-full border border-[#7B2FFF]/30 object-cover shrink-0" />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#7B2FFF]/20 flex items-center justify-center text-[13px] font-bold text-[#a78bfa] shrink-0">
              {m.owner?.full_name?.[0] ?? '?'}
            </div>
          )}
          <div>
            <p className="text-[13px] font-lexend font-semibold text-white">{m.owner?.full_name ?? 'Unassigned'}</p>
            <p className="text-[10px] font-mona text-[#7B2FFF] uppercase tracking-wider">Milestone Owner</p>
          </div>
        </div>
        {/* Supporting */}
        {supportingMembers.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {supportingMembers.map(mem => (
              <div key={mem.id} className="flex items-center gap-1.5 px-2.5 py-1 bg-white/[0.03] rounded-lg border border-white/[0.06]">
                {mem.avatar_url ? (
                  <img src={mem.avatar_url} alt={mem.full_name ?? ''} className="w-4.5 h-4.5 rounded-full object-cover" />
                ) : (
                  <div className="w-4.5 h-4.5 rounded-full bg-white/10 flex items-center justify-center text-[8px] text-white/50">{mem.full_name?.[0]}</div>
                )}
                <span className="text-[11px] font-mona text-white/60">{mem.full_name}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Schedule */}
      <div className="space-y-3">
        <h4 className="text-[11px] font-lexend font-semibold text-white/30 uppercase tracking-widest flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5" />
          Schedule
        </h4>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Start Date',    value: formatDate(m.start_date) },
            { label: 'Target Date',   value: formatDate(m.target_date) },
            { label: 'Duration',      value: getDuration(m.start_date, m.target_date) },
            { label: 'Status',        value: m.status.replace('_', ' ') },
          ].map(({ label, value }) => (
            <div key={label} className="p-3 bg-white/[0.02] rounded-lg border border-white/[0.05]">
              <p className="text-[10px] font-mona text-white/30 uppercase tracking-wider mb-1">{label}</p>
              <p className="text-[13px] font-lexend font-semibold text-white capitalize">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Connected tasks summary */}
      <div className="space-y-2">
        <h4 className="text-[11px] font-lexend font-semibold text-white/30 uppercase tracking-widest flex items-center gap-2">
          <TrendingUp className="w-3.5 h-3.5" />
          Connected Tasks
        </h4>
        <div className="flex items-center gap-3 p-3 bg-white/[0.02] rounded-xl border border-white/[0.05]">
          <div className="flex-1">
            <div className="flex justify-between text-[12px] font-mona mb-1.5">
              <span className="text-white/40">Completion</span>
              <span className="text-white">{completedTasks}/{taskLinks.length}</span>
            </div>
            <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
              <div className="h-full bg-[#60A5FA] rounded-full transition-all" style={{ width: `${taskProgress}%` }} />
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}
