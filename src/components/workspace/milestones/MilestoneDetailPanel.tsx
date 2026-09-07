'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, LayoutTemplate, CheckSquare, AlertTriangle, Activity, Target, Clock, GripVertical } from 'lucide-react'
import type { Milestone } from '@/types/milestone.types'

import { MilestoneOverviewTab } from './MilestoneOverviewTab'
import { MilestoneDeliverablesTab } from './MilestoneDeliverablesTab'
import { MilestoneRisksTab } from './MilestoneRisksTab'
import { MilestoneUpdatesTab } from './MilestoneUpdatesTab'
import { MilestoneActivityTab } from './MilestoneActivityTab'
import { MilestoneCommentPanel } from './MilestoneCommentPanel'
import { MilestoneHealthBadge, MilestoneStatusBadge } from './MilestoneBadges'

type TabType = 'overview' | 'deliverables' | 'risks' | 'updates' | 'activity'

interface MilestoneDetailPanelProps {
  milestoneId: string | null
  workspaceId: string
  myRole: string
  currentUserId: string
  members: Array<{ id: string; full_name: string | null; avatar_url: string | null }>
  onClose: () => void
  onRefreshList: () => void
}

export function MilestoneDetailPanel({ milestoneId, workspaceId, myRole, currentUserId, members, onClose, onRefreshList }: MilestoneDetailPanelProps) {
  const [milestone, setMilestone] = useState<Milestone | null>(null)
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [loading, setLoading] = useState(false)
  const [rightWidth, setRightWidth] = useState(380)
  const isDragging = useRef(false)

  const fetchMilestone = async (id: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${id}`)
      if (res.ok) {
        const data = await res.json()
        setMilestone(data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (milestoneId) {
      fetchMilestone(milestoneId)
      setActiveTab('overview')
      document.body.style.overflow = 'hidden'
    } else {
      setMilestone(null)
      document.body.style.overflow = 'auto'
    }
    return () => { document.body.style.overflow = 'auto' }
  }, [milestoneId, workspaceId])

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return
      const newWidth = window.innerWidth - e.clientX
      if (newWidth >= 300 && newWidth <= 800) {
        setRightWidth(newWidth)
      }
    }
    const handleMouseUp = () => {
      if (isDragging.current) {
        isDragging.current = false
        document.body.style.cursor = 'default'
      }
    }
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [])

  const handleRefresh = () => {
    if (milestoneId) {
      fetchMilestone(milestoneId)
      onRefreshList()
    }
  }

  return (
    <AnimatePresence>
      {milestoneId && (
        <>
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-md"
          />
          <motion.div 
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 bottom-0 z-[70] w-full sm:w-[95%] lg:w-[85%] max-w-none 2xl:max-w-[1600px] bg-[#0A0A0A] border-l border-white/[0.08] shadow-2xl flex font-[Manrope,sans-serif]"
          >
            {/* Left Partition: Details & Tabs */}
            <div className="flex-1 flex flex-col min-w-0 bg-[#0A0A0A]">
              
              {/* Header */}
              <div className="px-6 py-5 border-b border-white/[0.04] shrink-0 bg-[#0D0D0D]">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-8 h-8 rounded-sm bg-white/[0.05] border border-white/10 flex items-center justify-center">
                        <Target className="w-4 h-4 text-white" />
                      </div>
                      <h2 className="text-[20px] font-bold text-white truncate">
                        {loading ? 'Loading...' : milestone?.name}
                      </h2>
                    </div>
                    {milestone && (
                      <div className="flex items-center gap-2">
                        <MilestoneStatusBadge status={milestone.status} />
                        <MilestoneHealthBadge health={milestone.health} />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {(myRole === 'owner' || myRole === 'admin') && milestone && (
                      <button 
                        onClick={async () => {
                          if (!confirm('Are you sure you want to delete this milestone?')) return;
                          try {
                            const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${milestone.id}`, { method: 'DELETE' })
                            if (res.ok) {
                              onRefreshList()
                              onClose()
                            }
                          } catch (err) {}
                        }}
                        className="px-3 py-1.5 text-[12px] font-bold text-[#EF4444] bg-[#EF4444]/10 hover:bg-[#EF4444]/20 rounded-sm transition-colors"
                      >
                        Delete
                      </button>
                    )}
                    <button onClick={onClose} className="p-2 text-white/30 hover:text-white transition-colors rounded-sm hover:bg-white/5">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-6 mt-6 overflow-x-auto custom-scrollbar">
                  {[
                    { id: 'overview', label: 'Overview', icon: LayoutTemplate },
                    { id: 'deliverables', label: 'Deliverables', icon: CheckSquare },
                    { id: 'risks', label: 'Risks', icon: AlertTriangle },
                    { id: 'updates', label: 'Updates', icon: Activity },
                    { id: 'activity', label: 'Activity', icon: Clock },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as TabType)}
                      className={`flex items-center gap-2 pb-3 border-b-2 transition-colors text-[13px] font-lexend font-semibold shrink-0 whitespace-nowrap ${
                        activeTab === tab.id 
                          ? 'border-[#7B2FFF] text-white' 
                          : 'border-transparent text-white/40 hover:text-white/70'
                      }`}
                    >
                      <tab.icon className="w-4 h-4" />
                      {tab.label}
                      {milestone && tab.id === 'risks' && (milestone.milestone_risks?.filter(r => r.status !== 'resolved').length ?? 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#EF4444]/20 text-[#EF4444] text-[10px] ml-1">
                          {milestone.milestone_risks?.filter(r => r.status !== 'resolved').length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab Content */}
              <div className="flex-1 overflow-hidden relative">
                {loading || !milestone ? (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-6 h-6 border-2 border-[#7B2FFF] border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <>
                    {activeTab === 'overview' && <MilestoneOverviewTab milestone={milestone} members={members} />}
                    {activeTab === 'deliverables' && <MilestoneDeliverablesTab milestone={milestone} workspaceId={workspaceId} myRole={myRole} onRefresh={handleRefresh} />}
                    {activeTab === 'risks' && <MilestoneRisksTab milestone={milestone} workspaceId={workspaceId} myRole={myRole} onRefresh={handleRefresh} />}
                    {activeTab === 'updates' && <MilestoneUpdatesTab milestone={milestone} workspaceId={workspaceId} myRole={myRole} onRefresh={handleRefresh} />}
                    {activeTab === 'activity' && <MilestoneActivityTab milestone={milestone} />}
                  </>
                )}
              </div>
            </div>

            {/* Right Partition: Comments with Resize Handle */}
            <div 
              className="relative shrink-0 hidden md:block bg-[#0A0A0A]"
              style={{ width: `${rightWidth}px` }}
            >
              {/* Resize handle */}
              <div 
                className="absolute top-0 bottom-0 left-0 w-2 -ml-1 cursor-col-resize z-10 group flex items-center justify-center hover:bg-white/5 transition-colors"
                onMouseDown={(e) => {
                  isDragging.current = true
                  document.body.style.cursor = 'col-resize'
                  e.preventDefault()
                }}
              >
                <div className="w-[1px] h-full bg-white/[0.04] group-hover:bg-[#7B2FFF]/50" />
                <GripVertical className="absolute w-3 h-4 text-white/20 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
              </div>

              {milestone && (
                <MilestoneCommentPanel 
                  milestone={milestone} 
                  workspaceId={workspaceId} 
                  myRole={myRole} 
                  currentUserId={currentUserId} 
                />
              )}
            </div>
            
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
