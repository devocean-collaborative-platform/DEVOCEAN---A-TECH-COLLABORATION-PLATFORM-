'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

export interface WorkspaceLimits {
  status: 'trial' | 'active' | 'warning' | 'grace_period' | 'blocked' | 'cancelled' | 'completed' | 'pending_cancellation' | null
  paymentMode: 'automatic' | 'manual' | null
  billingCycleEnd: string | null
  daysUntilRenewal: number | null
  isEffectivelyBlocked: boolean
  /** Show yellow warning banner — for cancelled (auto) OR within-7-days-manual */
  showCancelledBanner: boolean
  /** Show flickering 7-day warning — manual only, within 7 days of cycle end */
  showManualWarning: boolean
  isLoading: boolean
  isOwner: boolean
  refetch: () => void
}

/**
 * useWorkspaceLimits
 *
 * Fetches /api/payments/workspace/limits and re-polls every 60 s.
 * Also runs a client-side interval every 5 s to check if billing_cycle_end
 * has passed — so inputs lock without a full page reload the moment the cycle ends.
 *
 * Workflow:
 *  AUTOMATIC payment — cancellation scheduled (pending_cancellation / cancelled):
 *    - showCancelledBanner = true  (yellow ⚠️ banner, no lock yet)
 *    - isEffectivelyBlocked = false … until cycle_end passes
 *    - isEffectivelyBlocked = true  … the moment cycle_end < now
 *
 *  MANUAL payment, active:
 *    - showManualWarning = true   when daysUntilRenewal <= 7
 *    - isEffectivelyBlocked = true when now > billing_cycle_end + 5 days
 */
export function useWorkspaceLimits(workspaceId: string): WorkspaceLimits {
  const [data, setData] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  // Tracks client-side computed "is cycle expired" — recomputed every 5 s
  const [cycleExpired, setCycleExpired] = useState(false)
  const fetchRef = useRef<() => void>(null as any)

  const fetchLimits = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/payments/workspace/limits?workspace_id=${workspaceId}`,
        { cache: 'no-store' }
      )
      if (!res.ok) return
      const json = await res.json()
      setData(json)
    } catch {
      // silently fail — workspace still usable if limits can't be fetched
    } finally {
      setIsLoading(false)
    }
  }, [workspaceId])

  fetchRef.current = fetchLimits

  // Initial fetch + 60-second re-poll
  useEffect(() => {
    fetchLimits()
    const pollTimer = setInterval(() => fetchRef.current?.(), 60_000)
    return () => clearInterval(pollTimer)
  }, [fetchLimits])

  // Client-side cycle-end watchdog — checks every 5 seconds
  useEffect(() => {
    const checkExpiry = () => {
      if (!data?.billing_cycle_end) {
        setCycleExpired(false)
        return
      }

      const status: string = data.status ?? ''
      const paymentMode: string = data.payment_mode ?? 'automatic'
      const cycleEnd = new Date(data.billing_cycle_end).getTime()
      const now = Date.now()

      // Both 'cancelled' and 'pending_cancellation' block exactly when the billing cycle ends.
      // 'pending_cancellation' = auto-renew off but still inside current paid period.
      const isCancellationScheduled =
        status === 'cancelled' || status === 'pending_cancellation'

      if (isCancellationScheduled && paymentMode === 'automatic') {
        // Block exactly when cycle ends (not before)
        setCycleExpired(now >= cycleEnd)
      } else if (paymentMode === 'manual') {
        // For manual: grace of 5 extra days before locking
        setCycleExpired(now >= cycleEnd + 5 * 24 * 60 * 60 * 1000)
      } else {
        setCycleExpired(false)
      }
    }

    checkExpiry() // run immediately
    const timer = setInterval(checkExpiry, 5_000)
    return () => clearInterval(timer)
  }, [data])

  if (!data) {
    return {
      status: null,
      paymentMode: null,
      billingCycleEnd: null,
      daysUntilRenewal: null,
      isEffectivelyBlocked: false,
      showCancelledBanner: false,
      showManualWarning: false,
      isLoading,
      isOwner: false,
      refetch: fetchLimits,
    }
  }

  const status: string = data.status ?? ''
  const paymentMode: string = data.payment_mode ?? 'automatic'
  const billingCycleEnd: string | null = data.billing_cycle_end ?? null
  const daysUntilRenewal: number | null = data.days_until_renewal ?? null
  const isOwner: boolean = data.features?.is_owner ?? false

  // Server says blocked (expired subscription) OR our client-side watchdog fired
  const serverBlocked: boolean = data.features?.is_effectively_blocked ?? false
  const isEffectivelyBlocked: boolean = serverBlocked || cycleExpired

  // Yellow cancelled banner: shown for pending_cancellation OR status=cancelled while still inside the cycle
  const showCancelledBanner: boolean =
    (status === 'pending_cancellation' ||
     (status === 'cancelled' && !isEffectivelyBlocked)) &&
    !isEffectivelyBlocked

  // Manual warning flicker: shown within 7 days of cycle end (and not yet blocked)
  const showManualWarning: boolean =
    paymentMode === 'manual' &&
    !isEffectivelyBlocked &&
    daysUntilRenewal !== null &&
    daysUntilRenewal <= 7 &&
    daysUntilRenewal >= 0

  return {
    status: status as WorkspaceLimits['status'],
    paymentMode: paymentMode as 'automatic' | 'manual',
    billingCycleEnd,
    daysUntilRenewal,
    isEffectivelyBlocked,
    showCancelledBanner,
    showManualWarning,
    isLoading,
    isOwner,
    refetch: fetchLimits,
  }
}
