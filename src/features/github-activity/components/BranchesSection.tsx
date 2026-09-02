'use client'

import React, { useState } from 'react'
import { GitBranch, Clock, ShieldCheck, Github, ExternalLink, Plus, UserCircle2, Lock } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import type { GitHubBranch } from '../types'
import { useBranches } from '../hooks/useBranches'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { cn } from '@/lib/utils/cn'
import { CreateBranchModal } from './CreateBranchModal'

interface Member { id: string; full_name: string; avatar_url?: string }

interface BranchesSectionProps {
  workspaceId: string
  selectedRepo?: string | null
  members?: Member[]
  isAdminOrOwner?: boolean
}

const TASK_TYPE_STYLES: Record<string, { label: string; color: string; bg: string; border: string }> = {
  feature:  { label: 'Feature',  color: 'text-purple-400',  bg: 'bg-purple-500/10',  border: 'border-purple-500/30' },
  bugfix:   { label: 'Bug Fix',  color: 'text-red-400',     bg: 'bg-red-500/10',     border: 'border-red-500/30' },
  debug:    { label: 'Debug',    color: 'text-yellow-400',  bg: 'bg-yellow-500/10',  border: 'border-yellow-500/30' },
  hotfix:   { label: 'Hotfix',   color: 'text-orange-400',  bg: 'bg-orange-500/10',  border: 'border-orange-500/30' },
  refactor: { label: 'Refactor', color: 'text-blue-400',    bg: 'bg-blue-500/10',    border: 'border-blue-500/30' },
  docs:     { label: 'Docs',     color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' },
}

export function BranchesSection({ workspaceId, selectedRepo, members = [], isAdminOrOwner = false }: BranchesSectionProps) {
  const { data: branches = [], isLoading, error } = useBranches(workspaceId, selectedRepo ?? undefined)
  const [showCreateModal, setShowCreateModal] = useState(false)

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
        <div className="p-6 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
              <GitBranch className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-medium text-white">Active Branches</h2>
          </div>
        </div>
        <div className="p-8 flex justify-center items-center">
          <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    )
  }

  if (error) return null

  return (
    <>
      <div className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/[0.01]">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-medium text-white flex items-center gap-2">
                Active Branches
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/70 text-xs font-mono">
                  {branches.length}
                </span>
              </h2>
              <p className="text-sm text-white/50 mt-1">Manage feature branches and latest activity.</p>
            </div>
          </div>

          {isAdminOrOwner ? (
            <ShinyButton onClick={() => setShowCreateModal(true)} className="flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Create Branch
            </ShinyButton>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-white/30 px-3 py-2 rounded-lg border border-white/5 bg-white/[0.02]">
              <Lock className="w-3.5 h-3.5" />
              Admin only
            </div>
          )}
        </div>

        {/* Branch List */}
        <div className="divide-y divide-white/5">
          {branches.length === 0 ? (
            <div className="p-12 text-center text-white/40 font-mono text-sm">
              No branches found in this repository.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6">
              {branches.map((branch) => {
                const taskStyle = branch.assignment?.task_type
                  ? TASK_TYPE_STYLES[branch.assignment.task_type] ?? TASK_TYPE_STYLES.feature
                  : null

                return (
                  <div
                    key={branch.name}
                    className="group p-5 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all flex flex-col justify-between"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-purple-500/10 flex items-center justify-center flex-shrink-0 text-purple-400">
                          {branch.protected ? <ShieldCheck className="w-4 h-4" /> : <GitBranch className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-white font-medium flex items-center gap-2 flex-wrap">
                            <span className="truncate">{branch.name}</span>
                            {branch.protected && (
                              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 flex-shrink-0">
                                Protected
                              </span>
                            )}
                          </h3>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {branch.last_commit_avatar ? (
                              <img src={branch.last_commit_avatar} alt={branch.last_commit_author} className="w-4 h-4 rounded-full flex-shrink-0" />
                            ) : (
                              <div className="w-4 h-4 rounded-full bg-white/10 flex-shrink-0" />
                            )}
                            <span className="text-xs text-white/50 truncate">{branch.last_commit_author}</span>
                            <span className="text-xs text-white/30">•</span>
                            <span className="text-xs text-white/50 flex items-center gap-1 flex-shrink-0">
                              <Clock className="w-3 h-3" />
                              {branch.last_commit_date
                                ? formatDistanceToNow(new Date(branch.last_commit_date), { addSuffix: true })
                                : 'Unknown'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Assigned Member */}
                      {branch.assignment && (
                        <div className="flex flex-col items-end gap-1 flex-shrink-0 ml-2">
                          <div title={`Assigned to ${branch.assignment.assigned_user_name ?? 'member'}`}>
                            {branch.assignment.assigned_user_avatar ? (
                              <img
                                src={branch.assignment.assigned_user_avatar}
                                alt="Assignee"
                                className="w-7 h-7 rounded-full border-2 border-[#0a0a0a]"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-purple-500/20 border-2 border-[#0a0a0a] flex items-center justify-center">
                                <UserCircle2 className="w-4 h-4 text-purple-400" />
                              </div>
                            )}
                          </div>
                          {branch.assignment.assigned_user_name && (
                            <span className="text-[10px] text-white/40 max-w-[80px] truncate text-right">
                              {branch.assignment.assigned_user_name}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Task Type Badge */}
                    {taskStyle && (
                      <div className="pl-11 mb-3">
                        <span className={cn('inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border', taskStyle.color, taskStyle.bg, taskStyle.border)}>
                          {taskStyle.label}
                        </span>
                      </div>
                    )}

                    <div className="mb-4 text-sm text-white/70 line-clamp-2 pl-11 font-mono text-[13px]">
                      {branch.last_commit_message || 'No commit message'}
                    </div>

                    <div className="flex items-center justify-between pl-11 pt-4 border-t border-white/5">
                      <div className="text-xs text-white/40 font-mono flex items-center gap-1.5">
                        <Github className="w-3.5 h-3.5" />
                        {branch.last_commit_sha.substring(0, 7)}
                      </div>
                      <a
                        href={branch.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs font-medium text-purple-400 hover:text-white transition-colors"
                      >
                        View Code <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <CreateBranchModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        workspaceId={workspaceId}
        repo={selectedRepo ?? null}
        members={members}
        branches={branches}
      />
    </>
  )
}