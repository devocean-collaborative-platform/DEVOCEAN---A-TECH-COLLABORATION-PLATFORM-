'use client'

import React, { useState, useEffect } from 'react'
import { Plus, Target, Search, Filter, Calendar } from 'lucide-react'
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

  const fetchMilestones = async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones`)
      if (res.ok) {
        const data = await res.json()
        setMilestones(data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMilestones()
  }, [workspaceId])

  // Stats calculation
  const activeMilestones = milestones.filter(m => m.status !== 'archived')
  const completedCount = activeMilestones.filter(m => m.status === 'completed').length
  const delayedCount = activeMilestones.filter(m => m.health === 'delayed').length
  const atRiskCount = activeMilestones.filter(m => m.health === 'at_risk').length
  
  const overallProgress = activeMilestones.length > 0
    ? Math.round(activeMilestones.reduce((acc, m) => acc + m.progress, 0) / activeMilestones.length)
    : 0

  // Filtering
  const filteredMilestones = milestones.filter(m => {
    if (statusFilter === 'active' && m.status === 'archived') return false
    if (statusFilter === 'completed' && m.status !== 'completed') return false
    if (statusFilter === 'at_risk' && m.health !== 'at_risk' && m.health !== 'delayed') return false
    
    if (search && !m.name.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  return (
    <div className="h-full flex flex-col bg-[#050505]">
      {/* Header & Stats */}
      <div className="p-6 md:p-8 shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/[0.04]">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7B2FFF]/20 to-[#60A5FA]/20 border border-white/10 flex items-center justify-center">
              <Target className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-[24px] font-lexend font-bold text-white tracking-tight">Milestones</h1>
              <p className="text-[13px] font-mona text-white/40">Track major project outcomes and overall health.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-6 px-6 py-3 rounded-2xl bg-[#0A0A0A] border border-white/[0.06]">
            <div className="flex items-center gap-3">
              <MilestoneProgressRing value={overallProgress} size={48} strokeWidth={4} />
              <div>
                <p className="text-[11px] font-mona text-white/40 uppercase tracking-wider">Overall</p>
                <p className="text-[14px] font-lexend font-bold text-white">{overallProgress}%</p>
              </div>
            </div>
            <div className="w-px h-8 bg-white/10" />
            <div>
              <p className="text-[11px] font-mona text-white/40 uppercase tracking-wider mb-0.5">Active</p>
              <p className="text-[14px] font-lexend font-bold text-white">{activeMilestones.length}</p>
            </div>
            <div className="w-px h-8 bg-white/10" />
            <div>
              <p className="text-[11px] font-mona text-[#EF4444]/60 uppercase tracking-wider mb-0.5">Delayed</p>
              <p className="text-[14px] font-lexend font-bold text-[#EF4444]">{delayedCount}</p>
            </div>
          </div>

          {(myRole === 'owner' || myRole === 'admin') && (
            <button
              onClick={() => setShowCreate(true)}
              className="px-5 py-3 rounded-xl bg-[#7B2FFF] text-white text-[13px] font-lexend font-semibold hover:bg-[#6920e0] transition-colors flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Create
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8">
        
        {/* Timeline Section */}
        {activeMilestones.length > 0 && (
          <section className="bg-[#0A0A0A] border border-white/[0.04] rounded-2xl p-6">
            <h2 className="text-[13px] font-lexend font-bold text-white/70 uppercase tracking-widest mb-6 flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Project Timeline
            </h2>
            <MilestoneTimeline 
              milestones={activeMilestones} 
              onMilestoneClick={(m) => setSelectedMilestoneId(m.id)} 
            />
          </section>
        )}

        {/* List Section */}
        <section>
          {/* Filters */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 bg-white/[0.03] border border-white/[0.08] rounded-lg p-1">
              <button 
                onClick={() => setStatusFilter('active')}
                className={`px-4 py-1.5 rounded text-[12px] font-lexend font-semibold transition-colors ${statusFilter === 'active' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/70'}`}
              >
                Active
              </button>
              <button 
                onClick={() => setStatusFilter('at_risk')}
                className={`px-4 py-1.5 rounded text-[12px] font-lexend font-semibold transition-colors ${statusFilter === 'at_risk' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/70'}`}
              >
                At Risk / Delayed
              </button>
              <button 
                onClick={() => setStatusFilter('completed')}
                className={`px-4 py-1.5 rounded text-[12px] font-lexend font-semibold transition-colors ${statusFilter === 'completed' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/70'}`}
              >
                Completed
              </button>
            </div>
            
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search milestones..."
                className="pl-9 pr-4 py-2 bg-[#0A0A0A] border border-white/[0.08] rounded-xl text-[13px] font-mona text-white placeholder-white/30 outline-none focus:border-[#7B2FFF]/50 w-[250px]"
              />
            </div>
          </div>

          {/* Cards Grid */}
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="w-8 h-8 border-2 border-[#7B2FFF] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filteredMilestones.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center bg-[#0A0A0A] border border-white/[0.04] rounded-2xl">
              <Target className="w-8 h-8 text-white/20 mb-4" />
              <p className="text-[15px] font-lexend font-bold text-white/70">No milestones found</p>
              <p className="text-[13px] font-mona text-white/40 mt-1">Adjust your filters or create a new milestone.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredMilestones.map(m => (
                <MilestoneCard 
                  key={m.id} 
                  milestone={m} 
                  onClick={() => setSelectedMilestoneId(m.id)} 
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modals & Panels */}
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
