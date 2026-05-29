'use client'

import React, { useState, useEffect } from 'react'
import { Search, Ban, ShieldAlert, ShieldCheck, ChevronLeft, ChevronRight, UserCog } from 'lucide-react'
import { format } from 'date-fns'

interface User {
  id: string
  full_name: string
  email: string
  avatar_url: string
  primary_domain: string
  developer_plan: string
  is_suspended: boolean
  is_banned: boolean
  created_at: string
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState('')

  // Action modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [userToAction, setUserToAction] = useState<User | null>(null)
  const [actionType, setActionType] = useState<'suspend' | 'unsuspend' | 'ban' | 'unban'>('suspend')
  const [confirmText, setConfirmText] = useState('')
  const [actionReason, setActionReason] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        sort: 'created_at',
        order: 'desc'
      })
      if (search.trim()) qs.set('search', search.toLowerCase())

      const res = await fetch(`/api/admin/users?${qs.toString()}`)
      const json = await res.json()
      
      if (json.users) {
        setUsers(json.users)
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
    fetchUsers()
  }, [page, search])

  const openActionModal = (user: User, action: 'suspend' | 'unsuspend' | 'ban' | 'unban') => {
    setUserToAction(user)
    setActionType(action)
    setConfirmText('')
    setActionReason('')
    setModalOpen(true)
  }

  const confirmAction = async () => {
    if (!userToAction) return
    if (actionType === 'ban' && confirmText !== 'BAN') return
    if (actionType === 'unban' && confirmText !== 'UNBAN') return
    
    setIsProcessing(true)
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userToAction.id,
          action: actionType,
          reason: actionReason || undefined
        })
      })
      
      if (!res.ok) {
        const err = await res.json()
        alert(`Failed: ${err.error}`)
      } else {
        fetchUsers()
      }
    } catch (e) {
      console.error(e)
    } finally {
      setIsProcessing(false)
      setModalOpen(false)
      setUserToAction(null)
    }
  }

  return (
    <div className="flex flex-col gap-8 pb-20">
      <div className="flex flex-col gap-2">
        <h1 className="font-lexend font-bold text-[32px] text-white">User Management</h1>
        <p className="font-mona text-[#A0A0A0] text-[14px]">Administer account statuses, enforce suspensions or permanent bans.</p>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-4 bg-[#111] border border-white/[0.05] p-4 rounded-xl">
        <div className="relative flex-1 max-w-[400px]">
          <Search className="w-4 h-4 text-[#888] absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            type="text"
            placeholder="Search users by name..."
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
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">User</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Tier</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Status</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider">Date Joined</th>
                <th className="px-5 py-4 font-mono text-[12px] uppercase text-[#888] font-medium tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="text-center py-12 text-[#888] font-mono text-[13px]">Loading users...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-12 text-[#888] font-mono text-[13px]">No users found.</td></tr>
              ) : (
                users.map(user => (
                  <tr key={user.id} className="border-b border-white/[0.02] hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <img src={user.avatar_url || 'https://www.gravatar.com/avatar/000?d=mp&f=y'} className="w-10 h-10 rounded-full border border-white/10" />
                        <div className="flex flex-col">
                          <span className="text-[14px] font-lexend font-medium text-white">{user.full_name || 'Anonymous User'}</span>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[11px] font-mono text-[#7B2FFF] lowercase tracking-tight">{user.email}</span>
                            <span className="text-[11px] font-mona text-[#888] uppercase tracking-wider">{user.primary_domain || 'No Domain Set'}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 rounded text-[11px] font-mono uppercase tracking-wider ${
                        user.developer_plan === 'developer_pro' ? 'bg-[#7B2FFF]/10 text-[#7B2FFF]' : 'bg-white/5 text-[#888]'
                      }`}>
                        {user.developer_plan === 'developer_pro' ? 'pro' : 'free'}
                      </span>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {user.is_banned ? (
                        <span className="px-2 py-1 rounded bg-red-500/10 text-red-500 text-[11px] font-mono uppercase tracking-wider font-bold">Banned</span>
                      ) : user.is_suspended ? (
                        <span className="px-2 py-1 rounded bg-orange-500/10 text-orange-500 text-[11px] font-mono uppercase tracking-wider font-bold">Suspended</span>
                      ) : (
                        <span className="px-2 py-1 rounded bg-green-500/10 text-green-500 text-[11px] font-mono uppercase tracking-wider font-bold">Active</span>
                      )}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap text-[13px] font-mona text-[#888]">
                      {format(new Date(user.created_at), 'MMM d, yyyy')}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        {user.is_banned ? (
                          <button 
                            onClick={() => openActionModal(user, 'unban')}
                            title="Unban & Restore Account" 
                            className="p-1.5 rounded-md text-[#888] hover:bg-green-500/20 hover:text-green-500 transition-colors"
                          ><ShieldCheck className="w-4 h-4" /></button>
                        ) : (
                          <>
                            {user.is_suspended ? (
                              <button 
                                onClick={() => openActionModal(user, 'unsuspend')}
                                title="Unsuspend" 
                                className="p-1.5 rounded-md text-[#888] hover:bg-green-500/20 hover:text-green-500 transition-colors"
                              ><ShieldCheck className="w-4 h-4" /></button>
                            ) : (
                              <button 
                                onClick={() => openActionModal(user, 'suspend')}
                                title="Suspend" 
                                className="p-1.5 rounded-md text-[#888] hover:bg-orange-500/20 hover:text-orange-500 transition-colors"
                              ><ShieldAlert className="w-4 h-4" /></button>
                            )}
                            <button 
                              onClick={() => openActionModal(user, 'ban')}
                              title="Ban Forever" 
                              className="p-1.5 rounded-md text-[#888] hover:bg-red-500/20 hover:text-red-500 transition-colors"
                            ><Ban className="w-4 h-4" /></button>
                          </>
                        )}
                      </div>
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
            Showing {(page - 1) * 20 + 1}-{Math.min(page * 20, totalItems)} of {totalItems} users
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

      {/* Action Confirmation Modal */}
      {modalOpen && userToAction && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className={`bg-[#111] border rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-4 ${
            actionType === 'ban' ? 'border-red-500/30' : actionType === 'suspend' ? 'border-orange-500/30' : 'border-green-500/30'
          }`}>
            <div className="flex flex-col gap-2">
              <h3 className={`font-lexend font-bold text-[20px] ${
                actionType === 'ban' ? 'text-red-500' : actionType === 'suspend' ? 'text-orange-500' : 'text-green-500'
              }`}>
                {actionType === 'ban' ? 'Confirm Permanent Ban' : actionType === 'unban' ? 'Confirm Unban' : actionType === 'suspend' ? 'Confirm Suspension' : 'Confirm Unsuspension'}
              </h3>
              <p className="font-mona text-[14px] text-[#A0A0A0] leading-relaxed">
                You are about to {actionType === 'unban' ? 'unban and restore' : actionType} <strong className="text-white">"{userToAction.full_name}"</strong>.
                {actionType === 'ban' && ' This action is irreversible.'}
                {' '}This action will be logged for accountability.
              </p>
            </div>
            
            <div className="flex flex-col gap-2 mt-2">
              <span className="font-mono text-[11px] text-[#888] uppercase tracking-wider">Reason (Optional but recommended):</span>
              <input 
                type="text"
                placeholder="Log reason for database records..."
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-4 py-2 font-mono text-[14px] text-white focus:border-[#7B2FFF] outline-none"
              />
            </div>

            {(actionType === 'ban' || actionType === 'unban') && (
              <div className="flex flex-col gap-2 mt-2">
                <span className={`font-mono text-[11px] uppercase tracking-wider ${
                  actionType === 'ban' ? 'text-red-500' : 'text-green-500'
                }`}>
                  Type {actionType === 'ban' ? 'BAN' : 'UNBAN'} to confirm:
                </span>
                <input 
                  type="text"
                  placeholder={actionType === 'ban' ? 'BAN' : 'UNBAN'}
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  className={`w-full bg-[#0A0A0A] border rounded-lg px-4 py-2 font-mono text-[14px] text-white outline-none ${
                    actionType === 'ban' ? 'border-red-500/20 focus:border-red-500' : 'border-green-500/20 focus:border-green-500'
                  }`}
                />
              </div>
            )}

            <div className="flex gap-3 justify-end mt-4">
              <button 
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg font-mona text-[14px] text-white hover:bg-white/[0.05] transition-colors"
              >
                Cancel
              </button>
              <button 
                disabled={
                  (actionType === 'ban' && confirmText !== 'BAN') || 
                  (actionType === 'unban' && confirmText !== 'UNBAN') || 
                  isProcessing
                }
                onClick={confirmAction}
                className={`px-4 py-2 rounded-lg font-mona text-[14px] font-bold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                  actionType === 'ban' ? 'bg-red-500 hover:bg-red-600' : actionType === 'suspend' ? 'bg-orange-500 hover:bg-orange-600' : 'bg-green-500 hover:bg-green-600'
                }`}
              >
                {isProcessing ? 'Processing...' : actionType.charAt(0).toUpperCase() + actionType.slice(1)}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

