'use client'

import React, { useState, useEffect } from 'react'
import { Sparkles, RefreshCcw, Bell, ShieldAlert, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils/cn'

export default function AdminEngagementPage() {
  const [isResetting, setIsResetting] = useState(false)
  const [stats, setStats] = useState({ total_sessions: 0, popup_shown_count: 0 })

  const fetchEngagementStats = async () => {
    // We'll assume an endpoint for this or just simulate for now
    // Actually let's just implement the reset logic
  }

  const handleResetReviews = async () => {
    if (!window.confirm("This will clear all active review sessions. Every user will be prompted to review the platform again upon their next login. Proceed?")) return

    setIsResetting(true)
    try {
      const res = await fetch('/api/admin/engagement/reset-reviews', { method: 'POST' })
      if (!res.ok) throw new Error("Failed to reset")
      
      toast.success("Engagement sessions reset successfully!")
    } catch (err) {
      console.error(err)
      toast.error("Failed to reset sessions")
    } finally {
      setIsResetting(false)
    }
  }

  return (
    <div className="flex flex-col gap-8 pb-20 max-w-4xl">
      <div className="flex flex-col gap-2">
        <h1 className="font-lexend font-bold text-[32px] text-white flex items-center gap-3">
          <Sparkles className="w-8 h-8 text-brand-cyan" />
          Engagement Engine
        </h1>
        <p className="font-mona text-[#A0A0A0] text-[14px]">
          Manage and monitor how users interact with platform feedback systems.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Reset Trigger Card */}
        <div className="bg-[#111] border border-white/[0.05] rounded-3xl p-8 flex flex-col gap-6">
          <div className="w-12 h-12 rounded-2xl bg-brand-purple/20 flex items-center justify-center">
            <RefreshCcw className="w-6 h-6 text-brand-purple" />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-lexend font-bold text-xl text-white">Reset Feedback Loops</h3>
            <p className="font-mona text-[#888] text-[13px]">
              Forces the Platform Review popup to appear for all users (including yourself) on the next page refresh. Useful for testing UI changes or re-engaging users.
            </p>
          </div>
          <button
            onClick={handleResetReviews}
            disabled={isResetting}
            className={cn(
               "w-full py-4 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-2",
               isResetting 
                ? "bg-white/5 text-white/20 cursor-not-allowed" 
                : "bg-white text-black hover:bg-white/90 active:scale-[0.98]"
            )}
          >
            {isResetting ? (
              <span className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
            ) : (
              "Apply Global Reset"
            )}
          </button>
        </div>

        {/* Documentation Card */}
        <div className="bg-[#111] border border-white/[0.05] rounded-3xl p-8 flex flex-col gap-6">
          <div className="w-12 h-12 rounded-2xl bg-brand-cyan/20 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-brand-cyan" />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-lexend font-bold text-xl text-white">Trigger Logic</h3>
            <ul className="flex flex-col gap-3">
              <li className="flex items-start gap-3 text-[13px] text-[#888] font-mona">
                <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                <span>Triggers 1.5s after the main layout mounts.</span>
              </li>
              <li className="flex items-start gap-3 text-[13px] text-[#888] font-mona">
                <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                <span>One display per 24-hour session.</span>
              </li>
              <li className="flex items-start gap-3 text-[13px] text-[#888] font-mona">
                <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                <span>Hidden if the user has already submitted or dismissed.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

