'use client'

import React, { useEffect, useState } from 'react'
import { CircleAlert, ExternalLink, GitBranch, Loader2, Workflow, Zap } from 'lucide-react'

interface Health { repo: string | null; repoUrl: string; defaultBranch: string; openIssues: number; checks: { status: string; conclusion: string | null; url: string; name: string } | null; branchProtection: boolean; requiredChecks: string[]; branchRulesUrl: string; issuesUrl: string }

export function RepositoryHealth({ workspaceId }: { workspaceId: string }) {
  const [health, setHealth] = useState<Health | null>(null)

  const loadHealth = () => {
    fetch(`/api/workspaces/${workspaceId}/github/health`).then(r => r.ok ? r.json() : null).then(setHealth).catch(() => {})
  }

  useEffect(() => { loadHealth() }, [workspaceId])

  if (!health) return null
  const healthy = health.checks?.conclusion === 'success'
  const checkValue = !health.checks ? 'No run found' : healthy ? 'Passing' : health.checks.conclusion === 'failure' ? 'Failed' : health.checks.status

  return (
    <section className="rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#101315] to-[#080909] p-5 shadow-[0_16px_40px_rgba(0,0,0,.22)]">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-jetbrains uppercase tracking-[.18em] text-cyan-200/55">Repository health</p>
          <h3 className="mt-1 font-lexend text-base text-white">Delivery confidence <span className="font-mona text-xs text-white/35">· {health.defaultBranch}</span></h3>
        </div>
        <a href={health.repoUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 p-2 text-white/40 hover:text-white">
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric icon={<GitBranch />} label="Protected branch" value={health.branchProtection ? `${health.requiredChecks.length || 'Rules'} enabled` : 'Not configured'} good={health.branchProtection} href={health.branchRulesUrl} />
        <CIMetric
          icon={<Workflow />}
          label={health.checks?.name || 'CI checks'}
          value={checkValue}
          good={healthy}
          href={health.checks?.url}
          hasRuns={!!health.checks}
          workspaceId={workspaceId}
          onSetup={loadHealth}
        />
        <Metric icon={<CircleAlert />} label="Open issues" value={`${health.openIssues} unresolved`} good={health.openIssues === 0} href={health.issuesUrl} />
      </div>
    </section>
  )
}

function Metric({ icon, label, value, good, href }: { icon: React.ReactNode; label: string; value: string; good: boolean; href?: string }) {
  const content = <div className="group rounded-xl border border-white/[0.06] bg-black/20 p-3 transition hover:border-cyan-300/30 hover:bg-white/[0.04]"><div className={`mb-2 flex items-center gap-2 ${good ? 'text-emerald-300' : 'text-amber-300'}`}>{React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<{className?: string}>, { className: 'h-3.5 w-3.5' }) : icon}<span className="text-[10px] font-jetbrains uppercase tracking-wider">{label}</span></div><div className="flex items-center justify-between gap-2"><p className="font-mona text-sm text-white/85">{value}</p>{href && <ExternalLink className="h-3.5 w-3.5 text-white/25 group-hover:text-cyan-200" />}</div></div>
  return href ? <a href={href} target="_blank" rel="noreferrer" className="transition-transform hover:-translate-y-0.5">{content}</a> : content
}

function CIMetric({ icon, label, value, good, href, hasRuns, workspaceId, onSetup }: { icon: React.ReactNode; label: string; value: string; good: boolean; href?: string; hasRuns: boolean; workspaceId: string; onSetup: () => void }) {
  const [loading, setLoading] = useState(false)
  const setupCI = async (e: React.MouseEvent) => {
    e.preventDefault()
    setLoading(true)
    await fetch(`/api/workspaces/${workspaceId}/github/setup-ci`, { method: 'POST' }).catch(() => {})
    onSetup()
    setLoading(false)
  }

  const content = (
    <div className="group rounded-xl border border-white/[0.06] bg-black/20 p-3 transition hover:border-cyan-300/30 hover:bg-white/[0.04]">
      <div className={`mb-2 flex items-center gap-2 ${good ? 'text-emerald-300' : 'text-amber-300'}`}>
        {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<{className?: string}>, { className: 'h-3.5 w-3.5' }) : icon}
        <span className="text-[10px] font-jetbrains uppercase tracking-wider">{label}</span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="font-mona text-sm text-white/85">{value}</p>
        {!hasRuns ? (
          <button onClick={setupCI} disabled={loading} className="flex items-center gap-1 text-[10px] font-medium text-cyan-400 hover:text-cyan-300">
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />} Set up CI
          </button>
        ) : href ? (
          <ExternalLink className="h-3.5 w-3.5 text-white/25 group-hover:text-cyan-200" />
        ) : null}
      </div>
    </div>
  )
  return href ? <a href={href} target="_blank" rel="noreferrer" className="transition-transform hover:-translate-y-0.5">{content}</a> : content
}
