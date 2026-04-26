'use client'

import React from 'react'
import { Calendar, Clock, MapPin, Video, Bell } from 'lucide-react'
import { format } from 'date-fns'
import { decryptForWorkspace } from '@/lib/encryption'

interface MeetingEventCardProps {
  title: string
  description?: string | null
  startTime: string
  endTime?: string | null
  location?: string | null
  workspaceId: string
}

export function MeetingEventCard({ title, description, startTime, endTime, location, workspaceId }: MeetingEventCardProps) {
  const [decryptedTitle, setDecryptedTitle] = React.useState<string>('Decrypting...')
  const [decryptedDesc, setDecryptedDesc] = React.useState<string | null>(null)
  
  React.useEffect(() => {
    async function decrypt() {
      const dTitle = await decryptForWorkspace(title, workspaceId)
      setDecryptedTitle(dTitle || 'Unable to decrypt title')
      
      if (description) {
        const dDesc = await decryptForWorkspace(description, workspaceId)
        setDecryptedDesc(dDesc)
      }
    }
    decrypt()
  }, [title, description, workspaceId])

  const start = new Date(startTime)
  const end = endTime ? new Date(endTime) : null

  return (
    <div className="w-full max-w-[260px] md:max-w-[420px] bg-[#0F0F0F] border border-white/[0.08] rounded-xl md:rounded-2xl overflow-hidden shadow-2xl relative group">
      {/* Decorative side accent */}
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-indigo-500 via-indigo-400 to-indigo-600 shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
      
      <div className="p-5">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20 shadow-inner">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <span className="font-jetbrains text-[8px] md:text-[9px] text-white/30 uppercase tracking-[0.2em]">Team Schedule</span>
              <h4 className="font-lexend font-bold text-[15px] md:text-[17px] text-white leading-tight mt-0.5">
                {decryptedTitle}
              </h4>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <div className="px-2 py-1 rounded-md bg-white/[0.03] border border-white/[0.05]">
              <span className="font-jetbrains text-[10px] md:text-[12px] text-indigo-400 font-bold">{format(start, 'MMM dd')}</span>
            </div>
          </div>
        </div>

        {decryptedDesc && (
          <p className="font-mona text-[12px] md:text-[13px] text-white/50 leading-relaxed mb-4 md:mb-5 bg-white/[0.01] p-3 rounded-xl border border-white/[0.04]">
            {decryptedDesc}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <Clock className="w-4 h-4 text-white/20" />
            <div className="flex flex-col">
              <span className="font-jetbrains text-[8px] md:text-[9px] text-white/20 uppercase">Time</span>
              <span className="font-mona text-[11px] md:text-[12px] text-white/70">
                {format(start, 'hh:mm a')}
                {end && ` — ${format(end, 'hh:mm a')}`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04] overflow-hidden">
            {location?.toLowerCase().includes('zoom') || location?.toLowerCase().includes('meet') ? (
              <Video className="w-4 h-4 text-emerald-400" />
            ) : (
              <MapPin className="w-4 h-4 text-white/20" />
            )}
            <div className="flex flex-col min-w-0">
              <span className="font-jetbrains text-[8px] md:text-[9px] text-white/20 uppercase">Location</span>
              <span className="font-mona text-[11px] md:text-[12px] text-white/70 truncate">
                {location || 'TBD'}
              </span>
            </div>
          </div>
        </div>

        <button className="w-full h-10 md:h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-lexend font-medium text-[12px] md:text-[13px] flex items-center justify-center gap-2 transition-all shadow-[0_4px_12px_rgba(79,70,229,0.3)] hover:shadow-[0_6px_20px_rgba(79,70,229,0.4)]">
          <Bell className="w-3.5 h-3.5" />
          Add to Reminders
        </button>
      </div>
      
      {/* Background Glow */}
      <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-indigo-500/5 blur-[50px] pointer-events-none rounded-full" />
    </div>
  )
}

