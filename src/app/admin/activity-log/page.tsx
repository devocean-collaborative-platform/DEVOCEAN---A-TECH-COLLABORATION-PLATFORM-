'use client'

import React, { useState, useEffect } from 'react'
import { Activity, Search, Filter, ShieldAlert, ChevronLeft, ChevronRight, Terminal, Wifi } from 'lucide-react'
import { format } from 'date-fns'
import { createClient } from '@/lib/supabase/client'

interface ActionLog {
  id: string
  admin_id: string
  action_type: string
  target_id: string
  details: Record<string, unknown>
  ip_address: string | null
  created_at: string
  admin: {
    full_name: string
    avatar_url: string
  } | null
}

export default function AdminActivityLogPage() {
  const [logs, setLogs] = useState<ActionLog[]>([])
  const [loading, setLoading] = useState(true)
   const [page, setPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLive, setIsLive] = useState(false)
  
  // Filters
  const [typeFilter, setTypeFilter] = useState('all')

  const fetchLogs = async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({
        page: page.toString(),
        limit: '10',
      })
      if (typeFilter !== 'all') {
        qs.set('type', typeFilter)
      }

      const res = await fetch(`/api/admin/activity-log?${qs.toString()}`)
      const json = await res.json()
      
      if (json.logs) {
        setLogs(json.logs)
        setTotalItems(json.total)
        setTotalPages(Math.ceil(json.total / 10))
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

   useEffect(() => {
    fetchLogs()
  }, [page, typeFilter])

  useEffect(() => {
    const supabase = createClient()
    
    // Subscribe to admin_action_log
    const channel = supabase
      .channel('admin_audit_log_live')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'admin_action_log'
        },
        () => {
          // If on page 1, refresh to show new log
          if (page === 1) {
            fetchLogs()
          } else {
            // Optional: Notify user of new item
          }
        }
      )
      .subscribe((status) => {
        setIsLive(status === 'SUBSCRIBED')
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [page])

  return (
    <div className="flex flex-col gap-8 pb-20">
       <div className="flex flex-col gap-2 relative">
        <div className="flex items-center justify-between">
          <h1 className="font-lexend font-bold text-[32px] text-white">System Activity Log</h1>
          <div className="flex items-center gap-2 px-3 py-1 bg-white/[0.03] border border-white/10 rounded-full">
            <div className={`w-2 h-2 rounded-full ${isLive ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
            <span className="font-mono text-[10px] text-[#888] uppercase tracking-widest">
              {isLive ? 'Live Sync Active' : 'Offline'}
            </span>
          </div>
        </div>
        <p className="font-mona text-[#A0A0A0] text-[14px]">Immutable cryptographic audit trail for all administrative actions.</p>
      </div>

      <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-red-400 mt-0.5" />
        <div className="flex flex-col gap-1">
          <span className="font-mona text-[14px] text-red-400 font-bold">Immutable Ledger</span>
          <span className="font-mona text-[13px] text-red-300/80">
            For security and compliance, entries in this table cannot be modified or deleted, even by Super Admins. Database-level triggers actively prevent TAMPER commands.
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-4 bg-[#111] border border-white/[0.05] p-4 rounded-xl">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#888]" />
          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }}
            className="bg-[#0A0A0A] border border-white/10 rounded-lg px-3 py-2 font-mona text-[13px] text-white outline-none cursor-pointer min-w-[200px]"
          >
            <option value="all">All Action Types</option>
            <option value="delete_project">Delete Project</option>
            <option value="delete_opinion">Delete Opinion</option>
            <option value="suspend_user">Suspend User</option>
            <option value="unsuspend_user">Unsuspend User</option>
            <option value="ban_user">Ban User</option>
            <option value="unban_user">Unban User</option>
            <option value="moderate_review">Moderate Review</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="w-full bg-[#111] border border-white/[0.05] rounded-xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0A0A0A] border-b border-white/[0.05]">
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider w-48">Timestamp</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider w-48">Administrator</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider w-40">Action</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Target ID & Policy Metadata payload</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="text-center py-12 text-[#888] font-mono text-[13px]">Loading immutable logs...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={4} className="text-center py-12 text-[#888] font-mono text-[13px]">No audit logs found matching criteria.</td></tr>
              ) : (
                logs.map(log => {
                  const isAdminBot = !log.admin
                  return (
                    <tr key={log.id} className="border-b border-white/[0.02] hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap text-[13px] font-mono text-[#888]">
                        {format(new Date(log.created_at), 'yyyy-MM-dd HH:mm:ss')}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {isAdminBot ? (
                            <Terminal className="w-5 h-5 text-red-500" />
                          ) : (
                            <img src={log.admin?.avatar_url || 'https://www.gravatar.com/avatar/000?d=mp&f=y'} className="w-6 h-6 rounded-full border border-white/10" />
                          )}
                          <div className="flex flex-col">
                            <span className="text-[13px] font-mona text-white">{isAdminBot ? 'SYSTEM_BOT' : log.admin?.full_name}</span>
                            <span className="text-[10px] font-mono text-[#555]">{log.admin_id.split('-')[0]}***</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 rounded text-[11px] font-mono uppercase tracking-wider font-bold ${
                          log.action_type.includes('delete') || log.action_type.includes('ban') 
                            ? 'bg-red-500/10 text-red-500' 
                            : log.action_type.includes('suspend') 
                              ? 'bg-orange-500/10 text-orange-500'
                              : 'bg-blue-500/10 text-blue-400'
                        }`}>
                          {log.action_type}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-2">
                          <span className="text-[12px] font-mono text-[#A0A0A0]">Target: <span className="text-white">{log.target_id || 'N/A'}</span></span>
                          {log.details && Object.keys(log.details).length > 0 && (
                            <div className="p-3 bg-[#0A0A0A] border border-white/[0.03] rounded-lg">
                              <pre className="text-[11px] font-mono text-[#888] whitespace-pre-wrap break-all">
                                {JSON.stringify(log.details, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 bg-[#0A0A0A] border-t border-white/[0.05] flex items-center justify-between">
          <span className="font-mona text-[13px] text-[#888]">
            Showing {(page - 1) * 10 + 1}-{Math.min(page * 10, totalItems)} of {totalItems} logs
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

