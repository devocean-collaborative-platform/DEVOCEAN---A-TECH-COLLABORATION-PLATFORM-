'use client'

import React, { useEffect, useState } from 'react'
import { 
  GitPullRequest, 
  GitCommit, 
  GitBranch, 
  ExternalLink, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  RefreshCw,
  Github,
  X,
  FileCode2,
  Plus,
  Minus,
  ChevronRight,
  GitMerge
} from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { formatDistanceToNow } from 'date-fns'
import { motion, AnimatePresence } from 'framer-motion'
import { Avatar } from '@/components/ui/Avatar'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { useTeamStore } from '@/store/useTeamStore'

interface PR {
  pr_id: string
  pr_number: number
  title: string
  status: 'draft' | 'open' | 'merged' | 'closed'
  author: string
  author_avatar_url: string
  branch_name: string
  github_url: string
  github_updated_at: string
  merged_at?: string
}

interface Commit {
  commit_id: string
  commit_sha: string
  author: string
  author_login?: string
  author_avatar_url: string
  message: string
  full_message?: string
  branch: string
  github_url: string
  created_at: string
  stats_url?: string
}

interface CommitDetail {
  sha: string
  short_sha: string
  message: string
  author: string
  author_avatar_url: string
  author_github_url: string
  committed_at: string
  github_url: string
  repo_name: string
  stats: {
    total: number
    additions: number
    deletions: number
  }
  files: Array<{
    filename: string
    status: string
    additions: number
    deletions: number
    changes: number
    patch?: string
    blob_url: string
    raw_url: string
  }>
}

interface GitHubActivityProps {
  workspaceId: string
}

export function GitHubActivity({ workspaceId }: GitHubActivityProps) {
  const [prs, setPrs] = useState<PR[]>([])
  const [commits, setCommits] = useState<Commit[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notConnected, setNotConnected] = useState(false)
  const [currentRepo, setCurrentRepo] = useState<string>('')
  const [allRepos, setAllRepos] = useState<string[]>([])
  const [selectedRepo, setSelectedRepo] = useState<string | null>(null)

  // Modal State
  const [selectedCommit, setSelectedCommit] = useState<Commit | null>(null)
  const [commitDetail, setCommitDetail] = useState<CommitDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const members = useTeamStore(state => state.members[workspaceId] || [])

  const getMemberByGithub = (githubAuthor: string, githubLogin: string) => {
    const loginLower = (githubLogin || '').toLowerCase();
    const authorLower = (githubAuthor || '').toLowerCase();
    
    return members.find(m => {
      if (!m.user) return false;
      const url = (m.user.github_url || '').toLowerCase();
      if (loginLower && (url.endsWith(`/${loginLower}`) || url.endsWith(`/${loginLower}/`))) return true;
      if (loginLower && m.user.username.toLowerCase() === loginLower) return true;
      if (authorLower && m.user.full_name.toLowerCase() === authorLower) return true;
      return false;
    });
  }

  const fetchData = async (repo?: string) => {
    setLoading(true)
    setError(null)
    setNotConnected(false)
    try {
      const url = new URL(`${window.location.origin}/api/workspaces/${workspaceId}/github/activity`)
      if (repo) url.searchParams.set('repo', repo)
      
      const res = await fetch(url.toString())
      let data;
      try {
        data = await res.json()
      } catch (parseErr) {
        throw new Error(`Invalid response from server (HTTP ${res.status})`)
      }
      if (!res.ok) {
        if (data?.code === 'not_connected' || res.status === 404) {
          setNotConnected(true)
          return
        }
        throw new Error(data?.error || 'Failed to fetch activity')
      }
      setPrs(data.pull_requests || [])
      setCommits(data.commits || [])
      setCurrentRepo(data.repo_name || '')
      setAllRepos(data.all_repos || [])
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [workspaceId])

  const openCommitDetail = async (commit: Commit) => {
    setSelectedCommit(commit)
    setCommitDetail(null)
    setDetailLoading(true)
    
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/github/commit/${commit.commit_sha}`)
      if (!res.ok) throw new Error('Failed to fetch commit details')
      const data = await res.json()
      setCommitDetail(data)
    } catch (err) {
      console.error(err)
      // We don't clear selectedCommit, user can still see summary
    } finally {
      setDetailLoading(false)
    }
  }

  const closeCommitDetail = () => {
    setSelectedCommit(null)
    setCommitDetail(null)
  }

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-white/40 space-y-4 min-h-[400px]">
        <Loader2 className="w-10 h-10 animate-spin text-brand-purple" />
        <p className="text-sm font-jetbrains uppercase tracking-[0.2em]">Synchronizing Repository...</p>
      </div>
    )
  }

  if (notConnected) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-white/40 p-6 text-center space-y-6 min-h-[400px]">
        <div className="w-20 h-20 rounded-3xl bg-[#4ade80]/10 border border-[#4ade80]/20 flex items-center justify-center shadow-[0_0_40px_rgba(74,222,128,0.15)]">
          <Github className="w-10 h-10 text-[#4ade80]" />
        </div>
        <div className="space-y-2">
          <p className="text-white font-lexend font-bold text-2xl tracking-tight">GitHub Not Connected</p>
          <p className="text-sm max-w-sm mx-auto text-white/40 font-mona leading-relaxed">
            Link a repository in Workspace Settings to enable real-time pull request and commit tracking for your team.
          </p>
        </div>
        <ShinyButton onClick={() => fetchData()} variant="ghost" className="border-white/10 text-white/60 hover:text-white">
          <RefreshCw className="w-4 h-4 mr-2" />
          Check Again
        </ShinyButton>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-white/40 p-6 text-center space-y-4 min-h-[400px]">
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-2">
          <AlertCircle className="w-8 h-8 text-red-500/70" />
        </div>
        <div>
          <p className="text-white font-lexend font-bold text-xl mb-1">Failed to Load Activity</p>
          <p className="text-sm max-w-xs mx-auto font-mona text-red-400/60">{error}</p>
        </div>
        <ShinyButton onClick={() => fetchData()} variant="ghost" className="mt-4">
          Try Again
        </ShinyButton>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#050505]">
      {/* Header Context */}
      <div className="sticky top-0 z-20 bg-[#050505]/90 backdrop-blur-2xl border-b border-white/[0.03] px-4 md:px-10 py-3 md:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 overflow-hidden">
        {/* Shiny Header Background */}
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />
        
        <div>
          <h1 className="font-lexend font-bold text-lg md:text-2xl text-white flex items-center gap-2 tracking-tight">
            <div className="w-8 h-8 rounded-lg bg-white/[0.03] border border-white/[0.08] flex items-center justify-center shadow-inner">
              <Github className="w-4 h-4 text-white/80" />
            </div>
            Activity
          </h1>
          {currentRepo && (
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <div className="flex items-center gap-2.5 bg-white/[0.02] border border-white/[0.06] rounded-full pl-3 pr-1 py-1 shadow-sm">
                <span className="font-jetbrains text-[9px] text-white/30 tracking-[0.2em] uppercase font-bold">Active Context</span>
                {allRepos.length <= 1 ? (
                  <span className="font-mono text-[11px] text-blue-400 font-bold bg-blue-500/10 px-2.5 py-1 rounded-full border border-blue-500/20">
                    {currentRepo.split('/').pop()}
                  </span>
                ) : (
                  <select 
                    value={selectedRepo || currentRepo}
                    onChange={(e) => {
                      setSelectedRepo(e.target.value)
                      fetchData(e.target.value)
                    }}
                    className="bg-[#0D0D0D] border border-white/10 rounded-full px-3 py-1 text-[11px] font-mono text-blue-400 font-bold hover:border-blue-400/40 focus:outline-none focus:ring-1 focus:ring-blue-500/50 transition-all cursor-pointer appearance-none pr-8 relative bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23666%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22/%3E%3C/svg%3E')] bg-[length:10px] bg-[right_10px_center] bg-no-repeat"
                  >
                    {allRepos.map(repo => (
                      <option key={repo} value={repo}>
                        {repo.split('/').pop()}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              
              {allRepos.length > 1 && (
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.02] border border-white/[0.06] shadow-sm">
                   <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                   <span className="font-jetbrains text-[9px] text-white/30 uppercase tracking-[0.15em] font-bold">
                     {allRepos.length} Parallel Streams
                   </span>
                </div>
              )}
            </div>
          )}
        </div>
        <button 
          onClick={() => fetchData(selectedRepo || undefined)}
          className="p-2 md:p-3 rounded-xl md:rounded-2xl bg-white/[0.03] border border-white/10 hover:bg-white/10 text-white/40 hover:text-white transition-all group flex items-center gap-2 self-start sm:self-auto shadow-xl"
        >
          <RefreshCw className="w-3.5 h-3.5 group-active:rotate-180 transition-transform duration-700" />
          <span className="text-[10px] md:text-xs font-bold font-lexend tracking-wide">Refresh Feed</span>
        </button>
      </div>

      <div className="max-w-6xl mx-auto p-6 lg:p-10 space-y-12">
        
        {/* Active Pull Requests Section */}
        <section className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="flex items-center gap-2 border-b border-white/[0.04] pb-3">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <GitPullRequest className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <h2 className="text-sm md:text-lg font-bold text-white font-lexend tracking-tight">Pull Requests</h2>
            <span className="ml-auto text-[9px] font-mono text-white/30 bg-white/5 px-2 py-0.5 rounded-md">{prs.length} Open</span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {prs.length === 0 ? (
              <div className="col-span-full p-8 rounded-2xl border border-dashed border-white/10 bg-white/[0.01] flex flex-col items-center justify-center text-center">
                <GitMerge className="w-8 h-8 text-white/10 mb-3" />
                <p className="text-white/40 font-mona text-sm">No active pull requests at the moment.</p>
              </div>
            ) : prs.map((pr) => {
              const matchedMember = getMemberByGithub(pr.author, pr.author);
              const displayName = matchedMember ? matchedMember.user.full_name : pr.author;
              const displayAvatar = matchedMember?.user.avatar_url || pr.author_avatar_url;

              return (
              <a 
                key={pr.pr_id} 
                href={pr.github_url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="group block relative overflow-hidden p-3.5 sm:p-5 rounded-2xl bg-[#0A0A0A] border border-white/[0.06] hover:border-emerald-500/30 hover:bg-[#0D0D0D] transition-all duration-300 shadow-lg cursor-pointer"
              >
                {/* Static redirect icon, always visible but elegant */}
                <div className="absolute top-3.5 right-3.5 text-white/30 group-hover:text-emerald-400 transition-colors">
                  <ExternalLink className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>

                <div className="flex items-start gap-2.5 sm:gap-4">
                  <div className="shrink-0 mt-0.5">
                    {pr.status === 'merged' ? (
                      <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.15)]">
                        <CheckCircle2 className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5 text-purple-400" />
                      </div>
                    ) : (
                      <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shadow-[0_0_15px_rgba(52,211,153,0.15)]">
                        <GitPullRequest className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5 text-emerald-400" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 pr-6 sm:pr-10">
                    <div className="flex items-center gap-1.5 sm:gap-2 mb-1 sm:mb-1.5">
                      <span className="text-[8px] sm:text-[10px] font-bold text-white/30 font-jetbrains uppercase tracking-widest">PR #{pr.pr_number}</span>
                      <span className={cn(
                        "text-[7px] sm:text-[9px] font-bold px-1 py-0.5 sm:px-1.5 rounded uppercase tracking-widest border",
                        pr.status === 'open' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                        pr.status === 'merged' ? "bg-purple-500/10 text-purple-400 border-purple-500/20" :
                        "bg-white/5 text-white/40 border-white/10"
                      )}>
                        {pr.status}
                      </span>
                    </div>
                    <h3 className="text-[11px] sm:text-sm font-bold text-white font-lexend truncate group-hover:text-emerald-400 transition-colors">
                      {pr.title}
                    </h3>
                    
                    <div className="flex items-center gap-2 sm:gap-4 mt-2 sm:mt-4">
                      <div className="flex items-center gap-1.5 bg-white/5 rounded-full pr-2.5 p-0.5 border border-white/[0.04]">
                        <Avatar src={displayAvatar} fallback={displayName.charAt(0)} className="w-4 h-4 sm:w-5 sm:h-5 rounded-full" />
                        <span className="text-[9px] sm:text-[11px] font-semibold text-white/70 font-mona truncate max-w-[80px] sm:max-w-[100px]">@{displayName}</span>
                      </div>
                      
                      <div className="flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-[11px] font-mona text-white/40 bg-white/5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md border border-white/[0.04]">
                        <GitBranch className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white/30" />
                        <span className="truncate max-w-[90px] sm:max-w-[120px]">{pr.branch_name}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </a>
              )
            })}
          </div>
        </section>

        {/* Recent Commits Section */}
        <section className="space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-150 fill-mode-both">
          <div className="flex items-center gap-2 border-b border-white/[0.04] pb-3">
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <GitCommit className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <h2 className="text-sm md:text-lg font-bold text-white font-lexend tracking-tight">Recent Commits</h2>
            <span className="ml-auto text-[9px] font-mono text-white/30 bg-white/5 px-2 py-0.5 rounded-md">{commits.length} tracked</span>
          </div>

          <div className="bg-[#050505] border border-white/[0.03] rounded-[24px] overflow-hidden shadow-2xl relative group/commits">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/[0.02] via-transparent to-transparent opacity-50 pointer-events-none" />
            
            {commits.length === 0 ? (
              <div className="p-16 text-center flex flex-col items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-white/[0.02] flex items-center justify-center mb-4 border border-white/[0.05]">
                  <GitCommit className="w-6 h-6 text-white/10" />
                </div>
                <p className="text-white/30 font-mona text-sm tracking-wide">No recent commits detected in the tracked branch.</p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.02]">
                {commits.map((commit) => {
                  const matchedMember = getMemberByGithub(commit.author, commit.author_login || '');
                  const displayName = matchedMember ? matchedMember.user.full_name : (commit.author_login || commit.author);
                  const displayAvatar = matchedMember?.user.avatar_url || commit.author_avatar_url;

                  return (
                  <div 
                    key={commit.commit_id} 
                    onClick={() => openCommitDetail(commit)}
                    className="p-5 flex items-start gap-4 hover:bg-white/[0.02] transition-all duration-500 group cursor-pointer relative"
                  >
                    {/* Interactive Accent */}
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-0 group-hover:h-3/4 bg-blue-500/50 transition-all duration-500 rounded-r-full" />
                    
                    <div className="shrink-0 pt-0.5">
                      <div className="p-[1px] rounded-full bg-gradient-to-b from-white/20 to-transparent">
                        <Avatar src={displayAvatar} fallback={displayName.charAt(0)} className="w-9 h-9 rounded-full" />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <p className="text-[13px] font-bold text-white/90 font-lexend truncate group-hover:text-blue-400 transition-colors leading-tight tracking-tight">
                            {commit.message}
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-2 text-[10px] font-mona tracking-wider uppercase">
                          <span className="font-bold text-white/50 bg-white/5 px-1.5 py-0.5 rounded">@{displayName}</span>
                          <span className="text-white/10">•</span>
                          <span className="text-white/30 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-white/20" />
                            {formatDistanceToNow(new Date(commit.created_at))} ago
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="flex flex-col items-end">
                          <span className="text-[10px] font-jetbrains text-blue-400/80 bg-blue-500/5 border border-blue-500/10 px-2 py-0.5 rounded shadow-sm group-hover:bg-blue-500/10 transition-colors tracking-widest">
                            {commit.commit_sha.substring(0, 7)}
                          </span>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-white/[0.03] border border-white/[0.05] flex items-center justify-center group-hover:bg-blue-500/10 group-hover:border-blue-500/20 transition-all">
                          <ChevronRight className="w-4 h-4 text-white/20 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
                        </div>
                      </div>
                    </div>
                  </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* COMMIT DETAIL MODAL */}
      <AnimatePresence>
        {selectedCommit && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
              onClick={closeCommitDetail}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed top-[5%] bottom-[5%] left-[5%] right-[5%] max-w-5xl mx-auto bg-[#0a0a0a] border border-white/10 rounded-2xl shadow-2xl z-[101] flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between p-4 md:p-6 border-b border-white/[0.06] bg-[#0d0d0d] relative shrink-0">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-emerald-500 opacity-50" />
                
                <div className="flex-1 pr-8">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 font-jetbrains text-[8px] text-white/50 tracking-widest uppercase">
                      Commit
                    </span>
                    <span className="font-mono text-[9px] text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                      {selectedCommit.commit_sha.substring(0, 7)}
                    </span>
                    {commitDetail?.repo_name && (
                      <span className="text-[9px] text-white/40 flex items-center gap-1 font-mona">
                        in <span className="font-semibold text-white/60">{commitDetail.repo_name}</span>
                      </span>
                    )}
                  </div>
                  <h2 className="text-sm md:text-xl font-lexend font-bold text-white leading-tight">
                    {commitDetail?.message || selectedCommit.message}
                  </h2>
                  <div className="flex items-center gap-3 mt-4">
                    <Avatar src={getMemberByGithub(selectedCommit.author, selectedCommit.author_login || '')?.user.avatar_url || selectedCommit.author_avatar_url} fallback={(getMemberByGithub(selectedCommit.author, selectedCommit.author_login || '')?.user.full_name || selectedCommit.author_login || selectedCommit.author).charAt(0)} className="w-5 h-5 border border-white/10" />
                    <span className="text-[10px] md:text-sm font-mona text-white/60">
                      <strong className="text-white">@{(getMemberByGithub(selectedCommit.author, selectedCommit.author_login || '')?.user.full_name || selectedCommit.author_login || selectedCommit.author)}</strong> committed {formatDistanceToNow(new Date(selectedCommit.created_at))} ago
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <a 
                    href={selectedCommit.github_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors border border-white/5"
                    title="View on GitHub"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button 
                    onClick={closeCommitDetail}
                    className="p-2 rounded-xl bg-white/5 hover:bg-red-500/20 text-white/60 hover:text-red-400 transition-colors border border-white/5"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#050505] p-6 md:p-8">
                {detailLoading ? (
                  <div className="flex flex-col items-center justify-center h-full text-white/40 space-y-4">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                    <p className="font-jetbrains text-xs uppercase tracking-widest">Fetching diffs...</p>
                  </div>
                ) : !commitDetail ? (
                  <div className="flex flex-col items-center justify-center h-full text-white/40">
                    <AlertCircle className="w-8 h-8 mb-2 text-white/20" />
                    <p>Details could not be loaded.</p>
                  </div>
                ) : (
                  <div className="space-y-8 animate-in fade-in duration-500">
                    
                    {/* Stats Overview */}
                    <div className="grid grid-cols-3 gap-2 sm:gap-4">
                      <div className="relative group/stat bg-[#0d0d0d] border border-white/5 rounded-2xl p-2 sm:p-4 flex flex-col items-center justify-center text-center overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent opacity-0 group-hover/stat:opacity-100 transition-opacity" />
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/5 flex items-center justify-center mb-2">
                          <FileCode2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/50" />
                        </div>
                        <p className="text-[7px] sm:text-[9px] font-jetbrains text-white/30 uppercase tracking-widest mb-0.5">Changed</p>
                        <p className="font-lexend font-bold text-[10px] sm:text-base text-white whitespace-nowrap">{commitDetail.files.length} Files</p>
                      </div>
                      
                      <div className="relative group/stat bg-[#0d0d0d] border border-emerald-500/10 rounded-2xl p-3 sm:p-4 flex flex-col items-center justify-center text-center overflow-hidden shadow-[0_0_20px_rgba(34,197,94,0.02)]">
                        <div className="absolute inset-0 bg-gradient-to-b from-emerald-500/[0.03] to-transparent opacity-0 group-hover/stat:opacity-100 transition-opacity" />
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center mb-2">
                          <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#22c55e]" />
                        </div>
                        <p className="text-[7px] sm:text-[9px] font-jetbrains text-[#22c55e]/50 uppercase tracking-widest mb-0.5">Additions</p>
                        <p className="font-lexend font-bold text-[10px] sm:text-base text-[#22c55e] whitespace-nowrap">{commitDetail.stats.additions}</p>
                      </div>

                      <div className="relative group/stat bg-[#0d0d0d] border border-red-500/10 rounded-2xl p-3 sm:p-4 flex flex-col items-center justify-center text-center overflow-hidden shadow-[0_0_20px_rgba(239,68,68,0.02)]">
                        <div className="absolute inset-0 bg-gradient-to-b from-red-500/[0.03] to-transparent opacity-0 group-hover/stat:opacity-100 transition-opacity" />
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-red-500/10 flex items-center justify-center mb-2">
                          <Minus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ef4444]" />
                        </div>
                        <p className="text-[7px] sm:text-[9px] font-jetbrains text-[#ef4444]/50 uppercase tracking-widest mb-0.5">Deletions</p>
                        <p className="font-lexend font-bold text-[10px] sm:text-base text-[#ef4444] whitespace-nowrap">{commitDetail.stats.deletions}</p>
                      </div>
                    </div>

                    {/* Files Diff List */}
                    <div className="space-y-4">
                      <h3 className="font-lexend font-bold text-xs md:text-base text-white mb-2">File Changes</h3>
                      {commitDetail.files.map((file, idx) => (
                        <div key={idx} className="bg-[#0a0a0a] border border-white/[0.06] rounded-xl overflow-hidden">
                          <div className="flex items-center justify-between p-3 bg-[#0d0d0d] border-b border-white/[0.04]">
                            <div className="flex items-center gap-3 overflow-hidden pr-4">
                              <FileCode2 className="w-3.5 h-3.5 text-white/40 shrink-0" />
                              <span className="font-mono text-[10px] md:text-sm text-white/80 truncate" title={file.filename}>
                                {file.filename}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                              {file.additions > 0 && <span className="text-[#22c55e]">+{file.additions}</span>}
                              {file.deletions > 0 && <span className="text-[#ef4444]">-{file.deletions}</span>}
                            </div>
                          </div>
                          {file.patch && (
                            <div className="overflow-x-auto bg-[#050505] p-2 custom-scrollbar">
                              <pre className="font-mono text-[8px] md:text-[10px] leading-relaxed w-max min-w-full">
                                {file.patch.split('\n').map((line, i) => {
                                  let colorClass = "text-white/60"
                                  let bgClass = "bg-transparent"
                                  if (line.startsWith('+')) {
                                    colorClass = "text-[#22c55e]"
                                    bgClass = "bg-[#22c55e]/10"
                                  } else if (line.startsWith('-')) {
                                    colorClass = "text-[#ef4444]"
                                    bgClass = "bg-[#ef4444]/10"
                                  } else if (line.startsWith('@@')) {
                                    colorClass = "text-blue-400"
                                    bgClass = "bg-blue-400/5"
                                  }
                                  
                                  return (
                                    <div key={i} className={cn("px-2 py-0.5 rounded-sm whitespace-pre", bgClass, colorClass)}>
                                      {line}
                                    </div>
                                  )
                                })}
                              </pre>
                            </div>
                          )}
                          {!file.patch && (
                            <div className="p-4 text-center bg-[#050505]">
                              <span className="font-mona text-xs text-white/30 italic">Binary or large file. Diff not available.</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
