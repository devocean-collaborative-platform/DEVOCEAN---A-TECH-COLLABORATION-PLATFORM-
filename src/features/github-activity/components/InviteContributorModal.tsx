'use client'
// src/features/github-activity/components/InviteContributorModal.tsx

import React, { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, UserPlus, Github, Loader2 } from 'lucide-react'
import { GitHubRole } from '../types'
import { useRepoInvite } from '../hooks/useRepoInvite'
import { GitConfigCard } from './GitConfigCard'

interface Member { id: string; full_name: string; avatar_url?: string; github_username?: string }

interface Props {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
  members: Member[]
}

const ROLES = [
  { value: GitHubRole.READ,     label: 'Read',     desc: 'View code only' },
  { value: GitHubRole.PUSH,     label: 'Contributor', desc: 'Push to branches' },
  { value: GitHubRole.MAINTAIN, label: 'Maintainer', desc: 'Manage + merge PRs' },
]

export function InviteContributorModal({ isOpen, onClose, workspaceId, members }: Props) {
  const [selectedUserId, setSelectedUserId] = useState('')
  const [githubUsername, setGithubUsername] = useState('')
  const [role, setRole] = useState<GitHubRole>(GitHubRole.PUSH)
  const [result, setResult] = useState<{ name: string; email: string } | null>(null)

  const invite = useRepoInvite(workspaceId)

  const selectedMember = members.find(m => m.id === selectedUserId)

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUserId || !githubUsername) return
    invite.reset()  // clear any previous error before retrying
    try {
      const data = await invite.mutateAsync({ userId: selectedUserId, githubUsername, role })
      setResult({ name: data.git_config.name, email: data.git_config.email })
    } catch {
      // error is stored in invite.error by react-query and displayed below
    }
  }, [selectedUserId, githubUsername, role, invite])

  const handleClose = useCallback(() => {
    setSelectedUserId(''); setGithubUsername(''); setResult(null)
    onClose()
  }, [onClose])

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[200]" onClick={handleClose} />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-x-4 top-[10%] max-w-md mx-auto bg-[#0d0d0d] border border-white/10 rounded-md shadow-2xl z-[201] overflow-hidden"
          >
            {/* Header */}
            <div className="relative p-6 border-b border-white/[0.06]">
              <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-purple-500/40 to-transparent" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-md bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                    <UserPlus className="w-4 h-4 text-purple-400" />
                  </div>
                  <div>
                    <h2 className="font-lexend font-normal text-white text-base">Invite Contributor</h2>
                    <p className="text-[11px] text-white/40 font-mona">Link workspace member to GitHub repo</p>
                  </div>
                </div>
                <button onClick={handleClose} className="p-2 rounded-md hover:bg-white/5 text-white/40 hover:text-white transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto max-h-[70vh] custom-scrollbar">
              {!result ? (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Member selector */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-jetbrains text-white/40 uppercase tracking-widest">
                      Workspace Member
                    </label>
                    <select
                      value={selectedUserId}
                      onChange={e => setSelectedUserId(e.target.value)}
                      required
                      className="w-full bg-[#0a0a0a] border border-white/10 rounded-md px-4 py-3 text-sm text-white font-mona focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all appearance-none"
                    >
                      <option value="">Select a member...</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id}>{m.full_name}</option>
                      ))}
                    </select>
                  </div>

                  {/* GitHub username */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-jetbrains text-white/40 uppercase tracking-widest">
                      GitHub Username
                    </label>
                    <div className="relative">
                      <Github className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                      <input
                        type="text"
                        value={githubUsername}
                        onChange={e => setGithubUsername(e.target.value.trim())}
                        required
                        placeholder="e.g. jai2004ram"
                        className="w-full bg-[#0a0a0a] border border-white/10 rounded-md pl-11 pr-4 py-3 text-sm text-white font-mono placeholder:text-white/20 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all"
                      />
                    </div>
                  </div>

                  {/* Role */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-jetbrains text-white/40 uppercase tracking-widest">
                      Repository Role
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {ROLES.map(r => (
                        <button key={r.value} type="button" onClick={() => setRole(r.value)}
                          className={`p-3 rounded-md border text-center transition-all ${
                            role === r.value
                              ? 'bg-purple-500/10 border-purple-500/30 text-purple-400'
                              : 'bg-white/[0.02] border-white/[0.06] text-white/40 hover:border-white/20'
                          }`}
                        >
                          <p className="text-xs font-normal font-lexend">{r.label}</p>
                          <p className="text-[9px] font-mona mt-0.5 opacity-70">{r.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {invite.error && (
                    <div className="rounded-md bg-red-500/10 border border-red-500/20 px-4 py-3 space-y-1">
                      <p className="text-xs font-semibold text-red-400 font-mona">
                        Invite Failed
                      </p>
                      <p className="text-xs text-red-400/80 font-mona leading-relaxed">
                        {(invite.error as Error).message}
                      </p>
                    </div>
                  )}

                  <button type="submit" disabled={invite.isPending || !selectedUserId || !githubUsername}
                    className="w-full py-3 rounded-md bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-lexend font-normal text-sm transition-all flex items-center justify-center gap-2"
                  >
                    {invite.isPending
                      ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending Invite...</>
                      : <><UserPlus className="w-4 h-4" /> Send Invite & Link Identity</>
                    }
                  </button>
                </form>
              ) : (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 rounded-md bg-emerald-400 animate-pulse" />
                    <p className="text-sm font-lexend font-normal text-emerald-400">
                      Invite sent to @{githubUsername}!
                    </p>
                  </div>
                  <p className="text-xs text-white/40 font-mona mb-1">
                    Share these commands with <strong className="text-white/70">{selectedMember?.full_name}</strong> to stamp their commits with their verified identity.
                  </p>
                  <GitConfigCard name={result.name} email={result.email} />
                  <button onClick={handleClose} className="w-full mt-4 py-3 rounded-md bg-white/5 hover:bg-white/10 text-white/60 hover:text-white font-lexend font-normal text-sm transition-all">
                    Done
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
