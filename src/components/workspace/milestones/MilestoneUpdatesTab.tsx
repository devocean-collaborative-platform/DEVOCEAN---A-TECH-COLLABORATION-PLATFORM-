'use client'

import React, { useState } from 'react'
import { Plus, MessageSquare, Loader2, Clock } from 'lucide-react'
import type { Milestone } from '@/types/milestone.types'
import toast from 'react-hot-toast'
import { MilestoneHealthBadge } from './MilestoneBadges'

interface MilestoneUpdatesTabProps {
  milestone: Milestone
  workspaceId: string
  myRole: string
  onRefresh: () => void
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
  
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function MilestoneUpdatesTab({ milestone: m, workspaceId, myRole, onRefresh }: MilestoneUpdatesTabProps) {
  const updates = m.milestone_updates ?? []
  const [showAddForm, setShowAddForm] = useState(false)
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)

  const canEdit = myRole === 'owner' || myRole === 'admin'

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim()) return
    setSaving(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/updates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          content, 
          progress_snapshot: m.progress, 
          health_snapshot: m.health 
        }),
      })
      if (!res.ok) throw new Error()
      toast.success('Update posted')
      setContent('')
      setShowAddForm(false)
      onRefresh()
    } catch {
      toast.error('Failed to post update')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-5 space-y-6 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[14px] font-lexend font-bold text-white">Project Updates</p>
          <p className="text-[11px] font-mona text-white/30">Official status updates from the owner</p>
        </div>
        {canEdit && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-white text-[12px] font-lexend font-semibold hover:bg-white/10 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Post Update
          </button>
        )}
      </div>

      {showAddForm && (
        <form onSubmit={handlePost} className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-3">
          <textarea
            autoFocus
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="Share an update on the milestone's progress..."
            rows={3}
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-[13px] font-mona text-white placeholder-white/20 outline-none resize-none focus:border-white/20"
          />
          <div className="flex items-center gap-2 text-[11px] font-mona text-white/30">
            <Clock className="w-3.5 h-3.5" />
            Current progress ({m.progress}%) and health will be snapshotted with this update.
          </div>
          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={saving} className="flex-1 py-2 rounded-lg bg-white/10 text-white text-[13px] font-lexend font-semibold hover:bg-white/20 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Post Update
            </button>
            <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 rounded-lg border border-white/10 text-white/50 text-[13px] font-lexend hover:text-white transition-colors">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {updates.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-10 h-10 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-3">
              <MessageSquare className="w-5 h-5 text-white/20" />
            </div>
            <p className="text-[13px] font-mona text-white/30">No updates yet</p>
            <p className="text-[11px] font-mona text-white/20 mt-1">Project status updates will appear here</p>
          </div>
        ) : (
          <div className="relative border-l border-white/10 ml-4 space-y-6 pb-4">
            {updates.map((update, idx) => (
              <div key={update.id} className="relative pl-6">
                {/* Timeline dot */}
                <div className="absolute left-[-5px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#0D0D0D] border-2 border-[#60A5FA]" />
                
                <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      {update.author?.avatar_url ? (
                        <img src={update.author.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-[10px] text-white">
                          {update.author?.full_name?.[0] ?? '?'}
                        </div>
                      )}
                      <span className="text-[13px] font-lexend font-semibold text-white/80">{update.author?.full_name}</span>
                      <span className="text-[11px] font-mona text-white/30 ml-2">{formatTimeAgo(update.created_at)}</span>
                    </div>
                    {update.health_snapshot && (
                      <MilestoneHealthBadge health={update.health_snapshot} size="sm" />
                    )}
                  </div>
                  
                  <p className="text-[13px] font-mona text-white/70 leading-relaxed whitespace-pre-wrap">
                    {update.content}
                  </p>
                  
                  {update.progress_snapshot !== null && (
                    <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center gap-2">
                      <span className="text-[11px] font-mona text-white/30">Progress at time of update:</span>
                      <div className="flex-1 max-w-[100px] h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                        <div className="h-full bg-[#60A5FA]" style={{ width: `${update.progress_snapshot}%` }} />
                      </div>
                      <span className="text-[11px] font-mona text-white/50">{update.progress_snapshot}%</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
