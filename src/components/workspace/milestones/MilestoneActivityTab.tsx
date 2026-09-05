'use client'

import React from 'react'
import { Activity, Clock } from 'lucide-react'
import type { Milestone, MilestoneActivity } from '@/types/milestone.types'

interface MilestoneActivityTabProps {
  milestone: Milestone
}

function formatTimeAgo(dateString: string) {
  const date = new Date(dateString)
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)
  
  if (diffInSeconds < 60) return 'just now'
  
  const diffInMinutes = Math.floor(diffInSeconds / 60)
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`
  
  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) return `${diffInHours}h ago`
  
  const diffInDays = Math.floor(diffInHours / 24)
  if (diffInDays < 7) return `${diffInDays}d ago`
  
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function renderActionText(activity: any) {
  const actor = activity.actor?.full_name || 'System'
  const action = activity.action
  const entity = activity.entity_type
  
  switch (action) {
    case 'created':
      return <><span className="font-semibold text-white/80">{actor}</span> created the milestone</>
    case 'health_changed':
      return <><span className="font-semibold text-white/80">{actor}</span> changed health from <span className="text-white/60">{activity.previous_value?.replace('_', ' ')}</span> to <span className="text-white/60">{activity.new_value?.replace('_', ' ')}</span></>
    case 'status_changed':
      return <><span className="font-semibold text-white/80">{actor}</span> changed status to <span className="text-white/60">{activity.new_value?.replace('_', ' ')}</span></>
    case 'completed':
      return <><span className="font-semibold text-white/80">{actor}</span> completed the milestone</>
    case 'target_date_changed':
      return <><span className="font-semibold text-white/80">{actor}</span> changed target date to <span className="text-white/60">{activity.new_value}</span></>
    case 'owner_changed':
      return <><span className="font-semibold text-white/80">{actor}</span> reassigned the milestone</>
    case 'priority_changed':
      return <><span className="font-semibold text-white/80">{actor}</span> changed priority to <span className="text-white/60">{activity.new_value}</span></>
    case 'deliverable_completed':
      return <><span className="font-semibold text-white/80">{actor}</span> completed deliverable: <span className="text-white/60">{activity.new_value}</span></>
    case 'deliverable_added':
      return <><span className="font-semibold text-white/80">{actor}</span> added deliverable: <span className="text-white/60">{activity.new_value}</span></>
    case 'risk_created':
      return <><span className="font-semibold text-white/80">{actor}</span> reported a risk: <span className="text-white/60">{activity.new_value}</span></>
    case 'risk_resolved':
      return <><span className="font-semibold text-white/80">{actor}</span> resolved a risk: <span className="text-white/60">{activity.new_value}</span></>
    case 'update_posted':
      return <><span className="font-semibold text-white/80">{actor}</span> posted a project update</>
    default:
      return <><span className="font-semibold text-white/80">{actor}</span> performed action: {action}</>
  }
}

export function MilestoneActivityTab({ milestone: m }: MilestoneActivityTabProps) {
  const activities = m.milestone_activity ?? []

  return (
    <div className="p-5 space-y-6 overflow-y-auto h-full">
      <div>
        <p className="text-[14px] font-lexend font-bold text-white">Activity Log</p>
        <p className="text-[11px] font-mona text-white/30">Audit trail of all milestone events</p>
      </div>

      <div className="space-y-4">
        {activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-10 h-10 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-3">
              <Activity className="w-5 h-5 text-white/20" />
            </div>
            <p className="text-[13px] font-mona text-white/30">No activity yet</p>
          </div>
        ) : (
          <div className="relative border-l border-white/10 ml-4 space-y-6 pb-4">
            {activities.map((activity, idx) => (
              <div key={activity.id} className="relative pl-6">
                {/* Timeline dot */}
                <div className="absolute left-[-5px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#0D0D0D] border-2 border-white/20" />
                
                <div className="flex flex-col gap-1">
                  <p className="text-[13px] font-mona text-white/40">
                    {renderActionText(activity)}
                  </p>
                  <div className="flex items-center gap-1.5 text-[10px] font-mona text-white/20">
                    <Clock className="w-3 h-3" />
                    {formatTimeAgo(activity.created_at)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
