import React, { useState } from 'react'
import { GitBranch, Clock, ShieldCheck, Github, ExternalLink, Plus, UserCircle2 } from 'lucide-react'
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
}

export function BranchesSection({ workspaceId, selectedRepo, members = [] }: BranchesSectionProps) {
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
          <div className="w-6 h-6 border-2 border-brand-purple border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    )
  }

  if (error) {
    return null // or a professional error state
  }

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
          
          <ShinyButton onClick={() => setShowCreateModal(true)} className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Create Branch
          </ShinyButton>
        </div>

        {/* Branch List */}
        <div className="divide-y divide-white/5">
          {branches.length === 0 ? (
            <div className="p-12 text-center text-white/40 font-mono text-sm">
              No branches found in this repository.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6">
              {branches.map((branch) => (
                <div 
                  key={branch.name}
                  className="group p-5 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-full bg-brand-purple/10 flex items-center justify-center flex-shrink-0 text-brand-purple">
                        {branch.protected ? <ShieldCheck className="w-4 h-4" /> : <GitBranch className="w-4 h-4" />}
                      </div>
                      <div>
                        <h3 className="text-white font-medium flex items-center gap-2">
                          {branch.name}
                          {branch.protected && (
                            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400">
                              Protected
                            </span>
                          )}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          {branch.last_commit_avatar ? (
                            <img src={branch.last_commit_avatar} alt={branch.last_commit_author} className="w-4 h-4 rounded-full" />
                          ) : (
                            <div className="w-4 h-4 rounded-full bg-white/10" />
                          )}
                          <span className="text-xs text-white/50">{branch.last_commit_author}</span>
                          <span className="text-xs text-white/30">•</span>
                          <span className="text-xs text-white/50 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {branch.last_commit_date ? formatDistanceToNow(new Date(branch.last_commit_date), { addSuffix: true }) : 'Unknown'}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Assigned Member Avatar */}
                    {branch.assignment && (
                      <div className="flex flex-col items-end" title={`Assigned to ${branch.assignment.assigned_user_name}`}>
                        {branch.assignment.assigned_user_avatar ? (
                          <img src={branch.assignment.assigned_user_avatar} alt="Assignee" className="w-7 h-7 rounded-full border-2 border-[#0a0a0a]" />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-brand-purple/20 border-2 border-[#0a0a0a] flex items-center justify-center">
                            <UserCircle2 className="w-4 h-4 text-brand-purple" />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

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
                      className="flex items-center gap-1.5 text-xs font-medium text-brand-purple hover:text-white transition-colors"
                    >
                      View Code <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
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
