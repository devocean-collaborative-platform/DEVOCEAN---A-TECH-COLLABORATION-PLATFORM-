'use client'

// ─────────────────────────────────────────────────────────────────────────────
// components/active-team/TeamCardActions.tsx
// Client component — handles all button interactions on a TeamCard.
// Separate from TeamCard so it can use useState without making the whole
// card a client island.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, X, ArrowRight, Loader2, Ban } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

// ── Shared button primitives ──────────────────────────────────────────────────

function ActionButton({
  onClick,
  disabled,
  variant,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  variant: 'primary' | 'danger' | 'ghost' | 'outline'
  children: React.ReactNode
}) {
  const base =
    'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-semibold font-mona transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none select-none'

  const variants = {
    primary:
      'shiny-3d-card border-white/20 text-white hover:border-white/40 shadow-lg',
    danger:
      'bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40',
    ghost:
      'bg-transparent text-gray-400 hover:text-white hover:bg-white/8 border border-transparent',
    outline:
      'bg-white/[0.03] text-gray-300 hover:bg-white/8 border border-white/10 hover:border-white/20 shadow-inner',
  }

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(base, variants[variant])}
    >
      {children}
    </button>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// OPEN WORKSPACE button (active workspace)
// ─────────────────────────────────────────────────────────────────────────────

export function OpenWorkspaceAction({
  workspaceId,
  accentColor,
}: {
  workspaceId: string
  accentColor: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  return (
    <button
      disabled={isPending}
      onClick={() =>
        startTransition(() => {
          router.push(`/workspace/${workspaceId}`)
        })
      }
      className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-[13px] font-semibold font-mona transition-all duration-200 disabled:opacity-50 select-none"
      style={{
        background: `${accentColor}18`,
        color: accentColor,
        border: `1px solid ${accentColor}30`,
      }}
      onMouseEnter={(e) => {
        ;(e.currentTarget as HTMLButtonElement).style.background = `${accentColor}28`
        ;(e.currentTarget as HTMLButtonElement).style.borderColor = `${accentColor}55`
      }}
      onMouseLeave={(e) => {
        ;(e.currentTarget as HTMLButtonElement).style.background = `${accentColor}18`
        ;(e.currentTarget as HTMLButtonElement).style.borderColor = `${accentColor}30`
      }}
    >
      {isPending ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
      )}
      Open Workspace
    </button>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ACCEPT + REJECT buttons (pending received request)
// ─────────────────────────────────────────────────────────────────────────────

export function RespondActions({
  requestId,
  onSuccess,
}: {
  requestId: string
  onSuccess?: (action: 'accepted' | 'rejected') => void
}) {
  const router = useRouter()
  const [loading, setLoading] = useState<'accepted' | 'rejected' | null>(null)
  const [done, setDone] = useState<'accepted' | 'rejected' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleRespond(action: 'accepted' | 'rejected') {
    setLoading(action)
    setError(null)
    try {
      const res = await fetch('/api/collaboration/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId, action }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error || 'Something went wrong')
        return
      }
      setDone(action)
      onSuccess?.(action)
      // Refresh server data after a short delay for the success animation
      setTimeout(() => router.refresh(), 800)
    } catch {
      setError('Network error — please try again')
    } finally {
      setLoading(null)
    }
  }

  // ── Success state ──────────────────────────────────────────────────────────
  if (done === 'accepted') {
    return (
      <div className="flex items-center gap-2 text-emerald-400 text-[13px] font-semibold font-mona">
        <Check className="w-4 h-4" />
        Accepted! Joining workspace…
      </div>
    )
  }
  if (done === 'rejected') {
    return (
      <div className="flex items-center gap-2 text-gray-500 text-[13px] font-semibold font-mona">
        <X className="w-4 h-4" />
        Request declined
      </div>
    )
  }

  const isDisabled = loading !== null

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {/* Accept */}
        <button
          onClick={() => handleRespond('accepted')}
          disabled={isDisabled}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-semibold font-mona transition-all duration-200 disabled:opacity-50 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/25 hover:border-emerald-500/45"
        >
          {loading === 'accepted' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Check className="w-3.5 h-3.5" />
          )}
          Accept
        </button>

        {/* Reject */}
        <button
          onClick={() => handleRespond('rejected')}
          disabled={isDisabled}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-semibold font-mona transition-all duration-200 disabled:opacity-50 bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/15 hover:border-red-500/35"
        >
          {loading === 'rejected' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <X className="w-3.5 h-3.5" />
          )}
          Decline
        </button>
      </div>

      {error && (
        <p className="text-[11px] text-red-400 font-mona">{error}</p>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// CANCEL button (pending sent request)
// ─────────────────────────────────────────────────────────────────────────────

export function CancelRequestAction({
  requestId,
  onSuccess,
}: {
  requestId: string
  onSuccess?: () => void
}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCancel() {
    setLoading(true)
    setError(null)
    try {
      // The cancel endpoint — if a dedicated DELETE doesn't exist yet, we POST
      // to respond with a cancel action. Adjust to your actual route once built.
      const res = await fetch(`/api/collaboration/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId }),
      })
      if (!res.ok) {
        const json = await res.json()
        setError(json.error || 'Failed to cancel')
        return
      }
      setDone(true)
      onSuccess?.()
      setTimeout(() => router.refresh(), 600)
    } catch {
      setError('Network error — please try again')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="flex items-center gap-2 text-gray-500 text-[13px] font-semibold font-mona">
        <Ban className="w-4 h-4" />
        Request cancelled
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button
        onClick={handleCancel}
        disabled={loading}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-semibold font-mona transition-all duration-200 disabled:opacity-50 bg-white/5 text-gray-400 hover:text-gray-200 hover:bg-white/10 border border-white/10 hover:border-white/20 w-fit"
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Ban className="w-3.5 h-3.5" />
        )}
        Cancel Request
      </button>
      {error && (
        <p className="text-[11px] text-red-400 font-mona">{error}</p>
      )}
    </div>
  )
}
