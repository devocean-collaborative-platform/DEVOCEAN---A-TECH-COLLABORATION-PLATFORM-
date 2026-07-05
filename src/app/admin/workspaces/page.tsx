'use client'

import React, { useState, useEffect } from 'react'
import { Search, ShieldAlert, Building2, ChevronLeft, ChevronRight, Users } from 'lucide-react'
import { format } from 'date-fns'

interface Workspace {
  id: string
  name: string
  workspace_status: string
  created_at: string
  member_count: number
  payment_mode?: string
}

export default function AdminWorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState('')

  const fetchWorkspaces = async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        sort: 'created_at',
        order: 'desc'
      })
      if (search.trim()) qs.set('search', search.toLowerCase())

      const res = await fetch(`/api/admin/workspaces?${qs.toString()}`)
      const json = await res.json()
      
      if (json.workspaces) {
        setWorkspaces(json.workspaces)
        setTotalItems(json.total)
        setTotalPages(Math.ceil(json.total / 20))
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchWorkspaces()
  }, [page, search])

  return (
    <div className="flex flex-col gap-8 pb-20">
      <div className="flex flex-col gap-2">
        <h1 className="font-lexend font-bold text-[32px] text-white">Workspace Overview</h1>
        <p className="font-mona text-[#A0A0A0] text-[14px]">Monitor platform adoption and active teams. Content and chats are strictly private.</p>
      </div>

      <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-blue-400 mt-0.5" />
        <div className="flex flex-col gap-1">
          <span className="font-mona text-[14px] text-blue-400 font-bold">Privacy Notice</span>
          <span className="font-mona text-[13px] text-blue-300/80">
            Due to DEVOCEAN's strict zero-knowledge architecture, administrators cannot view workspace contents, projects within teams, or messages. Only metadata is visible for analytics.
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-4 bg-[#111] border border-white/[0.05] p-4 rounded-xl">
        <div className="relative flex-1 max-w-[400px]">
          <Search className="w-4 h-4 text-[#888] absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            type="text"
            placeholder="Search teams by name..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg pl-9 pr-4 py-2 font-mona text-[13px] text-white focus:border-[#7B2FFF] outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="w-full bg-[#111] border border-white/[0.05] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0A0A0A] border-b border-white/[0.05]">
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Workspace</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Status</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Payment Mode</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Members</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Created</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="text-center py-12 text-[#888] font-mono text-[13px]">Loading workspaces...</td></tr>
              ) : workspaces.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-12 text-[#888] font-mono text-[13px]">No workspaces found.</td></tr>
              ) : (
                workspaces.map(workspace => (
                  <tr key={workspace.id} className="border-b border-white/[0.02] hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-[#888]" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[14px] font-lexend font-medium text-white">{workspace.name}</span>
                          <span className="text-[11px] font-mono text-[#555]">{workspace.id}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 rounded text-[11px] font-mono uppercase tracking-wider ${
                        workspace.workspace_status === 'active' ? 'bg-green-500/10 text-green-500' : 
                        workspace.workspace_status === 'archived' ? 'bg-orange-500/10 text-orange-500' : 'bg-white/5 text-[#888]'
                      }`}>
                        {workspace.workspace_status || 'unknown'}
                      </span>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {workspace.payment_mode === 'manual' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
                          Manual
                        </span>
                      ) : workspace.payment_mode === 'automatic' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
                          Automatic
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded text-[11px] font-mono text-[#555] bg-white/5">
                          —
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-[#A0A0A0] text-[13px] font-mono">
                        <Users className="w-3.5 h-3.5 text-[#555]" /> {workspace.member_count}
                      </div>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap text-[13px] font-mona text-[#888]">
                      {format(new Date(workspace.created_at), 'MMM d, yyyy')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 bg-[#0A0A0A] border-t border-white/[0.05] flex items-center justify-between">
          <span className="font-mona text-[13px] text-[#888]">
            Showing {(page - 1) * 20 + 1}-{Math.min(page * 20, totalItems)} of {totalItems} workspaces
          </span>
          <div className="flex items-center gap-2">
            <button 
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
              className="p-1.5 rounded-md border border-white/10 text-[#888] hover:text-white disabled:opacity-30 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-[13px] text-white px-2">Page {page} of {Math.max(1, totalPages)}</span>
            <button 
              disabled={page === totalPages || totalPages === 0}
              onClick={() => setPage(p => p + 1)}
              className="p-1.5 rounded-md border border-white/10 text-[#888] hover:text-white disabled:opacity-30 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

    </div>
  )
}

