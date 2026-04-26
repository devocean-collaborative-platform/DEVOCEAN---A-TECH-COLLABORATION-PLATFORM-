'use client'

import React, { useState } from 'react'
import { LifeBuoy, AlertCircle, ExternalLink, Image as ImageIcon, MapPin, CheckCircle2 } from 'lucide-react'
import Image from 'next/image'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils/cn'

interface FeedbackItem {
  id: string
  user_id: string
  type: 'feedback' | 'report'
  message: string
  attachment_url: string | null
  status: 'new' | 'reviewed' | 'resolved'
  created_at: string
  user: {
    full_name: string
    avatar_url: string | null
    primary_domain: string | null
  }
}

export function AdminFeedbackList({ initialData }: { initialData: any[] }) {
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>(initialData)
  const [filter, setFilter] = useState<'all' | 'feedback' | 'report'>('all')
  const [loadingId, setLoadingId] = useState<string | null>(null)

  const markAsReviewed = async (id: string) => {
    setLoadingId(id)
    try {
      const res = await fetch(`/api/admin/feedback/${id}`, { method: 'PATCH' })
      if (!res.ok) throw new Error('Failed to update')
      
      setFeedbacks(prev => prev.map(f => f.id === id ? { ...f, status: 'reviewed' } : f))
    } catch (e) {
      console.error(e)
    } finally {
      setLoadingId(null)
    }
  }

  const filtered = feedbacks.filter(f => filter === 'all' || f.type === filter)

  return (
    <div className="flex flex-col gap-6">
      
      {/* Filters */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setFilter('all')}
          className={cn(
            "px-4 py-2 rounded-full font-lexend text-[13px] font-medium transition-all",
            filter === 'all' ? "bg-white text-black" : "bg-[#111] text-[#888] hover:text-white border border-white/5"
          )}
        >
          All Activity
        </button>
        <button
          onClick={() => setFilter('feedback')}
          className={cn(
            "px-4 py-2 rounded-full font-lexend text-[13px] font-medium transition-all",
            filter === 'feedback' ? "bg-brand-cyan text-black" : "bg-[#111] text-[#888] hover:text-white border border-white/5"
          )}
        >
          General Feedback
        </button>
        <button
          onClick={() => setFilter('report')}
          className={cn(
            "px-4 py-2 rounded-full font-lexend text-[13px] font-medium transition-all",
            filter === 'report' ? "bg-red-500 text-white" : "bg-[#111] text-[#888] hover:text-white border border-white/5"
          )}
        >
          Bug Reports
        </button>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 gap-4">
        {filtered.length === 0 ? (
          <div className="text-center py-20 text-[#888] font-lexend">
            No feedback found for this filter.
          </div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="bg-[#111] border border-white/[0.05] rounded-2xl p-6 flex flex-col gap-4 group hover:border-white/[0.1] transition-all relative overflow-hidden">
              
              {/* Subtle background glow based on type */}
              <div className={cn(
                "absolute -top-32 -right-32 w-64 h-64 blur-[80px] rounded-full opacity-5 pointer-events-none",
                item.type === 'feedback' ? "bg-brand-cyan" : "bg-red-500"
              )} />

              <div className="flex items-start justify-between relative z-10">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 overflow-hidden relative">
                    {item.user.avatar_url ? (
                      <Image src={item.user.avatar_url} alt={item.user.full_name} fill className="object-cover" />
                    ) : (
                      <div className="w-full h-full bg-brand-cyan/20 flex items-center justify-center text-brand-cyan font-bold font-lexend">
                        {item.user.full_name.charAt(0)}
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="font-lexend font-bold text-white text-[15px]">{item.user.full_name}</h3>
                    <p className="font-mona text-[12px] text-[#888]">
                      {item.user.primary_domain || 'Unknown Domain'} • {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className={cn(
                    "px-3 py-1 rounded-full flex items-center gap-1.5 font-lexend text-[11px] font-bold uppercase tracking-wider",
                    item.type === 'feedback' 
                      ? "bg-brand-cyan/10 text-brand-cyan border border-brand-cyan/20" 
                      : "bg-red-500/10 text-red-500 border border-red-500/20"
                  )}>
                    {item.type === 'feedback' ? <LifeBuoy className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    {item.type}
                  </div>
                  
                  {item.status === 'new' ? (
                    <button 
                      onClick={() => markAsReviewed(item.id)}
                      disabled={loadingId === item.id}
                      className="px-3 py-1 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 text-white font-mona text-[11px] tracking-wide transition-colors flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {loadingId === item.id ? 'Marking...' : 'Mark as Reviewed'}
                    </button>
                  ) : (
                    <div className="px-3 py-1 rounded-full bg-green-500/10 border border-green-500/20 text-green-500 font-mona text-[11px] tracking-wide flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Reviewed
                    </div>
                  )}
                </div>
              </div>

              {/* Message */}
              <div className="pl-16 relative z-10">
                <p className="font-mona text-[14px] text-white/90 leading-relaxed whitespace-pre-wrap">
                  {item.message}
                </p>

                {/* Attachment */}
                {item.attachment_url && (
                  <div className="mt-4 relative z-10">
                    <a 
                      href={item.attachment_url} 
                      target="_blank" 
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-black border border-white/10 rounded-xl hover:border-brand-cyan/40 transition-colors group/link"
                    >
                      <ImageIcon className="w-4 h-4 text-[#888] group-hover/link:text-brand-cyan" />
                      <span className="font-lexend text-[12px] font-medium text-[#888] group-hover/link:text-white">
                        View Attachment (Screenshot)
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#888] ml-2 group-hover/link:text-white" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

