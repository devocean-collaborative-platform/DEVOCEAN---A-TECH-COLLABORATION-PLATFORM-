'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, GitBranch, ExternalLink, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { ShinyButton } from '@/components/ui/ShinyButton'

interface Contribution {
  id: string
  repo_name: string
  repo_url: string
  contribution_type: string
  description: string | null
  contributed_at: string | null
}

interface Props {
  contributions: Contribution[]
  userId: string
  github_username?: string | null
  github_stars?: number
  github_contributions?: number
  github_verified?: boolean
  developerPlan?: string | null
}

const TYPES = [
  { value: 'bug_fix',       label: 'Bug Fix',       color: '#EF4444' },
  { value: 'feature',       label: 'Feature',       color: '#22C55E' },
  { value: 'documentation', label: 'Docs',          color: '#3B82F6' },
  { value: 'design',        label: 'Design',        color: '#8B5CF6' },
  { value: 'tests',         label: 'Tests',         color: '#F97316' },
  { value: 'refactor',      label: 'Refactor',      color: '#14B8A6' },
  { value: 'other',         label: 'Other',         color: '#6B7280' },
]

const BLANK = { repo_name: '', repo_url: 'https://github.com/', contribution_type: 'feature', description: '', contributed_at: '' }

export default function SettingsOpenSourceForm({ 
  contributions: init, 
  userId,
  github_username,
  github_stars = 0,
  github_contributions = 0,
  github_verified = false,
  developerPlan
}: Props) {
  const [items, setItems] = useState(init)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(BLANK)
  const [saving, setSaving] = useState(false)
  
  // GitHub Sync State
  const [ghUsername, setGhUsername] = useState(github_username || '')
  const [syncing, setSyncing] = useState(false)
  const [ghMetrics, setGhMetrics] = useState({ 
    stars: github_stars, 
    contributions: github_contributions, 
    verified: github_verified 
  })

  const router = useRouter()

  const handleGitHubSync = async () => {
    if (developerPlan !== 'developer_pro') {
      toast.error('Upgrade to pro to avail this feature');
      window.dispatchEvent(new CustomEvent('DEVOCEAN-upgrade-trigger', { detail: 'github_sync' }))
      return
    }
    
    if (!ghUsername) {
      toast.error('Enter your GitHub username first.')
      return
    }
    setSyncing(true)
    try {
      const res = await fetch('/api/sync/github', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ githubUsername: ghUsername }),
      })
      if (!res.ok) {
        const b = await res.json().catch(() => ({}))
        throw new Error(b?.error || `Sync failed: ${res.status}`)
      }
      const { data } = await res.json()
      setGhMetrics({ stars: data.stars, contributions: data.contributions, verified: true })
      toast.success('GitHub metrics synchronized!')
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to sync GitHub data')
    } finally {
      setSyncing(false)
    }
  }

  const handleAdd = async () => {
    if (!form.repo_name || !form.repo_url) {
      toast.error('Repo name and URL are required.')
      return
    }
    if (!form.repo_url.startsWith('https://github.com/')) {
      toast.error('URL must start with https://github.com/')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/users/open-source', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo_name: form.repo_name,
          repo_url: form.repo_url,
          contribution_type: form.contribution_type,
          description: form.description || null,
          contributed_at: form.contributed_at || null,
        }),
      })
      if (!res.ok) {
        const b = await res.json().catch(() => ({}))
        throw new Error(b?.error || `Error ${res.status}`)
      }
      const { item } = await res.json()
      setItems(prev => [item, ...prev])
      setForm(BLANK)
      setAdding(false)
      toast.success('Contribution added!')
      router.refresh()
    } catch (err: unknown) {
      toast.error(`Failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id))
    try {
      const dr = await fetch(`/api/users/open-source?id=${id}`, { method: 'DELETE' })
      if (!dr.ok) throw new Error('Delete failed')
      toast.success('Contribution removed.')
      router.refresh()
    } catch {
      toast.error('Failed to remove.')
      setItems(init)
    }
  }

  const getType = (val: string) => TYPES.find(t => t.value === val) || TYPES[6]

  return (
    <div className="space-y-8">
      {/* GitHub Technical Verification - NEW SECTION */}
      <div className="bg-[#1b1b20] border border-white/5 rounded-3xl p-6 shadow-[8px_8px_20px_rgba(0,0,0,0.4)] overflow-hidden relative group">
        {/* Animated Background Glow */}
        <div className="absolute -top-20 -right-20 w-64 h-64 bg-purple-600/10 rounded-full blur-[80px] group-hover:bg-purple-600/20 transition-colors duration-700"></div>
        
        <div className="relative z-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <GitBranch className="w-5 h-5 text-purple-500" />
                Technical Proof of Work
              </h3>
              <p className="text-xs text-gray-500 font-mona">Sync your GitHub profile to surface verified technical metrics.</p>
            </div>

            <div className="flex items-center gap-3">
              <input
                value={ghUsername}
                onChange={e => setGhUsername(e.target.value)}
                placeholder="GitHub Username"
                className="bg-[#121215] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-gray-700 focus:outline-none focus:border-purple-500/50 transition-all w-full md:w-48"
              />
              <button
                onClick={handleGitHubSync}
                disabled={syncing}
                className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shrink-0"
              >
                {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Sync'}
              </button>
            </div>
          </div>

          {/* Metrics Display */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
            <div className="p-4 rounded-2xl bg-[#121215] border border-white/5 shadow-inner flex flex-col items-center justify-center text-center group/metric transition-all hover:border-purple-500/30">
              <span className="text-[10px] font-black text-gray-500 uppercase tracking-tighter mb-1">Total Stars</span>
              <span className="text-2xl font-black text-white font-lexend group-hover:text-purple-400 transition-colors">{ghMetrics.stars}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#121215] border border-white/5 shadow-inner flex flex-col items-center justify-center text-center group/metric transition-all hover:border-purple-500/30">
              <span className="text-[10px] font-black text-gray-500 uppercase tracking-tighter mb-1">Public Repos</span>
              <span className="text-2xl font-black text-white font-lexend group-hover:text-purple-400 transition-colors">{ghMetrics.contributions}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#121215] border border-white/5 shadow-inner flex flex-col items-center justify-center text-center group/metric transition-all hover:border-purple-500/30">
              <span className="text-[10px] font-black text-gray-500 uppercase tracking-tighter mb-1">Verification</span>
              <div className="flex items-center gap-1.5">
                {ghMetrics.verified ? (
                  <>
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                    <span className="text-sm font-black text-green-500 uppercase">Verified</span>
                  </>
                ) : (
                  <>
                    <div className="w-2 h-2 rounded-full bg-gray-700"></div>
                    <span className="text-sm font-black text-gray-700 uppercase">Not Linked</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between px-2">
        <div>
          <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-3">
             <div className="w-1.5 h-6 bg-purple-600 rounded-full"></div>
             Open Source
          </h2>
          <p className="text-[11px] font-bold text-gray-500 uppercase tracking-widest mt-1 ml-4">Impact on ecosystem</p>
        </div>
        {!adding && (
          <button
            onClick={() => setAdding(true)}
            className="flex items-center gap-2 text-[11px] font-black text-purple-400 hover:text-purple-300 border border-purple-500/30 hover:border-purple-500 hover:bg-purple-500/5 px-4 py-2 rounded-xl transition-all uppercase tracking-widest"
          >
            <Plus className="w-4 h-4" /> Add New
          </button>
        )}
      </div>

      <div className="space-y-4">
        {/* Add form */}
        {adding && (
          <div className="p-6 rounded-3xl border border-white/5 bg-[#1b1b20] shadow-[inset_4px_4px_10px_rgba(0,0,0,0.5)] space-y-5 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Repository Name</label>
                <input
                  value={form.repo_name}
                  onChange={e => setForm({ ...form, repo_name: e.target.value })}
                  placeholder="e.g. facebook/react"
                  className="w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-3 text-white text-sm placeholder:text-gray-700 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">GitHub URL</label>
                <input
                  value={form.repo_url}
                  onChange={e => setForm({ ...form, repo_url: e.target.value })}
                  placeholder="https://github.com/..."
                  className="w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-3 text-white text-sm placeholder:text-gray-700 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Type of Effort</label>
                <select
                  value={form.contribution_type}
                  onChange={e => setForm({ ...form, contribution_type: e.target.value })}
                  className="w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-3 text-white text-sm shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all cursor-pointer appearance-none"
                >
                  {TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Contribution Date</label>
                <input
                  type="date"
                  value={form.contributed_at}
                  onChange={e => setForm({ ...form, contributed_at: e.target.value })}
                  className="w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-3 text-white text-sm shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all [color-scheme:dark]"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Details (Optional)</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Briefly describe your contribution..."
                className="w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-3 text-white text-sm placeholder:text-gray-700 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all resize-none"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button 
                onClick={() => { setAdding(false); setForm(BLANK) }} 
                className="text-[11px] font-black text-gray-500 hover:text-white uppercase tracking-widest transition-colors mr-4"
              >
                Discard
              </button>
              <ShinyButton 
                onClick={handleAdd} 
                disabled={saving} 
                className="!text-[11px] !font-black !px-6 !py-3 bg-purple-600 hover:bg-purple-500 !rounded-xl uppercase tracking-widest"
              >
                {saving ? 'Publishing…' : 'Publish Contribution'}
              </ShinyButton>
            </div>
          </div>
        )}

        {/* Existing contributions */}
        <div className="grid grid-cols-1 gap-3">
          {items.map((item) => {
            const t = getType(item.contribution_type)
            return (
              <div key={item.id} className="group relative p-5 rounded-2xl bg-[#1b1b20] border border-white/5 shadow-[4px_4px_10px_rgba(0,0,0,0.5),-4px_-4px_10px_rgba(255,255,255,0.01)] hover:border-white/20 transition-all duration-300">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] flex items-center justify-center shrink-0">
                      <GitBranch className="w-5 h-5 text-purple-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">{item.repo_name}</span>
                        <a href={item.repo_url} target="_blank" rel="noopener noreferrer" className="text-gray-600 hover:text-purple-400 transition-colors shrink-0">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border"
                          style={{ color: t.color, borderColor: `${t.color}30`, backgroundColor: `${t.color}10` }}
                        >
                          {t.label}
                        </span>
                        {item.contributed_at && (
                          <span className="text-[10px] font-bold text-gray-600">
                            {new Date(item.contributed_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="p-2 text-gray-700 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {item.description && (
                  <p className="text-xs text-gray-400 mt-3 pl-[52px] leading-relaxed line-clamp-2 italic">"{item.description}"</p>
                )}
              </div>
            )
          })}
        </div>

        {items.length === 0 && !adding && (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-4 rounded-3xl bg-[#1b1b20] border border-white/5 shadow-[8px_8px_16px_rgba(0,0,0,0.5),-8px_-8px_16px_rgba(255,255,255,0.01)] border-dashed">
            <GitBranch className="w-8 h-8 text-gray-700" />
            <p className="text-gray-500 text-sm font-medium">No contributions added yet.</p>
          </div>
        )}
      </div>
    </div>
  )
}

