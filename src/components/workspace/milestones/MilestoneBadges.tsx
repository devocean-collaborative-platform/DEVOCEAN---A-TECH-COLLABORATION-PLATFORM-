'use client'

import React from 'react'
import type { MilestoneHealth, MilestoneStatus, MilestonePriority, RiskSeverity } from '@/types/milestone.types'

// ── Health Badge ─────────────────────────────────────────────────────────────

interface MilestoneHealthBadgeProps {
  health: MilestoneHealth
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const HEALTH_CONFIG: Record<MilestoneHealth, { label: string; dot: string; text: string; bg: string; border: string }> = {
  on_track:  { label: 'On Track',  dot: 'bg-[#22C55E]', text: 'text-[#22C55E]', bg: 'bg-[#22C55E]/10', border: 'border-[#22C55E]/20' },
  at_risk:   { label: 'At Risk',   dot: 'bg-[#F59E0B]', text: 'text-[#F59E0B]', bg: 'bg-[#F59E0B]/10', border: 'border-[#F59E0B]/20' },
  delayed:   { label: 'Delayed',   dot: 'bg-[#EF4444]', text: 'text-[#EF4444]', bg: 'bg-[#EF4444]/10', border: 'border-[#EF4444]/20' },
  completed: { label: 'Completed', dot: 'bg-[#7B2FFF]', text: 'text-[#a78bfa]', bg: 'bg-[#7B2FFF]/10', border: 'border-[#7B2FFF]/20' },
}

const SIZE_CLASSES = {
  sm: 'px-2 py-0.5 text-[10px] gap-1.5',
  md: 'px-2.5 py-1 text-[11px] gap-1.5',
  lg: 'px-3 py-1.5 text-[12px] gap-2',
}

const DOT_SIZE = { sm: 'w-1.5 h-1.5', md: 'w-2 h-2', lg: 'w-2.5 h-2.5' }

export function MilestoneHealthBadge({ health, size = 'md', className = '' }: MilestoneHealthBadgeProps) {
  const cfg = HEALTH_CONFIG[health]
  return (
    <span className={`inline-flex items-center font-lexend font-semibold rounded-full border ${cfg.bg} ${cfg.border} ${cfg.text} ${SIZE_CLASSES[size]} ${className}`}>
      <span className={`rounded-full shrink-0 ${cfg.dot} ${DOT_SIZE[size]}`} />
      {cfg.label}
    </span>
  )
}

// ── Priority Badge ───────────────────────────────────────────────────────────

interface MilestonePriorityBadgeProps {
  priority: MilestonePriority
  size?: 'sm' | 'md'
  className?: string
}

const PRIORITY_CONFIG: Record<MilestonePriority, { label: string; text: string; bg: string; border: string }> = {
  low:      { label: 'Low',      text: 'text-white/50', bg: 'bg-white/5',          border: 'border-white/10' },
  medium:   { label: 'Medium',   text: 'text-[#60A5FA]', bg: 'bg-[#60A5FA]/10',   border: 'border-[#60A5FA]/20' },
  high:     { label: 'High',     text: 'text-[#F59E0B]', bg: 'bg-[#F59E0B]/10',   border: 'border-[#F59E0B]/20' },
  critical: { label: 'Critical', text: 'text-[#EF4444]', bg: 'bg-[#EF4444]/10',   border: 'border-[#EF4444]/20' },
}

export function MilestonePriorityBadge({ priority, size = 'md', className = '' }: MilestonePriorityBadgeProps) {
  const cfg = PRIORITY_CONFIG[priority]
  const sz = size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
  return (
    <span className={`inline-flex items-center font-lexend font-bold rounded border uppercase tracking-wider ${cfg.bg} ${cfg.border} ${cfg.text} ${sz} ${className}`}>
      {cfg.label}
    </span>
  )
}

// ── Risk Severity Badge ──────────────────────────────────────────────────────

interface RiskSeverityBadgeProps {
  severity: RiskSeverity
  className?: string
}

const SEVERITY_CONFIG: Record<RiskSeverity, { label: string; text: string; bg: string; border: string }> = {
  low:      { label: 'Low',      text: 'text-[#22C55E]', bg: 'bg-[#22C55E]/10', border: 'border-[#22C55E]/20' },
  medium:   { label: 'Medium',   text: 'text-[#F59E0B]', bg: 'bg-[#F59E0B]/10', border: 'border-[#F59E0B]/20' },
  high:     { label: 'High',     text: 'text-[#F97316]', bg: 'bg-[#F97316]/10', border: 'border-[#F97316]/20' },
  critical: { label: 'Critical', text: 'text-[#EF4444]', bg: 'bg-[#EF4444]/10', border: 'border-[#EF4444]/20' },
}

export function RiskSeverityBadge({ severity, className = '' }: RiskSeverityBadgeProps) {
  const cfg = SEVERITY_CONFIG[severity]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-lexend font-bold rounded border uppercase tracking-wider ${cfg.bg} ${cfg.border} ${cfg.text} ${className}`}>
      {cfg.label}
    </span>
  )
}

// ── Status Badge ─────────────────────────────────────────────────────────────

interface MilestoneStatusBadgeProps {
  status: MilestoneStatus
  className?: string
}

const STATUS_CONFIG: Record<MilestoneStatus, { label: string; text: string; bg: string; border: string }> = {
  upcoming:    { label: 'Upcoming',    text: 'text-[#60A5FA]', bg: 'bg-[#60A5FA]/10', border: 'border-[#60A5FA]/20' },
  in_progress: { label: 'In Progress', text: 'text-[#7B2FFF]', bg: 'bg-[#7B2FFF]/10', border: 'border-[#7B2FFF]/20' },
  completed:   { label: 'Completed',   text: 'text-[#22C55E]', bg: 'bg-[#22C55E]/10', border: 'border-[#22C55E]/20' },
  archived:    { label: 'Archived',    text: 'text-white/30',  bg: 'bg-white/5',       border: 'border-white/10' },
}

export function MilestoneStatusBadge({ status, className = '' }: MilestoneStatusBadgeProps) {
  const cfg = STATUS_CONFIG[status]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-lexend font-semibold rounded border ${cfg.bg} ${cfg.border} ${cfg.text} ${className}`}>
      {cfg.label}
    </span>
  )
}

// ── Utility: health color for timeline bars ──────────────────────────────────
export function getHealthColor(health: MilestoneHealth): string {
  switch (health) {
    case 'on_track':  return '#22C55E'
    case 'at_risk':   return '#F59E0B'
    case 'delayed':   return '#EF4444'
    case 'completed': return '#7B2FFF'
    default:          return '#60A5FA'
  }
}
