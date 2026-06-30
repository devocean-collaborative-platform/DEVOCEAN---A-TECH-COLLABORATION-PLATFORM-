'use client'

import React, { createContext, useContext } from 'react'
import type { WorkspaceLimits } from '@/hooks/useWorkspaceLimits'

const WorkspaceSubscriptionContext = createContext<WorkspaceLimits>({
  status: null,
  paymentMode: null,
  billingCycleEnd: null,
  daysUntilRenewal: null,
  isEffectivelyBlocked: false,
  showCancelledBanner: false,
  showManualWarning: false,
  isLoading: false,
  isOwner: false,
  refetch: () => {},
})

export function WorkspaceSubscriptionProvider({
  value,
  children,
}: {
  value: WorkspaceLimits
  children: React.ReactNode
}) {
  return (
    <WorkspaceSubscriptionContext.Provider value={value}>
      {children}
    </WorkspaceSubscriptionContext.Provider>
  )
}

/**
 * useWorkspaceSubscription
 *
 * Consume the workspace subscription state from any child component.
 * Returns isEffectivelyBlocked, showCancelledBanner, showManualWarning, etc.
 */
export function useWorkspaceSubscription(): WorkspaceLimits {
  return useContext(WorkspaceSubscriptionContext)
}
