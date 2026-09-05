'use client'

import React, { useMemo } from 'react'
import type { Milestone } from '@/types/milestone.types'
import { getHealthColor } from './MilestoneBadges'

interface MilestoneTimelineProps {
  milestones: Milestone[]
  onMilestoneClick?: (m: Milestone) => void
}

function formatShortDate(d: string | null): string {
  if (!d) return '—'
  const date = new Date(d)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function MilestoneTimeline({ milestones, onMilestoneClick }: MilestoneTimelineProps) {
  const today = useMemo(() => new Date(), [])

  // Filter milestones with dates
  const dated = milestones.filter(m => m.start_date && m.target_date)

  if (dated.length === 0) {
    return (
      <div className="flex items-center justify-center h-20 text-white/20 font-mona text-sm">
        No milestones with date ranges to display
      </div>
    )
  }

  // Find overall min/max dates for the viewport
  const allDates = dated.flatMap(m => [new Date(m.start_date!), new Date(m.target_date!)])
  const minDate = new Date(Math.min(...allDates.map(d => d.getTime())))
  const maxDate = new Date(Math.max(...allDates.map(d => d.getTime())))

  // Add padding
  minDate.setDate(minDate.getDate() - 7)
  maxDate.setDate(maxDate.getDate() + 7)

  const totalDays = (maxDate.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24)
  const todayOffset = ((today.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24)) / totalDays * 100

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[600px]">
        {/* Month ruler */}
        <div className="relative h-6 mb-2 border-b border-white/[0.05]">
          {/* Today marker label */}
          {todayOffset >= 0 && todayOffset <= 100 && (
            <div
              className="absolute top-0 text-[10px] font-lexend text-[#60A5FA] -translate-x-1/2"
              style={{ left: `${todayOffset}%` }}
            >
              Today
            </div>
          )}
        </div>

        {/* Rows */}
        <div className="relative space-y-1.5">
          {/* Today line */}
          {todayOffset >= 0 && todayOffset <= 100 && (
            <div
              className="absolute top-0 bottom-0 w-px bg-[#60A5FA]/40 z-10 pointer-events-none"
              style={{ left: `${todayOffset}%` }}
            />
          )}

          {dated.map((m) => {
            const start   = new Date(m.start_date!)
            const end     = new Date(m.target_date!)
            const left    = ((start.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24)) / totalDays * 100
            const width   = ((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) / totalDays * 100
            const barColor = getHealthColor(m.health)
            const progressWidth = Math.min(width * (m.progress / 100), width)

            return (
              <div key={m.id} className="relative h-9 flex items-center group">
                {/* Label */}
                <div
                  className="absolute left-0 right-0 z-0"
                  style={{ left: 0, right: 0 }}
                >
                  {/* Background bar (track) */}
                  <div
                    className="absolute h-7 top-1 rounded-md cursor-pointer"
                    style={{
                      left: `${left}%`,
                      width: `${Math.max(width, 2)}%`,
                      background: `${barColor}15`,
                      border: `1px solid ${barColor}30`,
                    }}
                    onClick={() => onMilestoneClick?.(m)}
                    title={`${m.name} · ${m.progress}%`}
                  >
                    {/* Progress fill */}
                    <div
                      className="absolute left-0 top-0 bottom-0 rounded-l-md transition-all"
                      style={{
                        width: `${m.progress}%`,
                        background: `${barColor}40`,
                        borderRight: m.progress < 100 ? `1px solid ${barColor}` : 'none',
                      }}
                    />
                    {/* Name label inside bar */}
                    <div className="absolute inset-0 flex items-center px-2 overflow-hidden">
                      <span
                        className="text-[11px] font-lexend font-semibold truncate"
                        style={{ color: barColor }}
                      >
                        {m.name}
                      </span>
                      <span className="ml-auto text-[10px] font-mona shrink-0 ml-1 opacity-70" style={{ color: barColor }}>
                        {m.progress}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Date labels on hover */}
                <div
                  className="absolute text-[9px] font-mona text-white/30 opacity-0 group-hover:opacity-100 transition-opacity -bottom-3 pointer-events-none"
                  style={{ left: `${left}%` }}
                >
                  {formatShortDate(m.start_date)} → {formatShortDate(m.target_date)}
                </div>
              </div>
            )
          })}
        </div>

        {/* Dependency arrows — simplified indicator */}
        {dated.some(m => m.dependencies && m.dependencies.length > 0) && (
          <p className="mt-3 text-[10px] font-mona text-white/20 text-right">
            ↕ Dependencies exist — view in milestone detail
          </p>
        )}
      </div>
    </div>
  )
}
