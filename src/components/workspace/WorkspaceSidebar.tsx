'use client'

import React, { useState, useRef, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { 
  ArrowLeft, 
  UserCircle, 
  LogOut, 
  Shield, 
  Settings2,
  Users,
  Target,
  Layers,
  Zap,
  Globe,
  Briefcase,
  UserPlus,
  Lock,
  ChevronRight,
  User
} from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import type { Workspace } from '@/types'

import { useTeamStore } from '@/store/useTeamStore'
import { useUserStore } from '@/store/useUserStore'
import { WorkspaceSidebarProps } from './types'
import { PROJECT_TYPE_ICONS, PROJECT_TYPE_LABELS } from '../../lib/workspace/constants'
import LeaveRequestModal from '../active-team/LeaveRequestModal'

export const WorkspaceSidebar = ({ 
  workspace, 
  members: initialMembers, 
  myRole: initialRole, 
  myMembership: initialMembership 
}: WorkspaceSidebarProps) => {
  const params = useParams()
  const workspaceId = params.workspaceId as string
  const storeMembers = useTeamStore(state => state.members[workspaceId])
  const members = ((storeMembers && storeMembers.length > 0) ? storeMembers : initialMembers).map(m => ({
    ...m,
    users: (m as any).users || (m as any).user
  })) as any[]
  
  // members mapped above — storeMembers takes priority over server-fetched initialMembers
  const [width, setWidth] = useState(300)
  const [isResizing, setIsResizing] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false)
  const [pendingLeaveRequests, setPendingLeaveRequests] = useState<any[]>([])
  
  const profile = useUserStore(state => state.profile)
  
  const myMembership = members.find(m => m.users?.id === profile?.id) || initialMembership
  const myRole = (myMembership?.role || initialRole || 'member').toLowerCase()

  const owner = members.find(m => m.role?.toLowerCase() === 'owner')
  const ownerName = owner?.users?.full_name || 'Project Owner'
  const accent = (workspace as any).accent_color || '#10b981'

  useEffect(() => {
    fetchLeaveRequests()
  }, [workspaceId])

  const fetchLeaveRequests = async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/leave-request`)
      if (res.ok) {
        const data = await res.json()
        setPendingLeaveRequests(data.requests || [])
      }
    } catch (err) {
      console.error('Error fetching leave requests:', err)
    }
  }

  const startResizing = (e: React.MouseEvent) => {
    setIsResizing(true)
    e.preventDefault()
  }

  const stopResizing = () => {
    setIsResizing(false)
  }

  const resize = (e: MouseEvent) => {
    if (isResizing) {
      const newWidth = e.clientX
      if (newWidth > 240 && newWidth < 480) {
        setWidth(newWidth)
      }
    }
  }

  useEffect(() => {
    window.addEventListener('mousemove', resize)
    window.addEventListener('mouseup', stopResizing)
    return () => {
      window.removeEventListener('mousemove', resize)
      window.removeEventListener('mouseup', stopResizing)
    }
  }, [isResizing])

  const handleOpenLeaveModal = () => {
    setIsLeaveModalOpen(true)
  }

  const TypeIcon = PROJECT_TYPE_ICONS[workspace.project_type] || Layers

  return (
    <div
      ref={sidebarRef}
      style={{ width: `${width}px` }}
      className={cn(
        'h-full bg-[#353839] border-r border-white/5 shadow-[10px_0_30px_rgba(0,0,0,0.5)] flex flex-col pt-6 shrink-0 z-10 relative group/sidebar',
        isResizing && 'select-none'
      )}
    >
      {/* Resizer Handle */}
      <div
        onMouseDown={startResizing}
        className={cn(
          'absolute top-0 right-0 w-1 h-full cursor-col-resize z-50 transition-colors hover:bg-white/10',
          isResizing ? 'bg-white/20' : 'bg-transparent'
        )}
      />

      {/* Back to Teams */}
      <div className="px-6 pb-6 border-b border-white/5">
        <Link
          href="/active-team"
          className="inline-flex items-center gap-2 text-[13px] font-semibold font-mona text-white/40 hover:text-white transition-colors group"
        >
          <div className="w-6 h-6 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-white/10 transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
          </div>
          Back to Teams
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8">

        {/* ── GENERAL Category ──────────────────────────────────────────────── */}
        <section>
          <h3 className="text-[11px] font-bold font-mona text-white/30 uppercase tracking-[0.2em] mb-4 text-left">
            General
          </h3>
          <div className="space-y-1">
            <div className="flex items-center gap-3 py-2 px-3 rounded-lg bg-white/[0.02] border border-white/5 mb-2">
              <UserCircle className="w-4 h-4 text-emerald-400/70" />
              <div className="flex flex-col items-start">
                <span className="text-[10px] uppercase tracking-tighter text-white/30 font-bold">Owner</span>
                <span className="text-[13px] font-semibold font-mona text-white/80">{ownerName}</span>
              </div>
            </div>

          </div>
        </section>

        {/* ── Workspace Info Panel ──────────────────────────────────────────── */}
        <section>
          <h3 className="text-[11px] font-bold font-mona text-white/30 uppercase tracking-[0.2em] mb-4 text-left">
            Workspace Info
          </h3>

          <div className="space-y-4">
            {/* Project Type */}
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-white/50 font-mona flex items-center gap-2">
                <Layers className="w-4 h-4" /> Type
              </span>
              <span className="text-[13px] text-white font-mona flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-white/5 bg-[#1b1b20] shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)]">
                <TypeIcon className="w-3.5 h-3.5 text-white/50" />
                {PROJECT_TYPE_LABELS[workspace.project_type as string] || workspace.project_type}
              </span>
            </div>

            {/* Terms Panel */}
            {workspace.compensation_terms && (
              <div className="p-3 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] space-y-2 relative overflow-hidden group">
                <div
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                  style={{ background: `radial-gradient(circle at top right, ${accent}15 0%, transparent 70%)` }}
                />
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-white/50 font-mona">Terms</span>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold font-mona tracking-wider bg-[#1b1b20] text-white/40 border border-white/5 shadow-[2px_2px_5px_rgba(0,0,0,0.4)]">
                    <Lock className="w-3 h-3" />
                    LOCKED
                  </div>
                </div>
                <p className="text-[13px] text-white/80 font-mona leading-relaxed relative z-10 text-left">
                  {workspace.compensation_terms}
                </p>
              </div>
            )}

            {/* Member's Personal Payout Promise */}
            {myMembership?.payout_type && (
              <div className="p-3 rounded-xl bg-[#F59E0B]/[0.06] border border-[#F59E0B]/25 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] space-y-2 relative overflow-hidden group">
                <div
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                  style={{ background: `radial-gradient(circle at top right, rgba(245,158,11,0.15) 0%, transparent 70%)` }}
                />
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-[#F59E0B] font-mona font-bold">Your Payout Promise</span>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold font-mona tracking-wider bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/20">
                    <Lock className="w-3 h-3" />
                    LOCKED
                  </div>
                </div>
                
                <div className="space-y-1.5 mt-2 relative z-10">
                  <div className="flex justify-between items-center text-[13px] font-mona">
                    <span className="text-white/50">Type:</span>
                    <span className="text-white/90 capitalize">{myMembership.payout_type.replace('_', ' ')}</span>
                  </div>
                  {myMembership.payout_amount && (
                    <div className="flex justify-between items-center text-[13px] font-mona">
                      <span className="text-white/50">Amount:</span>
                      <span className="text-[#F59E0B] font-bold">{myMembership.payout_amount}</span>
                    </div>
                  )}
                  {myMembership.payout_terms && (
                    <div className="flex flex-col gap-1 mt-2 pt-2 border-t border-[#F59E0B]/10">
                      <span className="text-[11px] text-white/40 uppercase tracking-wider font-bold text-left">Terms:</span>
                      <p className="text-[13px] text-white/80 font-mona leading-relaxed text-left">
                        {myMembership.payout_terms}
                      </p>
                    </div>
                  )}
                  <div className="mt-3 pt-3 border-t border-[#F59E0B]/20 text-[10px] text-[#F59E0B]/80 font-mona flex items-start gap-1.5">
                    <span className="text-lg leading-none -mt-0.5">"</span>
                    <div className="text-left">
                      Promised by <span className="font-bold text-[#F59E0B]">{ownerName}</span> for <span className="font-bold text-[#F59E0B]">{workspace.name}</span>. 
                      Please keep a screenshot of this promise.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Description */}
            {workspace.description && (
              <div className="pt-2 border-t border-white/5">
                <p className="text-[13px] text-white/50 font-mona leading-relaxed text-left">
                  {workspace.description}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* ── Members Panel ─────────────────────────────────────────────────── */}
        <section className="mb-8">
          <div className="space-y-6">
            {/* Workspace Owner Section */}
            <div>
              <h3 className="text-[10px] font-lexend font-bold text-[#555] uppercase tracking-widest mb-3 text-left pl-1">
                Workspace Owner
              </h3>
              {members.find(m => m.role?.toLowerCase() === 'owner') ? (
                (() => {
                  const owner = members.find(m => m.role?.toLowerCase() === 'owner')!;
                  const u = owner.users;
                  if (!u) return (
                    <div className="p-3 bg-white/[0.02] border border-dashed border-white/10 rounded-xl text-center">
                      <p className="text-[11px] font-mona text-white/20">Owner data missing</p>
                    </div>
                  );
                  return (
                    <div className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/[0.06] rounded-xl group hover:bg-white/[0.05] transition-all">
                      <div className="relative w-10 h-10 shrink-0">
                        {u.avatar_url ? (
                          <Image src={u.avatar_url} alt={u.full_name || '?'} fill className="object-cover rounded-full border border-white/10" />
                        ) : (
                          <div className="w-full h-full rounded-full bg-[#1b1b20] border border-white/10 flex items-center justify-center text-xs font-bold text-white/40">
                            {u.full_name?.charAt(0) ?? '?'}
                          </div>
                        )}
                        <div className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#1b1b20] bg-emerald-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-lexend font-bold text-white truncate text-left">
                          {u.full_name || 'Unknown User'}
                        </p>
                        <p className="text-[11px] font-mona text-white/40 truncate uppercase tracking-widest text-left">
                          OWNER
                        </p>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="p-3 bg-white/[0.02] border border-dashed border-white/10 rounded-xl text-center">
                  <p className="text-[11px] font-mona text-white/20">No owner identified</p>
                </div>
              )}
            </div>

            {/* Active Team Section */}
            <div>
              <div className="flex items-center justify-between mb-3 pl-1">
                <h3 className="text-[10px] font-lexend font-bold text-[#555] uppercase tracking-widest text-left">
                  Active Team ({members.filter(m => m.role?.toLowerCase() !== 'owner').length})
                </h3>
              </div>

              <div className="space-y-3">
                {members.filter(m => m.role?.toLowerCase() !== 'owner').length > 0 ? (
                  members.filter(m => m.role?.toLowerCase() !== 'owner').map((m) => {
                    const u = m.users;
                    if (!u) return null;

                    return (
                      <div key={m.id} className="flex items-center gap-3 group px-1">
                        <div className="relative w-10 h-10 shrink-0">
                          {u.avatar_url ? (
                            <Image src={u.avatar_url} alt={u.full_name} fill className="object-cover rounded-full border border-white/5 group-hover:border-white/20 transition-all" />
                          ) : (
                            <div className="w-full h-full rounded-full bg-[#1b1b20] border border-white/5 flex items-center justify-center text-xs font-bold text-white/40">
                              {u.full_name?.charAt(0) ?? '?'}
                            </div>
                          )}
                          <div className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#1b1b20] bg-white/20" />
                        </div>

                        <div className="flex-1 min-w-0 text-left">
                          <p className="text-[13px] font-lexend font-bold text-white/80 group-hover:text-white truncate transition-colors text-left">
                            {u.full_name}
                          </p>
                          <p className="text-[11px] font-mona text-white/30 truncate text-left">
                            {m.role?.toLowerCase() === 'admin' ? 'Admin' : 'Team Member'}
                          </p>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="px-1 text-left">
                    <p className="text-[11px] font-mona text-white/20 italic">No other members yet</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Member Actions */}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button className="flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#1b1b20] border border-white/5 shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] font-mona text-[12px] font-bold text-white/60 hover:text-white hover:bg-white/[0.02] transition-colors active:scale-[0.98]">
              <UserPlus className="w-3.5 h-3.5" /> Add
            </button>
            <button className="flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#1b1b20] border border-white/5 shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] font-mona text-[12px] font-bold text-white/60 hover:text-white hover:bg-white/[0.02] transition-colors active:scale-[0.98]">
              <Settings2 className="w-3.5 h-3.5" /> Roles
            </button>
          </div>
        </section>

      </div>

      {/* Footer / User Profile & Leave Team */}
      <div className="p-6 border-t border-white/5 space-y-4">
        {/* User Profile */}
        <div className="flex items-center gap-3 p-3 bg-white/[0.02] border border-white/[0.05] rounded-xl hover:bg-white/[0.04] transition-colors">
          <div className="relative w-10 h-10 shrink-0">
            {profile?.avatar_url ? (
              <Image src={profile.avatar_url} alt={profile.full_name || 'User'} fill className="object-cover rounded-full border border-white/10" />
            ) : (
              <div className="w-full h-full rounded-full bg-[#1b1b20] border border-white/10 flex items-center justify-center text-xs font-bold text-white/40">
                {profile?.full_name?.charAt(0) ?? '?'}
              </div>
            )}
            <div className="absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#1b1b20] bg-emerald-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-lexend font-bold text-white truncate text-left">
              {profile?.full_name || 'My Profile'}
            </p>
            <p className="text-[11px] font-mona text-white/40 truncate text-left capitalize">
              {myRole}
            </p>
          </div>
        </div>

        <button 
          onClick={handleOpenLeaveModal}
          className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl bg-[#1b1b20] border border-red-500/10 shadow-[4px_4px_10px_rgba(0,0,0,0.4)] hover:bg-red-500/5 transition-all font-mona text-[13px] font-bold text-red-500/60 hover:text-red-400 active:scale-[0.98]">
          <LogOut className="w-4 h-4 shrink-0" />
          {myRole === 'owner' ? 'Leave Requests' : 'Leave Team'}
        </button>
      </div>

      <LeaveRequestModal
        isOpen={isLeaveModalOpen}
        onClose={() => setIsLeaveModalOpen(false)}
        workspaceId={workspace.id}
        workspaceName={workspace.name}
        myRole={myRole as 'owner' | 'admin' | 'lead' | 'member'}
        pendingRequests={pendingLeaveRequests}
        activeMembers={members.map(m => ({
          id: m.id,
          user_id: m.users?.id || '',
          full_name: m.users?.full_name || 'Unknown',
          avatar_url: m.users?.avatar_url || null,
          role: m.role as any
        }))}
        onRequestSubmitted={() => fetchLeaveRequests()}
        onRequestResponded={() => fetchLeaveRequests()}
      />
    </div>
  )
}
