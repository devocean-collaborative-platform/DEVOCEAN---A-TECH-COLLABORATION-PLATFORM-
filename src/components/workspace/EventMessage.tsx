'use client'

import React, { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Calendar, MapPin, Users, Loader2, Check, X, Info } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { format } from 'date-fns'

interface EventResponse {
  user_id: string
  status: 'attending' | 'declined' | 'interested' | 'pending'
}

interface EventMessageProps {
  messageId: string
  workspaceId: string
  currentUserId: string
}

export function EventMessage({ messageId, workspaceId, currentUserId }: EventMessageProps) {
  const [event, setEvent] = useState<any>(null)
  const [responses, setResponses] = useState<EventResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null)

  const supabase = createClient()

  const fetchEventData = async () => {
    try {
      const { data: eventData } = await supabase
        .from('meeting_events')
        .select('*')
        .eq('message_id', messageId)
        .single()

      if (!eventData) return

      const { data: responsesData } = await supabase
        .from('event_responses')
        .select('user_id, status')
        .eq('event_id', (eventData as any).id)

      setEvent(eventData)
      setResponses((responsesData || []) as EventResponse[])
    } catch (err) {
      console.error('Failed to fetch event:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchEventData()

    const channel = supabase
      .channel(`event:${messageId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'event_responses',
      }, () => {
        fetchEventData()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [messageId])

  const handleRSVP = async (status: string) => {
    if (!event || updatingStatus) return
    setUpdatingStatus(status)
    try {
      const res = await fetch(`/api/events/${event.id}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      })
      if (!res.ok) throw new Error('Failed to RSVP')
      await fetchEventData()
    } catch (err) {
      console.error(err)
    } finally {
      setUpdatingStatus(null)
    }
  }

  if (loading) return <div className="flex items-center gap-2 text-white/40 text-xs"><Loader2 className="w-3 h-3 animate-spin"/> Loading event...</div>
  if (!event) return null

  const myResponse = responses.find(r => r.user_id === currentUserId)?.status || 'pending'
  const attendingCount = responses.filter(r => r.status === 'attending').length
  const interestedCount = responses.filter(r => r.status === 'interested').length

  return (
    <div className="w-full max-w-sm bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-white/10 rounded-xl p-4 mt-2 space-y-4">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-white/95">{event.title}</h4>
          {event.description && (
            <p className="text-xs text-white/50 leading-relaxed truncate max-w-[200px]">{event.description}</p>
          )}
        </div>
        <div className="p-2 bg-indigo-500/20 rounded-lg">
          <Calendar className="w-4 h-4 text-indigo-400" />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2 text-[10px] text-white/60">
          <Calendar className="w-3 h-3" />
          <span>
            {format(new Date(event.start_time), 'EEE, MMM d • h:mm a')}
          </span>
        </div>
        {event.location && (
          <div className="flex items-center gap-2 text-[10px] text-white/60">
            <MapPin className="w-3 h-3" />
            <span className="truncate">{event.location}</span>
          </div>
        )}
        <div className="flex items-center gap-2 text-[10px] text-white/60">
          <Users className="w-3 h-3" />
          <span>{attendingCount} attending • {interestedCount} interested</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => handleRSVP('attending')}
          disabled={!!updatingStatus}
          className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg border transition-all",
            myResponse === 'attending' 
              ? "bg-green-500/20 border-green-500/50 text-green-400" 
              : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10"
          )}
        >
          <Check className="w-3 h-3" />
          <span className="text-[9px] font-medium">Attending</span>
        </button>
        <button
          onClick={() => handleRSVP('interested')}
          disabled={!!updatingStatus}
          className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg border transition-all",
            myResponse === 'interested' 
              ? "bg-indigo-500/20 border-indigo-500/50 text-indigo-400" 
              : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10"
          )}
        >
          <Info className="w-3 h-3" />
          <span className="text-[9px] font-medium">Maybe</span>
        </button>
        <button
          onClick={() => handleRSVP('declined')}
          disabled={!!updatingStatus}
          className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg border transition-all",
            myResponse === 'declined' 
              ? "bg-red-500/20 border-red-500/50 text-red-400" 
              : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10"
          )}
        >
          <X className="w-3 h-3" />
          <span className="text-[9px] font-medium">Declined</span>
        </button>
      </div>
    </div>
  )
}

