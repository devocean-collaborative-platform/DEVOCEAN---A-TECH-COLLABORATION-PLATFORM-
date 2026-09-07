'use client'
// src/features/github-activity/components/GitHubActivityTab.tsx
import { useQueryClient } from '@tanstack/react-query'

import React, { useState, useCallback, useEffect } from 'react'
import { Loader2, Github, AlertCircle, RefreshCw } from 'lucide-react'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { ActivityHeader } from './ActivityHeader'
import { PRSection } from './PRSection'
import { CommitsSection } from './CommitsSection'
import { BranchesSection } from './BranchesSection'
import { PRReviewDrawer } from './PRReviewDrawer'
import { CommitReviewDrawer } from './CommitReviewDrawer'
import { InviteContributorModal } from './InviteContributorModal'
import { RepositoryHealth } from './RepositoryHealth'
import { usePRThreads } from '../hooks/usePRThreads'
import type { PRThread } from '../types'

interface Commit {
  commit_id: string; commit_sha: string; author: string
  author_avatar_url?: string; message: string; github_url: string; created_at: string
}
interface Member { id: string; full_name: string; avatar_url?: string }

interface Props {
  workspaceId: string
  myRole: string
  currentUserId: string
  members: Member[]
}

export function GitHubActivityTab({ workspaceId, myRole, currentUserId, members }: Props) {
  const isAdminOrOwner = myRole === 'owner' || myRole === 'admin'

  // Legacy activity data (commits + repo info from existing API)
  const [commits, setCommits] = useState<Commit[]>([])
  const [currentRepo, setCurrentRepo] = useState('')
  const [allRepos, setAllRepos] = useState<string[]>([])
  const [selectedRepo, setSelectedRepo] = useState<string | null>(null)
  const [activityLoading, setActivityLoading] = useState(true)
  const [activityError, setActivityError] = useState<string | null>(null)
  const [notConnected, setNotConnected] = useState(false)

  // New PR threads (via new API)
  const { data: prThreads = [], isLoading: prLoading } = usePRThreads(workspaceId, selectedRepo ?? currentRepo ?? undefined)

  // UI state
  const [selectedThread, setSelectedThread] = useState<PRThread | null>(null)
  const [selectedCommit, setSelectedCommit] = useState<string | null>(null)
  const [showInvite, setShowInvite] = useState(false)

  // Sync selected thread with latest data from background refetches
  useEffect(() => {
    if (selectedThread) {
      const updated = prThreads.find(t => t.id === selectedThread.id)
      if (updated && JSON.stringify(updated) !== JSON.stringify(selectedThread)) {
        setSelectedThread(updated)
      }
    }
  }, [prThreads, selectedThread])

  const fetchActivity = useCallback(async (repo?: string) => {
    setActivityLoading(true); setActivityError(null); setNotConnected(false)
    try {
      const url = new URL(`${window.location.origin}/api/workspaces/${workspaceId}/github/activity`)
      if (repo) url.searchParams.set('repo', repo)
      const res = await fetch(url.toString())
      const data = await res.json()
      if (!res.ok) {
        if (data?.code === 'not_connected' || res.status === 404) { setNotConnected(true); return }
        throw new Error(data?.error ?? 'Failed to fetch activity')
      }
      setCommits(data.commits ?? [])
      setCurrentRepo(data.repo_name ?? '')
      setAllRepos(data.all_repos ?? [])
    } catch (err: any) {
      setActivityError(err.message)
    } finally {
      setActivityLoading(false)
    }
  }, [workspaceId])

  useEffect(() => { fetchActivity() }, [fetchActivity])

  const handleRepoChange = useCallback((repo: string) => {
    setSelectedRepo(repo); fetchActivity(repo)
  }, [fetchActivity])

  const queryClient = useQueryClient()
  const handleRefresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['pr-threads'] })
    fetchActivity(selectedRepo ?? undefined)
  }, [fetchActivity, selectedRepo, queryClient])

  // ── Loading ───────────────────────────────────────────────────────────────
  if (activityLoading && prLoading) return (
    <div className="flex flex-col items-center justify-center min-h-[400px] text-white/40 space-y-4">
      <Loader2 className="w-10 h-10 animate-spin text-brand-purple" />
      <p className="text-sm font-jetbrains uppercase tracking-[0.2em]">Synchronizing Repository...</p>
    </div>
  )

  if (notConnected) return (
    <div className="flex flex-col items-center justify-center min-h-[400px] p-6 text-center space-y-6">
      <div className="w-20 h-20 rounded-3xl bg-[#4ade80]/10 border border-[#4ade80]/20 flex items-center justify-center shadow-[0_0_40px_rgba(74,222,128,0.15)]">
        <Github className="w-10 h-10 text-[#4ade80]" />
      </div>
      <div>
        <p className="text-white font-lexend font-normal text-2xl tracking-tight mb-2">GitHub Not Connected</p>
        <p className="text-sm text-white/40 font-mona max-w-sm mx-auto leading-relaxed">
          Link a repository in Workspace Settings to enable real-time pull request and commit tracking.
        </p>
      </div>
      <ShinyButton onClick={handleRefresh} variant="ghost" className="border-white/10 text-white/60 hover:text-white">
        <RefreshCw className="w-4 h-4 mr-2" /> Check Again
      </ShinyButton>
    </div>
  )

  if (activityError) return (
    <div className="flex flex-col items-center justify-center min-h-[400px] p-6 text-center space-y-4">
      <div className="w-16 h-16 rounded-md bg-red-500/10 border border-red-500/20 flex items-center justify-center">
        <AlertCircle className="w-8 h-8 text-red-500/70" />
      </div>
      <div>
        <p className="text-white font-lexend font-normal text-xl mb-1">Failed to Load Activity</p>
        <p className="text-sm text-red-400/60 font-mona max-w-xs mx-auto">{activityError}</p>
      </div>
      <ShinyButton onClick={handleRefresh} variant="ghost">Try Again</ShinyButton>
    </div>
  )

  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#050505]">
      <ActivityHeader
        currentRepo={currentRepo}
        allRepos={allRepos}
        selectedRepo={selectedRepo}
        isAdminOrOwner={isAdminOrOwner}
        onRefresh={handleRefresh}
        onRepoChange={handleRepoChange}
        onInvite={() => setShowInvite(true)}
      />

      <div className="max-w-6xl mx-auto p-6 lg:p-10 space-y-12">
        <RepositoryHealth workspaceId={workspaceId} />
        <BranchesSection workspaceId={workspaceId} selectedRepo={selectedRepo ?? currentRepo} members={members} isAdminOrOwner={isAdminOrOwner} />
        <PRSection
          threads={prThreads}
          workspaceId={workspaceId}
          isAdminOrOwner={isAdminOrOwner}
          onOpen={setSelectedThread}
        />
        <CommitsSection commits={commits} onOpenCommit={setSelectedCommit} />
      </div>

      {/* PR Review Drawer */}
      <PRReviewDrawer
        thread={selectedThread}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        isAdminOrOwner={isAdminOrOwner}
        onClose={() => setSelectedThread(null)}
      />

      {/* Commit Review Drawer */}
      <CommitReviewDrawer
        commitSha={selectedCommit}
        workspaceId={workspaceId}
        onClose={() => setSelectedCommit(null)}
      />

      {/* Invite Modal */}
      <InviteContributorModal
        isOpen={showInvite}
        onClose={() => setShowInvite(false)}
        workspaceId={workspaceId}
        members={members}
      />
    </div>
  )
}
