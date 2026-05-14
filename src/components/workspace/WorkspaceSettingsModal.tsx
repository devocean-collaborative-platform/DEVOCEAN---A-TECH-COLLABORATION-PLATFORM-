'use client'

import React, { useState } from 'react'
import { X, Settings2, Loader2, CheckCircle2, Github } from 'lucide-react'
import type { Workspace } from '@/types/workspace.types'
import { cn } from '@/lib/utils/cn'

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

  // Fetch all connected integrations when modal opens
  React.useEffect(() => {
    if (isOpen) {
      fetch(`/api/workspaces/${workspace.id}/github/activity`)
        .then(res => res.json())
        .then(data => {
          if (data.all_repos) {
            setIntegrations(data.all_repos.map((url: string) => ({ repo_url: url })))
          }
        })
        .catch(err => console.error('Failed to fetch integrations', err))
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
                      const data = await res.json()
                      if (!res.ok) {
                        alert(data.error || 'Failed to start GitHub authorization.')
                        return
                      }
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
    </div>
  )
}

