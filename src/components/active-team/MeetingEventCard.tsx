'use client'

import React, { useState, useEffect } from 'react'
import { Calendar, Clock, MapPin, Video, Bell, Loader2, Check } from 'lucide-react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { cn } from '@/lib/utils/cn'

interface MeetingEventCardProps {
  eventId?: string
  title: string
  description?: string | null
  startTime: string
  endTime?: string | null
  location?: string | null
  workspaceId: string
  remindersEnabledAt?: string | null
  reminderSentAt?: string | null
}

type ReminderStatus = 'none' | 'scheduled' | 'sent'

function deriveReminderStatus(
  enabledAt?: string | null,
  sentAt?: string | null,
): ReminderStatus {
  if (sentAt) return 'sent'
  if (enabledAt) return 'scheduled'
  return 'none'
}

export function MeetingEventCard({
  eventId,
  title,
  description,
  startTime,
  endTime,
  location,
  remindersEnabledAt: initialEnabledAt,
  reminderSentAt: initialSentAt,
}: MeetingEventCardProps) {
  const [isEnablingReminder, setIsEnablingReminder] = useState(false)
  const [reminderStatus, setReminderStatus] = useState<ReminderStatus>(() =>
    deriveReminderStatus(initialEnabledAt, initialSentAt),
  )

  useEffect(() => {
    setReminderStatus(deriveReminderStatus(initialEnabledAt, initialSentAt))
  }, [initialEnabledAt, initialSentAt, eventId])

  useEffect(() => {
    if (!eventId || initialEnabledAt !== undefined) return

    fetch(`/api/events/${eventId}/reminders`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setReminderStatus(deriveReminderStatus(data.reminders_enabled_at, data.reminder_sent_at))
        }
      })
      .catch(() => {})
  }, [eventId, initialEnabledAt])

  const displayTitle = title || 'Team Event'
  const displayDesc = description || null
  const start = new Date(startTime)
  const end = endTime ? new Date(endTime) : null
  const isReminderSet = reminderStatus !== 'none'

  const handleAddReminder = async () => {
    if (!eventId || isEnablingReminder || isReminderSet) return
    setIsEnablingReminder(true)

    try {
      const res = await fetch(`/api/events/${eventId}/reminders`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(data.error || 'Failed to enable reminders')
      }

      if (data.sentImmediately || data.alreadySent) {
        setReminderStatus('sent')
      } else {
        setReminderStatus('scheduled')
      }

      if (data.sentImmediately) {
        toast.success('Reminders sent! All team members have been notified.')
      } else if (data.alreadySent) {
        toast.info('Reminders were already sent for this event.')
      } else if (data.alreadyEnabled) {
        toast.info('Reminders are already scheduled for all team members.')
      } else {
        toast.success('Reminders scheduled! All members will be notified 1 hour before the event.')
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not enable reminders'
      toast.error(message)
    } finally {
      setIsEnablingReminder(false)
    }
  }

  return (
    <div className="w-full max-w-[320px] md:max-w-[480px] bg-[#0F0F0F] border border-white/[0.08] rounded-xl md:rounded-2xl overflow-hidden shadow-2xl relative group">
      <div className="p-5">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20 shadow-inner">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <span className="font-jetbrains text-[8px] md:text-[9px] text-white/30 uppercase tracking-[0.2em]">Team Schedule</span>
              <h4 className="font-lexend font-bold text-[15px] md:text-[17px] text-white leading-tight mt-0.5">
                {displayTitle}
              </h4>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <div className="px-2 py-1 rounded-md bg-white/[0.03] border border-white/[0.05]">
              <span className="font-jetbrains text-[10px] md:text-[12px] text-indigo-400 font-bold">{format(start, 'MMM dd')}</span>
            </div>
          </div>
        </div>

        {displayDesc && (
          <p className="font-mona text-[12px] md:text-[13px] text-white/50 leading-relaxed mb-4 md:mb-5 bg-white/[0.01] p-3 rounded-xl border border-white/[0.04]">
            {displayDesc}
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

        <button
          onClick={handleAddReminder}
          disabled={!eventId || isEnablingReminder || isReminderSet}
          className={cn(
            'w-full h-10 md:h-11 rounded-xl font-lexend font-medium text-[12px] md:text-[13px] flex items-center justify-center gap-2 transition-all',
            reminderStatus === 'sent'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 cursor-default'
              : reminderStatus === 'scheduled'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 cursor-default'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-[0_4px_12px_rgba(79,70,229,0.3)] hover:shadow-[0_6px_20px_rgba(79,70,229,0.4)] disabled:opacity-50 disabled:cursor-not-allowed',
          )}
        >
          {isEnablingReminder ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : isReminderSet ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <Bell className="w-3.5 h-3.5" />
          )}
          {reminderStatus === 'sent'
            ? 'Reminders Sent'
            : reminderStatus === 'scheduled'
              ? 'Reminders Scheduled'
              : 'Add to Reminders'}
        </button>
      </div>

      <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-indigo-500/5 blur-[50px] pointer-events-none rounded-full" />
    </div>
  )
}
