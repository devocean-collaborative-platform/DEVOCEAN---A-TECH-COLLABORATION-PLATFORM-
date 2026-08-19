'use client'

import React, { useState } from 'react'
import { X, Settings2, Loader2, CheckCircle2, Github, CreditCard, Sparkles, AlertTriangle } from 'lucide-react'
import type { Workspace } from '@/types/workspace.types'
import { cn } from '@/lib/utils/cn'
import { useRazorpay } from '@/hooks/useRazorpay'
import { toast } from 'sonner'
import WorkspacePlanModal from '@/components/subscription/WorkspacePlanModal'

interface WorkspaceSettingsModalProps {
  isOpen: boolean
  onClose: () => void
  workspace: Workspace
  myRole: string
}

export function WorkspaceSettingsModal({
  isOpen,
  onClose,
  workspace,
  myRole,
}: WorkspaceSettingsModalProps) {
  const isOwner = myRole === 'owner'
  const isAdmin = myRole === 'admin'
  const isAuthority = isOwner || isAdmin
  const [name, setName] = useState(workspace.name)
  const [description, setDescription] = useState(workspace.description ?? '')
  const [githubRepoUrl, setGithubRepoUrl] = useState(workspace.github_repo_url ?? '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [integrations, setIntegrations] = useState<{repo_url: string}[]>([])
  const [isCancelling, setIsCancelling] = useState(false)
  const [showPlanModal, setShowPlanModal] = useState(false)
  // True if subscription is cancelled — seeded from workspace prop, refreshed from DB on open
  const [isCancelled, setIsCancelled] = useState(workspace.subscription_status === 'cancelled' || workspace.subscription_status === 'pending_cancellation')
  // null = loading (not yet fetched). After fetch it becomes 'automatic' or 'manual'.
  const [paymentMode, setPaymentMode] = useState<'automatic' | 'manual' | null>(null)

  // Fetch all connected integrations AND real subscription status when modal opens
  React.useEffect(() => {
    if (isOpen) {
      // Always fetch the live subscription status from DB so refreshing the page shows correct state
      fetch(`/api/payments/workspace/limits?workspace_id=${workspace.id}`, { cache: 'no-store' })
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data) {
            setIsCancelled(data.status === 'cancelled' || data.status === 'pending_cancellation')
            if (data.payment_mode) setPaymentMode(data.payment_mode)
          }
        })
        .catch(() => {})

      fetch(`/api/workspaces/${workspace.id}/github/activity`)
        .then(res => {
          if (!res.ok) throw new Error('Failed to fetch integrations')
          return res.json()
        })
        .then(data => {
          if (data && data.all_repos) {
            setIntegrations(data.all_repos.map((url: string) => ({ repo_url: url })))
          }
        })
        .catch(() => {
          // Silently handle error to prevent sensitive console output
        })
    }
  }, [isOpen, workspace.id])

  if (!isOpen) return null

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!isAuthority) return
    setSaving(true)
    setSaved(false)
    try {
      // 1. Basic Settings Update
      const res = await fetch(`/api/workspaces/${workspace.id}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name: name.trim(), 
          description: description.trim(),
          github_repo_url: githubRepoUrl.trim() // Keep for legacy fallback
        }),
      })

      if (!res.ok) throw new Error('Failed to update settings')

      // 2. Automatic GitHub Webhook Setup (if URL is provided)
      if (githubRepoUrl.trim()) {
        const githubRes = await fetch(`/api/workspaces/${workspace.id}/github/setup-repo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ repoUrl: githubRepoUrl.trim() }),
        })
        
        if (!githubRes.ok) {
          const errData = await githubRes.json()
          throw new Error(errData.error || 'Failed to link GitHub repository')
        }

        // Refresh the integrations list
        setIntegrations(prev => [...prev, { repo_url: githubRepoUrl.trim() }])
        setGithubRepoUrl('') // clear input after successful add
      }

      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err: any) {
      alert(err.message || 'Failed to save settings.')
    } finally {
      setSaving(false)
    }
  }


  const handleCancelWorkspace = async () => {
    const userInput = prompt('Type "CANCEL" to confirm cancelling the subscription for this workspace. Access will be revoked at the end of your billing cycle.')
    if (userInput !== 'CANCEL') {
      if (userInput !== null) toast.error('Cancellation aborted: You must type CANCEL exactly.')
      return
    }
    
    try {
      setIsCancelling(true)
      const res = await fetch('/api/payments/cancel-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_key: 'workspace_plan', workspace_id: workspace.id })
      })
      const data = await res.json()
      
      if (!res.ok) throw new Error(data.error || 'Cancellation failed')

      // Flip local state immediately — UI updates right away without reload
      setIsCancelled(true)
      toast.success('Subscription cancelled. Workspace stays active until end of billing cycle.')
    } catch (error: any) {
      toast.error(error.message || 'Cancellation failed')
    } finally {
      setIsCancelling(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="relative w-full max-w-md bg-[#111114] border border-white/10 rounded-2xl shadow-[0_0_60px_rgba(0,0,0,0.8)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 bg-[#1b1b20]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
              <Settings2 className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-white font-mona">Workspace Settings</h2>
              <p className="text-[11px] text-white/40 font-mona">{workspace.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 flex items-center justify-center text-white/50 hover:text-white transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="p-6 space-y-5">
          {/* Status info */}
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#1b1b20] border border-white/5">
            <div className="flex-1">
              <p className="text-[11px] font-bold text-white/30 uppercase tracking-widest font-mona">Status</p>
              <p className="text-[13px] font-semibold text-white capitalize font-mona">{workspace.workspace_status}</p>
            </div>
            <div className="flex-1">
              <p className="text-[11px] font-bold text-white/30 uppercase tracking-widest font-mona">Domain</p>
              <p className="text-[13px] font-semibold text-white capitalize font-mona">{workspace.tech_domain.replace(/-/g, ' ')}</p>
            </div>
          </div>

          {/* Name */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-white/40 uppercase tracking-widest font-mona">
              Team Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!isAuthority}
              className={cn(
                'w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-3 text-[14px] font-mona text-white placeholder-white/20 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all',
                !isAuthority && 'opacity-50 cursor-not-allowed'
              )}
              placeholder="Team name..."
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-white/40 uppercase tracking-widest font-mona">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!isAuthority}
              className={cn(
                'w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-3 text-[14px] font-mona text-white placeholder-white/20 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all resize-none',
                !isAuthority && 'opacity-50 cursor-not-allowed'
              )}
              placeholder="Optional description..."
            />
          </div>

          {/* GitHub Repo List & Setup */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Github className="w-3.5 h-3.5 text-white/40" />
                <label className="text-[11px] font-bold text-white/40 uppercase tracking-widest font-mona">
                  GitHub Integrations
                </label>
              </div>
              {isAuthority && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await fetch(`/api/workspaces/${workspace.id}/github/auth-url`)
                      if (!res.ok) {
                        alert('Failed to start GitHub authorization.')
                        return
                      }
                      const data = await res.json()
                      // Navigate to GitHub OAuth — this is a clean external redirect, not an API call
                      window.location.href = data.url
                    } catch (err) {
                      alert('Network error: could not start GitHub authorization.')
                    }
                  }}
                  className="text-[10px] font-bold font-mona text-white/40 hover:text-white px-2 py-1 rounded bg-white/5 border border-white/5 transition-all"
                >
                  Authorize New Repo
                </button>
              )}
            </div>

            {/* Display list of connected repos */}
            {integrations.length > 0 && (
              <div className="space-y-2 mb-4">
                {integrations.map((integration, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/10">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-[13px] font-mono text-white/80">{integration.repo_url.split('/').slice(-2).join('/')}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {/* Display new repo URL input if adding a new one */}
            <input
              type="url"
              value={githubRepoUrl}
              onChange={(e) => setGithubRepoUrl(e.target.value)}
              disabled={!isAuthority}
              className={cn(
                'w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-3 text-[14px] font-mona text-white placeholder-white/20 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all',
                !isAuthority && 'opacity-50 cursor-not-allowed'
              )}
              placeholder="Paste new repository URL to link..."
            />
            <p className="text-[10px] text-white/20 font-mona pl-1">
              Click 'Authorize New Repo' first, then paste the URL here and click Save to link it.
            </p>
          </div>

          {/* Billing Section */}
          <div className="space-y-3 pt-4 border-t border-white/5">
            <div className="flex items-center gap-2">
              <CreditCard className="w-3.5 h-3.5 text-white/40" />
              <label className="text-[11px] font-bold text-white/40 uppercase tracking-widest font-mona">
                Billing & Subscription
              </label>
            </div>
            
            <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 flex flex-col sm:flex-row gap-4 justify-between items-center">
              <div>
                <p className="text-[13px] font-semibold text-white font-mona mb-1">Workspace Plan</p>
                <p className="text-[11px] text-white/50 font-mona">₹399/month for active team collaboration</p>
              </div>
              
              {isOwner ? (
                isCancelled ? (
                  /* ── Cancelled: show yellow success message immediately ── */
                  <div className="flex flex-col items-center sm:items-end w-full sm:w-auto">
                    <div className="text-[12px] font-bold text-[#EAB308] bg-[#EAB308]/10 px-3 py-1.5 rounded-lg mb-2 flex items-center gap-2 border border-[#EAB308]/20">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Subscription successfully cancelled
                    </div>
                    <p className="text-[10px] text-[#EAB308]/80 font-mona mt-2 text-center sm:text-right max-w-[250px]">
                      Auto-renewal stopped. Workspace is active until end of billing cycle. Upgrade anytime to continue.
                    </p>
                  </div>
                ) : workspace.subscription_status === 'trial' || workspace.subscription_status === 'blocked' ? (
                  <button
                    type="button"
                    onClick={() => setShowPlanModal(true)}
                    className="w-full sm:w-auto px-4 py-2 rounded-lg bg-white text-black font-bold text-[12px] flex items-center justify-center gap-2 hover:bg-gray-200 transition-all shadow-[0_0_15px_rgba(255,255,255,0.15)] whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Upgrade to Active
                  </button>
                ) : workspace.workspace_status === 'completed' ? (
                  <div className="flex flex-col items-center sm:items-end w-full sm:w-auto">
                    <div className="text-[12px] font-bold text-[#22C55E] bg-[#22C55E]/10 px-3 py-1.5 rounded-lg mb-2">This team has marked completed</div>
                    <button
                      type="button"
                      onClick={() => setShowPlanModal(true)}
                      className="w-full sm:w-auto px-4 py-2 rounded-lg bg-white/10 text-white font-bold text-[12px] flex items-center justify-center gap-2 hover:bg-white/20 transition-all border border-white/20 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Reactivate Team
                    </button>
                  </div>
                ) : paymentMode === null ? (
                  /* ── Loading: don't show Cancel Subscription until we know the payment mode ── */
                  <div className="text-[11px] text-white/30 italic font-mona bg-white/5 px-3 py-1.5 rounded-lg">
                    Loading billing info…
                  </div>
                ) : paymentMode === 'manual' ? (
                  <div className="flex flex-col items-center sm:items-end w-full sm:w-auto">
                    <div className="text-[11px] font-bold text-red-500 bg-red-500/10 px-4 py-3 rounded-xl border border-red-500/20 max-w-[320px]">
                      <p className="uppercase leading-relaxed text-center sm:text-right">
                        You chose manual payment mode. To continue, manually pay the bill (₹399) per month. 
                        If not paid, the workspace will be blocked (inputs will still be viewable).
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center sm:items-end w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={handleCancelWorkspace}
                      disabled={isCancelling}
                      className="w-full sm:w-auto px-4 py-2 rounded-lg bg-red-500/10 text-red-400 font-bold text-[12px] flex items-center justify-center gap-2 hover:bg-red-500/20 transition-all border border-red-500/20 whitespace-nowrap"
                    >
                      {isCancelling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                      Cancel Subscription
                    </button>
                    <p className="text-[10px] text-red-400/60 font-mona mt-2 text-center sm:text-right max-w-[200px]">
                      This action will stop the next billing cycle.
                    </p>
                  </div>
                )
              ) : (
                <div className="text-[11px] text-white/40 italic font-mona bg-white/5 px-3 py-1.5 rounded-lg">
                  Only owner can manage billing
                </div>
              )}
            </div>
          </div>

          {!isAuthority && (
            <p className="text-[12px] text-white/30 font-mona text-center">
              Only the workspace owner or an admin can edit these settings.
            </p>
          )}

          {isAuthority && (
            <button
              type="submit"
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 border border-purple-400/30 font-mona text-[14px] font-bold text-white transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(147,51,234,0.2)]"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : saved ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Saved!
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          )}
        </form>
      </div>

      <WorkspacePlanModal 
        isOpen={showPlanModal}
        onClose={() => setShowPlanModal(false)}
        workspaceId={workspace.id}
      />
    </div>
  )
}

