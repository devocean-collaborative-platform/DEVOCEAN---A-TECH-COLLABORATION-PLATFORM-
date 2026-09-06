'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Plus, Target, Search, Calendar } from 'lucide-react'
import type { Milestone } from '@/types/milestone.types'
import { MilestoneCard } from './MilestoneCard'
import { MilestoneTimeline } from './MilestoneTimeline'
import { CreateMilestoneModal } from './CreateMilestoneModal'
import { MilestoneDetailPanel } from './MilestoneDetailPanel'
import { MilestoneProgressRing } from './MilestoneProgressRing'

interface MilestoneDashboardProps {
  workspaceId: string
  myRole: string
  currentUserId: string
  members: Array<{ id: string; full_name: string | null; avatar_url: string | null }>
}

export function MilestoneDashboard({ workspaceId, myRole, currentUserId, members }: MilestoneDashboardProps) {
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('active')
  const [showCreate, setShowCreate] = useState(false)
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string | null>(null)

  const fetchMilestones = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones`)
      if (res.ok) {
        const data = await res.json()
        setMilestones(Array.isArray(data) ? data : [])
      }
    } catch (err) {
      console.error('[MilestoneDashboard] fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [workspaceId])

  useEffect(() => {
    fetchMilestones()
  }, [fetchMilestones])

  const activeMilestones = milestones.filter(m => m.status !== 'archived')
  const delayedCount = activeMilestones.filter(m => m.health === 'delayed').length

  const overallProgress = activeMilestones.length > 0
    ? Math.round(activeMilestones.reduce((acc, m) => acc + (m.progress ?? 0), 0) / activeMilestones.length)
    : 0

  const filteredMilestones = milestones.filter(m => {
    if (statusFilter === 'active' && (m.status === 'archived' || m.status === 'completed')) return false
    if (statusFilter === 'completed' && m.status !== 'completed') return false
    if (statusFilter === 'at_risk' && m.health !== 'at_risk' && m.health !== 'delayed') return false
    if (search && !m.name.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const canCreate = myRole === 'owner' || myRole === 'admin'

  return (
    <div className="h-full flex flex-col bg-[#050505] font-[Manrope,sans-serif]">

      {/* ── Header ── */}
      <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-gradient-to-br from-[#7B2FFF]/20 to-[#60A5FA]/20 border border-white/10 flex items-center justify-center shrink-0">
            <Target className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-[18px] sm:text-[22px] font-bold text-white tracking-tight leading-tight">Milestones</h1>
            <p className="text-[11px] text-white/40">Track major project outcomes and overall health.</p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Stats bar */}
          <div className="flex items-center gap-4 px-4 py-2.5 rounded-md bg-[#0A0A0A] border border-white/[0.06]">
            <div className="flex items-center gap-2">
              <MilestoneProgressRing value={overallProgress} size={36} strokeWidth={3} />
              <div>
                <p className="text-[9px] text-white/40 uppercase tracking-wider">Overall</p>
                <p className="text-[13px] font-bold text-white leading-tight">{overallProgress}%</p>
              </div>
            </div>
            <div className="w-px h-6 bg-white/10" />
            <div>
              <p className="text-[9px] text-white/40 uppercase tracking-wider">Active</p>
              <p className="text-[13px] font-bold text-white leading-tight">{activeMilestones.length}</p>
            </div>
            <div className="w-px h-6 bg-white/10" />
            <div>
              <p className="text-[9px] text-[#EF4444]/70 uppercase tracking-wider">Delayed</p>
              <p className="text-[13px] font-bold text-[#EF4444] leading-tight">{delayedCount}</p>
            </div>
          </div>

          {canCreate && (
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2.5 rounded-md bg-[#7B2FFF] text-white text-[13px] font-semibold hover:bg-[#6920e0] transition-colors flex items-center gap-2 shrink-0"
            >
              <Plus className="w-4 h-4" />
              Create
            </button>
          )}
        </div>
      </div>

      {/* ── Main Scrollable Content ── */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">

        {/* Timeline */}
        {activeMilestones.length > 0 && (
          <section className="bg-[#0A0A0A] border border-white/[0.05] rounded-md p-4 sm:p-5">
            <h2 className="text-[11px] font-bold text-white/50 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5" />
              Project Timeline
            </h2>
            <div className="min-h-[220px] overflow-x-auto">
              <MilestoneTimeline
                milestones={activeMilestones}
                onMilestoneClick={(m) => setSelectedMilestoneId(m.id)}
              />
            </div>
          </section>
        )}

        {/* Filter row */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.07] rounded-md p-1 w-full sm:w-auto">
            {(['active', 'at_risk', 'completed'] as const).map(f => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${statusFilter === f ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/70'}`}
              >
                {f === 'at_risk' ? 'At Risk / Delayed' : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search milestones..."
              className="w-full pl-9 pr-4 py-2 bg-[#0A0A0A] border border-white/[0.07] rounded-md text-[12px] text-white placeholder-white/30 outline-none focus:border-[#7B2FFF]/50"
            />
          </div>
        </div>

        {/* Cards */}
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-7 h-7 border-2 border-[#7B2FFF] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredMilestones.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center bg-[#0A0A0A] border border-white/[0.05] rounded-md">
            <Target className="w-8 h-8 text-white/15 mb-3" />
            <p className="text-[14px] font-bold text-white/60">No milestones found</p>
            <p className="text-[12px] text-white/30 mt-1">
              {canCreate ? 'Click "+ Create" to add your first milestone.' : 'Adjust your filters or ask an admin to create one.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredMilestones.map(m => (
              <MilestoneCard
                key={m.id}
                milestone={m}
                onClick={() => setSelectedMilestoneId(m.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      <CreateMilestoneModal
        isOpen={showCreate}
        onClose={() => setShowCreate(false)}
        workspaceId={workspaceId}
        members={members}
        onSuccess={() => {
          setShowCreate(false)
          fetchMilestones()
        }}
      />

      <MilestoneDetailPanel
        milestoneId={selectedMilestoneId}
        workspaceId={workspaceId}
        myRole={myRole}
        currentUserId={currentUserId}
        members={members}
        onClose={() => setSelectedMilestoneId(null)}
        onRefreshList={fetchMilestones}
      />
    </div>
  )
}
