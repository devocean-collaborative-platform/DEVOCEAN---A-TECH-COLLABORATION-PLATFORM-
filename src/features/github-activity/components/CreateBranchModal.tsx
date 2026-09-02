'use client'

import React, { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, GitBranch, Loader2, GitCommit, User, Tag } from 'lucide-react'
import { useCreateBranch } from '../hooks/useBranches'
import type { GitHubBranch } from '../types'

interface Member { id: string; full_name: string; avatar_url?: string }

interface Props {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
  repo: string | null
  members: Member[]
  branches: GitHubBranch[]
}

const TASK_TYPES = [
  { value: 'feature',  label: 'Feature',   color: 'text-purple-400',  bg: 'bg-purple-500/10',  border: 'border-purple-500/30' },
  { value: 'bugfix',   label: 'Bug Fix',    color: 'text-red-400',     bg: 'bg-red-500/10',     border: 'border-red-500/30' },
  { value: 'debug',    label: 'Debug',      color: 'text-yellow-400',  bg: 'bg-yellow-500/10',  border: 'border-yellow-500/30' },
  { value: 'hotfix',   label: 'Hotfix',     color: 'text-orange-400',  bg: 'bg-orange-500/10',  border: 'border-orange-500/30' },
  { value: 'refactor', label: 'Refactor',   color: 'text-blue-400',    bg: 'bg-blue-500/10',    border: 'border-blue-500/30' },
  { value: 'docs',     label: 'Docs',       color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' },
]

export function CreateBranchModal({ isOpen, onClose, workspaceId, repo, members, branches }: Props) {
  const [branchName, setBranchName] = useState('')
  const [baseBranch, setBaseBranch] = useState(branches.find(b => b.name === 'main' || b.name === 'master')?.name || '')
  const [assigneeId, setAssigneeId] = useState('')
  const [taskType, setTaskType] = useState('feature')

  const createBranch = useCreateBranch(workspaceId, repo ?? undefined)

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (!branchName || !baseBranch || !repo) return
    try {
      await createBranch.mutateAsync({ branchName, baseBranch, assigneeId: assigneeId || undefined, taskType })
      handleClose()
    } catch {
      // Error shown below
    }
  }, [branchName, baseBranch, assigneeId, taskType, repo, createBranch])

  const handleClose = useCallback(() => {
    setBranchName('')
    setAssigneeId('')
    setTaskType('feature')
    createBranch.reset()
    onClose()
  }, [onClose, createBranch])

  const selectedTask = TASK_TYPES.find(t => t.value === taskType)

  if (!repo) return null

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[200]"
            onClick={handleClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-x-4 top-[8%] max-w-md mx-auto bg-[#0d0d0d] border border-white/10 rounded-xl shadow-2xl z-[201] overflow-hidden"
          >
            {/* Header */}
            <div className="relative p-6 border-b border-white/[0.06]">
              <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-purple-500/40 to-transparent" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-md bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                    <GitBranch className="w-4 h-4 text-purple-400" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-white text-base">Create Branch</h2>
                    <p className="text-[11px] text-white/40 mt-0.5">New branch in <span className="text-white/60 font-mono">{repo}</span></p>
                  </div>
                </div>
                <button onClick={handleClose} className="p-2 rounded-md hover:bg-white/5 text-white/40 hover:text-white transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto max-h-[75vh] space-y-5">
              <form onSubmit={handleSubmit} className="space-y-5">

                {/* Branch Name */}
                <div className="space-y-2">
                  <label className="text-[11px] font-mono text-white/40 uppercase tracking-widest">Branch Name</label>
                  <div className="relative">
                    <GitBranch className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                    <input
                      type="text"
                      value={branchName}
                      onChange={e => setBranchName(e.target.value.trim())}
                      required
                      placeholder="e.g. feature/new-ui or debug/auth-fix"
                      className="w-full bg-[#0a0a0a] border border-white/10 rounded-lg pl-11 pr-4 py-3 text-sm text-white font-mono placeholder:text-white/20 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all"
                    />
                  </div>
                </div>

                {/* Base Branch */}
                <div className="space-y-2">
                  <label className="text-[11px] font-mono text-white/40 uppercase tracking-widest">Base Branch</label>
                  <div className="relative">
                    <GitCommit className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                    <select
                      value={baseBranch}
                      onChange={e => setBaseBranch(e.target.value)}
                      required
                      className="w-full bg-[#0a0a0a] border border-white/10 rounded-lg pl-11 pr-4 py-3 text-sm text-white font-mono focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all appearance-none"
                    >
                      <option value="">Select base branch...</option>
                      {branches.map(b => (
                        <option key={b.name} value={b.name}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Task Type */}
                <div className="space-y-2">
                  <label className="text-[11px] font-mono text-white/40 uppercase tracking-widest">Task Type</label>
                  <div className="grid grid-cols-3 gap-2">
                    {TASK_TYPES.map(t => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setTaskType(t.value)}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium transition-all ${
                          taskType === t.value
                            ? `${t.bg} ${t.border} ${t.color}`
                            : 'bg-white/[0.02] border-white/10 text-white/40 hover:border-white/20 hover:text-white/60'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Assign Member */}
                <div className="space-y-2">
                  <label className="text-[11px] font-mono text-white/40 uppercase tracking-widest">Assign Member <span className="normal-case text-white/20">(optional)</span></label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                    <select
                      value={assigneeId}
                      onChange={e => setAssigneeId(e.target.value)}
                      className="w-full bg-[#0a0a0a] border border-white/10 rounded-lg pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all appearance-none"
                    >
                      <option value="">Unassigned</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id}>{m.full_name}</option>
                      ))}
                    </select>
                  </div>
                  {assigneeId && selectedTask && (
                    <p className={`text-xs ${selectedTask.color} flex items-center gap-1.5`}>
                      <Tag className="w-3 h-3" />
                      This member will be assigned a <strong>{selectedTask.label}</strong> task on this branch
                    </p>
                  )}
                </div>

                {createBranch.error && (
                  <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3 space-y-1">
                    <p className="text-xs font-semibold text-red-400">Failed to create branch</p>
                    <p className="text-xs text-red-400/80 leading-relaxed">{(createBranch.error as Error).message}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={createBranch.isPending || !branchName || !baseBranch}
                  className="w-full py-3 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-sm transition-all flex items-center justify-center gap-2"
                >
                  {createBranch.isPending ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Creating branch...</>
                  ) : (
                    <><GitBranch className="w-4 h-4" /> Create Branch</>
                  )}
                </button>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}