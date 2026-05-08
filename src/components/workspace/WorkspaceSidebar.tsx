'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowLeft,
  Briefcase,
  Lock,
  UserPlus,
  Settings2,
  LogOut,
  UserCircle,
  GitBranch,
  Rocket,
  DollarSign,
  Layers,
  MessageSquare,
  Link as LinkIcon,
  BarChart3,
  CalendarDays,
  GitBranchPlus,
  Target,
} from 'lucide-react'
import type { WorkspaceSidebarProps } from './types'
import { getAccentColor } from '@/lib/utils/domainHelpers'
import { cn } from '@/lib/utils/cn'
import { MilestonesModal } from './MilestonesModal'
import LeaveRequestModal from '@/components/active-team/LeaveRequestModal'
import { useTeamStore } from '@/store/useTeamStore'

const PROJECT_TYPE_LABELS: Record<string, string> = {
  personal: 'Personal Project',
  open_source: 'Open Source',
  startup_equity: 'Startup / Equity',
  freelance: 'Freelance',
  hackathon: 'Hackathon',
}

const PROJECT_TYPE_ICONS: Record<string, React.ElementType> = {
  personal: UserCircle,
  open_source: GitBranch,
  startup_equity: Rocket,
  freelance: DollarSign,
  hackathon: Layers,
}

// ── Helper: small white badge count ──────────────────────────────────────────
function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="ml-auto text-[11px] font-bold font-mona text-white/60 bg-white/8 border border-white/10 px-2 py-0.5 rounded-full">
      {count}
    </span>
  )
}

function GeneralItem({
  icon: Icon,
  label,
  count,
  color = 'text-white/60',
  href,
}: {
  icon: React.ElementType
  label: string
  count: number
  color?: string
  href?: string
}) {
  const content = (
    <>
      <Icon className={cn('w-4 h-4 shrink-0', color)} />
      <span className="text-[13px] font-semibold font-mona text-white flex-1 text-left">{label}</span>
      <CountBadge count={count} />
    </>
  )

  if (href) {
    return (
      <Link href={href} className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-white/[0.03] transition-colors group">
        {content}
      </Link>
    )
  }

  return (
    <div className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-white/[0.03] transition-colors group cursor-default">
      {content}
    </div>
  )
}

export function WorkspaceSidebar({ workspace, members, myRole, myMembership, initialMilestones }: WorkspaceSidebarProps & { initialMilestones?: any[] }) {
  const [width, setWidth] = useState(320)
  const [isResizing, setIsResizing] = useState(false)
  const [isMilestonesOpen, setIsMilestonesOpen] = useState(false)
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false)
  const [pendingLeaveRequests, setPendingLeaveRequests] = useState<any[]>([])
  const { milestones, setMilestones } = useTeamStore()
  const sidebarRef = useRef<HTMLDivElement>(null)

  const fetchLeaveRequests = async () => {
    if (myRole !== 'owner' && myRole !== 'admin') return
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}/leave-request`)
      if (res.ok) {
        const data = await res.json()
        setPendingLeaveRequests(data.requests || [])
      }
    } catch (err) {
      console.error('Failed to fetch leave requests', err)
    }
  }

  const handleOpenLeaveModal = () => {
    setIsLeaveModalOpen(true)
    fetchLeaveRequests()
  }

  // Hydrate milestones
  useEffect(() => {
    if (initialMilestones) {
      setMilestones(workspace.id, initialMilestones)
    }
  }, [workspace.id, initialMilestones, setMilestones])

  const startResizing = useCallback((mouseDownEvent: React.MouseEvent) => {
    setIsResizing(true)
  }, [])

  const stopResizing = useCallback(() => {
    setIsResizing(false)
  }, [])

  const resize = useCallback((mouseMoveEvent: MouseEvent) => {
    if (isResizing && sidebarRef.current) {
      const sidebarLeft = sidebarRef.current.getBoundingClientRect().left
      const rawWidth = mouseMoveEvent.clientX - sidebarLeft
      const clampedWidth = Math.min(Math.max(rawWidth, 260), 650)
      setWidth(clampedWidth)
    }
  }, [isResizing])

  useEffect(() => {
    window.addEventListener('mousemove', resize)
    window.addEventListener('mouseup', stopResizing)
    return () => {
      window.removeEventListener('mousemove', resize)
      window.removeEventListener('mouseup', stopResizing)
    }
  }, [resize, stopResizing])

  const accent = getAccentColor(workspace.tech_domain)
  const TypeIcon = PROJECT_TYPE_ICONS[workspace.project_type] || Briefcase

  // Poll / event counts
  const threadCount = workspace.thread_count ?? 0
  const linkCount = workspace.link_count ?? 0
  const pollCount = workspace.poll_count ?? 0
  const eventCount = workspace.event_count ?? 0
  const ownerMem = members.find(m => m.role === 'owner')
  const ownerName = ownerMem?.users?.full_name || 'Unknown'

  return (
    <div
      ref={sidebarRef}
      style={{ width: `${width}px` }}
      className={cn(
        'h-full bg-[#1b1b20] border-r border-white/5 shadow-[10px_0_30px_rgba(0,0,0,0.5)] flex flex-col pt-6 shrink-0 z-10 relative group/sidebar',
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

            <button
              onClick={() => setIsMilestonesOpen(true)}
              className="w-full flex items-center gap-3 py-2.5 px-3 rounded-xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.05] hover:border-white/10 transition-all duration-300 group"
            >
              <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Target className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <span className="text-[13px] font-semibold font-mona text-white/60 group-hover:text-white transition-colors">
                Milestones
              </span>
              <CountBadge count={(milestones[workspace.id] || []).length} />
            </button>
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
                {PROJECT_TYPE_LABELS[workspace.project_type] || workspace.project_type}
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
                <p className="text-[13px] text-white/80 font-mona leading-relaxed relative z-10">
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
                      <span className="text-[11px] text-white/40 uppercase tracking-wider font-bold">Terms:</span>
                      <p className="text-[13px] text-white/80 font-mona leading-relaxed">
                        {myMembership.payout_terms}
                      </p>
                    </div>
                  )}
                  <div className="mt-3 pt-3 border-t border-[#F59E0B]/20 text-[10px] text-[#F59E0B]/80 font-mona flex items-start gap-1.5">
                    <span className="text-lg leading-none -mt-0.5">"</span>
                    <p>
                      Promised by <span className="font-bold text-[#F59E0B]">{ownerName}</span> for <span className="font-bold text-[#F59E0B]">{workspace.name}</span>. 
                      Please keep a screenshot of this promise.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Description */}
            {workspace.description && (
              <div className="pt-2 border-t border-white/5">
                <p className="text-[13px] text-white/50 font-mona leading-relaxed">
                  {workspace.description}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* ── Members Panel ─────────────────────────────────────────────────── */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[11px] font-bold font-mona text-white/30 uppercase tracking-[0.2em] text-left">
              Members
            </h3>
            <span className="text-[11px] font-bold font-mona text-white/40 bg-white/5 px-2 py-0.5 rounded-full">
              {members.length}
            </span>
          </div>

          <div className="space-y-3">
            {members.map((m) => {
              const u = m.users
              if (!u) return null

              const isOwner = m.role === 'owner'
              const dotColor = isOwner ? 'bg-emerald-400' : 'bg-white/20'

              return (
                <div key={m.id} className="flex items-center gap-3 group">
                  <div className="avatar-glow w-10 h-10 shrink-0 shadow-md">
                    <div className="w-full h-full rounded-full overflow-hidden relative">
                      {u.avatar_url ? (
                        <Image src={u.avatar_url} alt={u.full_name} fill className="object-cover" />
                      ) : (
                        <span className="text-xs font-bold text-white/60 font-mona flex items-center justify-center h-full">
                          {u.full_name?.charAt(0) ?? '?'}
                        </span>
                      )}
                      <div className={cn('absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#1b1b20] z-30', dotColor)} />
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-bold text-white font-mona truncate group-hover:text-white/80 transition-colors">
                        {u.full_name}
                      </p>
                      {isOwner && (
                        <span className="text-[9px] font-black tracking-widest uppercase px-1.5 py-0.5 rounded bg-white/5 text-white/30">
                          Owner
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-white/40 font-mona truncate">
                      {isOwner ? 'Active' : 'Offline'}
                    </p>
                  </div>
                </div>
              )
            })}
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

      {/* Footer / Leave Team */}
      <div className="p-6 border-t border-white/5">
        <button 
          onClick={handleOpenLeaveModal}
          className="flex items-center gap-2 w-full px-4 py-3 rounded-xl bg-[#1b1b20] border border-red-500/10 shadow-[4px_4px_10px_rgba(0,0,0,0.4)] hover:bg-red-500/5 transition-all font-mona text-[13px] font-bold text-red-500/60 hover:text-red-400 active:scale-[0.98]">
          <LogOut className="w-4 h-4 shrink-0" />
          {myRole === 'owner' ? 'Leave Requests' : 'Leave Team'}
        </button>
      </div>

      <MilestonesModal 
        isOpen={isMilestonesOpen}
        onClose={() => setIsMilestonesOpen(false)}
        workspaceId={workspace.id}
        workspaceName={workspace.name}
        myRole={myRole}
      />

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

