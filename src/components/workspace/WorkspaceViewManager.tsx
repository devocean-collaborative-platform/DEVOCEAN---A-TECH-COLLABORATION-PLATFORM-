'use client'

import React, { useState } from 'react'
import { WorkspaceHeader } from './WorkspaceHeader'
import { WorkspaceChat } from './WorkspaceChat'
import { GitHubActivityTab } from '@/features/github-activity/components/GitHubActivityTab'
import { MessageSquare, Layers, Github, Lock } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import type { WorkspaceHeaderProps, WorkspaceChatProps } from './types'
import { useWorkspaceLimits } from '@/hooks/useWorkspaceLimits'
import { WorkspaceSubscriptionProvider } from './WorkspaceSubscriptionContext'
import WorkspaceBlockedBanner from './WorkspaceBlockedBanner'
import WorkspaceWarningFlicker from './WorkspaceWarningFlicker'
import WorkspacePlanModal from '@/components/subscription/WorkspacePlanModal'

interface WorkspaceViewManagerProps {
  workspace: any
  members: any[]
  myRole: string
  currentUserId: string
}

/**
 * WorkspaceViewManager
 *
 * Root UI shell for the workspace. Owns all subscription enforcement:
 *
 *  • Fetches /api/payments/workspace/limits via useWorkspaceLimits hook
 *  • Renders WorkspaceBlockedBanner (yellow for cancelled, red for blocked)
 *  • Renders WorkspaceWarningFlicker (manual payment, 7 days before cycle end)
 *  • Passes isEffectivelyBlocked into the subscription context so all children
 *    (WorkspaceChat, SuggestionBox, KanbanBoard, GitHubActivity) can react
 *
 *  AUTOMATIC payment — cancelled subscription:
 *    - Yellow banner shown immediately after cancel
 *    - All inputs remain active until billing_cycle_end passes
 *    - The moment billing_cycle_end passes → isEffectivelyBlocked becomes true
 *    - All inputs replaced with lock overlay
 *
 *  MANUAL payment:
 *    - Yellow flickering warning 7 days before billing_cycle_end
 *    - 5 days after billing_cycle_end → isEffectivelyBlocked becomes true
 *    - All inputs replaced with lock overlay
 */
export function WorkspaceViewManager({ workspace, members, myRole, currentUserId }: WorkspaceViewManagerProps) {
  const [activeTab, setActiveTab] = useState<'chat' | 'tasks' | 'github'>('chat')
  const [showPlanModal, setShowPlanModal] = useState(false)
  const [warningDismissed, setWarningDismissed] = useState(false)

  const limits = useWorkspaceLimits(workspace.id)

  const userRole = myRole as 'owner' | 'admin' | 'member' | 'client'
  const { isEffectivelyBlocked, showCancelledBanner, showManualWarning, billingCycleEnd, paymentMode } = limits

  const handleRenew = () => setShowPlanModal(true)

  return (
    <WorkspaceSubscriptionProvider value={limits}>
      <div className="flex-1 flex flex-col min-w-0 border-l border-white/5 relative z-0 bg-[#060606]">

        {/* ── Workspace Header ──────────────────────────────────────────────── */}
        <WorkspaceHeader
          workspace={workspace}
          members={members}
          myRole={myRole}
          daysUntilRenewal={limits.daysUntilRenewal}
        />

        {/* ── Subscription Banners ─────────────────────────────────────────── */}

        {/* Cancelled (yellow) banner — auto-pay stopped, still inside cycle */}
        {showCancelledBanner && (
          <WorkspaceBlockedBanner
            workspaceId={workspace.id}
            status="cancelled"
            billingCycleEnd={billingCycleEnd}
            userRole={userRole}
            onRenew={handleRenew}
            daysUntilRenewal={limits.daysUntilRenewal}
          />
        )}

        {/* Hard-blocked (red) banner — subscription fully expired */}
        {isEffectivelyBlocked && !showCancelledBanner && (
          <WorkspaceBlockedBanner
            workspaceId={workspace.id}
            status="blocked"
            billingCycleEnd={billingCycleEnd}
            userRole={userRole}
            onRenew={handleRenew}
            daysUntilRenewal={limits.daysUntilRenewal}
          />
        )}

        {/* ── Manual Warning Flicker (Top strip) ────────────────────────── */}
        {showManualWarning && !warningDismissed && billingCycleEnd && (
          <WorkspaceWarningFlicker
            workspaceId={workspace.id}
            billingCycleEnd={billingCycleEnd}
            paymentMode={paymentMode ?? 'manual'}
            userRole={userRole}
            onDismiss={() => setWarningDismissed(true)}
            onPayNow={handleRenew}
          />
        )}

        {/* ── Main Navigation Sub-header ───────────────────────────────────── */}
        <div className="px-6 py-4 border-b border-white/5 flex items-center gap-4 bg-[#0A0A0A]">
          {(['chat', 'tasks', 'github'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-lexend font-bold transition-all border",
                activeTab === tab
                  ? "bg-[#625DF5]/10 border-[#625DF5]/30 text-[#625DF5] shadow-[0_0_20px_rgba(98,93,245,0.1)]"
                  : "bg-white/5 border-transparent text-white/40 hover:text-white/60 hover:bg-white/10"
              )}
            >
              {tab === 'chat' && <MessageSquare className="w-4 h-4" />}
              {tab === 'tasks' && <Layers className="w-4 h-4" />}
              {tab === 'github' && <Github className="w-4 h-4" />}
              <span className="capitalize">{tab}</span>
              {/* Small lock indicator on tab when blocked */}
              {isEffectivelyBlocked && (
                <Lock className="w-3 h-3 text-red-400/60 ml-1" />
              )}
            </button>
          ))}
        </div>

        {/* ── Tab Content ──────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-hidden relative">
          {activeTab === 'chat' && (
            <WorkspaceChat
              workspace={workspace}
              currentUserId={currentUserId}
              members={members}
              isBlocked={isEffectivelyBlocked}
            />
          )}

          {activeTab === 'github' && (
            isEffectivelyBlocked
              ? <LockedTabOverlay onRenew={handleRenew} userRole={userRole} featureName="GitHub Activity" />
              : <GitHubActivityTab
                  workspaceId={workspace.id}
                  myRole={myRole}
                  currentUserId={currentUserId}
                  members={members.map(m => ({ id: (m as any).users?.id ?? '', full_name: (m as any).users?.full_name ?? '', avatar_url: (m as any).users?.avatar_url }))}
                />
          )}

          {activeTab === 'tasks' && (
            isEffectivelyBlocked
              ? <LockedTabOverlay onRenew={handleRenew} userRole={userRole} featureName="Task Board" />
              : (
                <div className="flex-1 h-full flex items-center justify-center text-white/20 font-mona uppercase tracking-widest">
                  Tasks view coming soon...
                </div>
              )
          )}
        </div>

        {/* ── Manual Warning Flicker was moved to top ────────────────────────── */}

        {/* ── Plan Renewal Modal ────────────────────────────────────────────── */}
        <WorkspacePlanModal
          isOpen={showPlanModal}
          onClose={() => setShowPlanModal(false)}
          workspaceId={workspace.id}
          onSuccess={() => {
            setShowPlanModal(false)
            limits.refetch()
          }}
        />
      </div>
    </WorkspaceSubscriptionProvider>
  )
}

// ─── Locked Tab Overlay ───────────────────────────────────────────────────────

function LockedTabOverlay({
  onRenew,
  userRole,
  featureName,
}: {
  onRenew: () => void
  userRole: 'owner' | 'admin' | 'member' | 'client'
  featureName: string
}) {
  return (
    <div className="flex-1 h-full flex flex-col items-center justify-center gap-5 bg-[#0A0A0A] p-8">
      <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
        <Lock className="w-7 h-7 text-red-400" />
      </div>
      <div className="text-center">
        <p className="text-white font-lexend font-bold text-lg mb-2">{featureName} Locked</p>
        <p className="text-white/40 font-mona text-sm max-w-xs">
          Workspace subscription has expired. Renew to restore access to all features.
        </p>
      </div>
      {(userRole === 'owner' || userRole === 'admin') && (
        <button
          onClick={onRenew}
          className="px-6 py-2.5 bg-brand-purple hover:bg-brand-purple/90 text-white font-bold text-sm rounded-xl transition-colors shadow-lg"
        >
          Renew — ₹399/month
        </button>
      )}
    </div>
  )
}
