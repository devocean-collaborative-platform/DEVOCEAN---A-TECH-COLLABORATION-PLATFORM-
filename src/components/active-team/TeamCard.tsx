import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  MoreVertical, ShieldCheck, Check, X, Clock, Users, ArrowRight,
  ExternalLink, Pencil, CheckCircle, Archive, LogOut, AlertTriangle,
  Star, MessageSquare, Save, MoreHorizontal, UserPlus, Trash2, TriangleAlert, Sparkles, Loader2
} from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as Dialog from '@radix-ui/react-dialog'
import { useRouter } from 'next/navigation'
import { Avatar } from '@/components/ui/Avatar'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { Badge } from '@/components/ui/Badge'
import BorderGlow from '@/components/ui/BorderGlow'
import type { WorkspaceWithDetails } from '@/types/workspace.types'
import type { CollaborationRequestWithUsers } from '@/types/collaboration.types'
import { cn } from '@/lib/utils/cn'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'
import WorkspacePlanModal from '@/components/subscription/WorkspacePlanModal'

// Custom combined type that the page will pass to the card
export interface TeamItem {
  id: string
  workspace: WorkspaceWithDetails
  // If the current user has a pending request for this team
  pendingRequest?: CollaborationRequestWithUsers
  // Is the current user the sender of the pending request?
  isSender?: boolean
  // Resolves the exact active state matching the status logic requested
  status: 'active' | 'pending' | 'rejected'
  role?: string
  baseRole?: string
  currentUserId: string
  // For UI accent colors depending on tech domain
  domainColorHex?: string
}

function MenuItem({ 
  icon: Icon, 
  label, 
  badge, 
  disabled = false, 
  variant = 'default',
  onClick 
}: { 
  icon: any, 
  label: string, 
  badge?: string, 
  disabled?: boolean, 
  variant?: 'default' | 'danger' | 'success',
  onClick?: () => void 
}) {
  return (
    <DropdownMenu.Item
      disabled={disabled}
      onSelect={(e) => {
        if (disabled) return
        onClick?.()
      }}
      className={cn(
        "flex items-center justify-between w-full p-2.5 rounded-[8px] outline-none select-none transition-colors",
        disabled 
          ? "opacity-40 cursor-not-allowed" 
          : "focus:bg-white/[0.08] hover:bg-white/[0.08] cursor-pointer"
      )}
    >
      <div className="flex items-center gap-3">
        <Icon className={cn("w-[15px] h-[15px]", variant === 'danger' ? "text-brand-red" : variant === 'success' ? "text-[#22C55E]" : "text-white/80")} />
        <span className={cn("text-[13px] font-medium", variant === 'danger' ? "text-brand-red" : variant === 'success' ? "text-[#22C55E]" : "text-white")}>
          {label}
        </span>
      </div>
      {badge && (
        <span className="text-[9px] font-bold uppercase tracking-[0.08em] font-jetbrains text-white/40">
          {badge}
        </span>
      )}
    </DropdownMenu.Item>
  )
}

interface TeamCardProps {
  team: TeamItem
  onAccept?: (requestId: string) => Promise<void>
  onReject?: (requestId: string, reason: string) => Promise<void>
  onCancel?: (requestId: string) => Promise<void>
  onDeleteWorkspace?: (workspaceId: string) => Promise<void>
}

export function TeamCard({ team, onAccept, onReject, onCancel, onDeleteWorkspace }: TeamCardProps) {
  const router = useRouter()
  const { workspace, pendingRequest, isSender, status, currentUserId } = team

  const [isLoading, setIsLoading] = useState(false)
  const [showRejectForm, setShowRejectForm] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  // Modals state
  const [activeModal, setActiveModal] = useState<'rename' | 'complete' | 'archive' | 'rate' | 'leave' | 'cancel_delete' | 'track' | 'reject' | 'delete_workspace' | 'view_completion' | null>(null)
  const [showPlanModal, setShowPlanModal] = useState(false)
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [modalInput, setModalInput] = useState('')
  const [rating, setRating] = useState({ communication: 5, reliability: 5, technical_skill: 5, teamwork: 5, transparency: 5 })

  // Enhanced owner check: Either explicitly role='owner', or they created it, or they are the sender of the first request
  const isOwner = (team.baseRole || team.role)?.toLowerCase() === 'owner' || 
                  workspace.created_by === currentUserId || 
                  team.isSender
  const isAdmin = (team.baseRole || team.role)?.toLowerCase() === 'admin'
  const isAuthority = isOwner || isAdmin

  const handleManagementAction = async (action: 'rename' | 'complete' | 'archive' | 'restore') => {
    setIsLoading(true)
    try {
      if (action === 'restore') {
        const res = await fetch(`/api/workspaces/${workspace.id}/restore`, { method: 'POST' })
        if (!res.ok) throw new Error('Failed to restore team')
        toast.success('Team restored successfully!')
        setActiveModal(null)
        window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
        return
      }

      const payload: any = {}
      if (action === 'rename') {
        if (!modalInput.trim()) throw new Error('Name cannot be empty')
        payload.name = modalInput
      }
      if (action === 'complete') {
        if (!modalInput.trim()) throw new Error('Completion message is compulsory')
        payload.workspace_status = 'completed'
        payload.completion_message = modalInput
      }
      if (action === 'archive') payload.workspace_status = 'archived'

      const res = await fetch(`/api/workspaces/${workspace.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.message || 'Failed to update')
      }

      toast.success(`${action.charAt(0).toUpperCase() + action.slice(1)} successful!`)
      setActiveModal(null)
      // Trigger refresh
      window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  const handleRateOwner = async () => {
    setIsLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}/reviews/owner`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...rating, comment: modalInput })
      })
      
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((d as any).message || 'Failed to submit rating')
      
      toast.success('Rating submitted! Thanks for your feedback.')
      setActiveModal(null)
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancelDelete = async () => {
    setIsLoading(true)
    try {
      if (pendingRequest?.id) {
        await onCancel?.(pendingRequest.id)
      } else {
        await onDeleteWorkspace?.(workspace.id)
      }
      setActiveModal(null)
      toast.success('Team cancelled and deleted successfully.')
    } catch (err: any) {
      toast.error(err.message || 'Failed to cancel team')
    } finally {
      setIsLoading(false)
    }
  }

  const handlePermanentDelete = async () => {
    if (deleteConfirmInput !== 'DELETE') {
      toast.error('Please type DELETE to confirm')
      return
    }
    setIsDeleting(true)
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}`, { method: 'DELETE' })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((d as any).message || (d as any).error || 'Failed to delete workspace')
      toast.success('Workspace permanently deleted.')
      setActiveModal(null)
      window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete workspace')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleLeaveRequest = async () => {
    if (modalInput.length < 10) {
      toast.error('Please provide a clearer reason (min 10 chars)')
      return
    }
    setIsLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}/leave/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: modalInput })
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((d as any).message || 'Failed to request leave')
      
      toast.success('Leave request sent to owner.')
      setActiveModal(null)
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  const handleRejectAction = async () => {
    if (!pendingRequest?.id) return
    setIsLoading(true)
    try {
      await onReject?.(pendingRequest.id, modalInput.trim())
      toast.success('Request rejected successfully')
      setActiveModal(null)
      setModalInput('')
    } catch (err: any) {
      toast.error(err.message || 'Failed to reject request')
    } finally {
      setIsLoading(false)
    }
  }

  const getDomainIcon = (type: string) => {
    switch (type) {
      case 'freelance': return '💼'
      case 'startup_equity': return '🚀'
      case 'open_source': return '🌐'
      case 'hackathon': return '🏆'
      default: return '💻'
    }
  }

  const getProjectTypeColor = (type: string) => {
    switch (type) {
      case 'personal': return '#0EA5E9'
      case 'freelance': return '#10B981'
      case 'open_source': return '#8B5CF6'
      case 'startup_equity': return '#F59E0B'
      case 'hackathon': return '#F43F5E'
      default: return '#7B2FFF'
    }
  }

  const typeColor = getProjectTypeColor(workspace.project_type)

  // Helper to get formatted member list text
  const getMemberText = () => {
    const owner = workspace.members?.find(m => m.role === 'owner')
    const others = workspace.members?.filter(m => m.role !== 'owner') || []
    
    let text = ''
    if (owner) {
      const ownerName = owner.user?.id === currentUserId ? 'You' : owner.user?.full_name?.split(' ')[0]
      text = `${ownerName} (Owner)`
    }
    
    if (others.length > 0) {
      const otherNames = others.slice(0, 2).map(m => m.user?.full_name?.split(' ')[0]).join(', ')
      text += (text ? ' ' : '') + otherNames
      if (others.length > 2) {
        text += ` +${others.length - 2}`
      }
    }
    return text.trim() || 'No members yet'
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: status === 'rejected' ? 0.75 : 1, y: 0 }}
        className="w-full h-full"
      >
        <BorderGlow
          borderRadius={24}
          backgroundColor="#373740" // Lighter metallic gray
          colors={[typeColor, '#FFFFFF', '#A1A1AA']}
          glowColor="0 0 100"
          glowRadius={80}
          glowIntensity={3.0}
          fillOpacity={0.25}
          className={cn("h-full w-full transition-all duration-500", status === 'rejected' && "grayscale opacity-50")}
        >
          <div className="p-[14px] sm:p-6 h-full flex flex-col relative" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.2) 0%, rgba(200,200,210,0.1) 40%, rgba(255,255,255,0.25) 100%)', boxShadow: 'inset 0 0 20px rgba(255,255,255,0.1)' }}>
            {/* Shiny highlight top-left */}
            <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none z-20" />
            <div className="absolute top-0 left-0 w-1/2 h-1/2 bg-gradient-to-br from-white/[0.04] to-transparent rounded-tl-3xl pointer-events-none z-10" />

            {/* ROW 1: Header */}
            <div className="flex items-start justify-between mb-1.5 relative z-10">
              <div className="cursor-pointer" onClick={() => status === 'active' && router.push(`/active-team/${workspace.id}`)}>
                <h3 className="font-lexend font-bold text-[16px] sm:text-[22px] text-white leading-tight mb-1 transition-colors line-clamp-1">
                  <span className="hover:text-white transition-colors" style={{ color: typeColor }}>
                    {workspace.name}
                  </span>
                </h3>
                <p className="font-mona text-[12px] sm:text-[13px] text-[#888888] font-medium flex items-center gap-1.5 line-clamp-1">
                  {workspace.tech_domain}
                  <span className="w-1 h-1 rounded-full bg-white/20" />
                  <span className="capitalize">{workspace.project_type.replace('_', ' ')}</span>
                </p>
              </div>

              {workspace.workspace_status === 'completed' && (
                <Badge variant="outline" className="bg-[#22C55E]/10 border-[#22C55E]/30 text-[#22C55E] flex items-center gap-1.5 px-3 py-1 rounded-full font-jetbrains text-[10px] tracking-wider animate-in fade-in zoom-in duration-500">
                  <CheckCircle className="w-3.5 h-3.5" />
                  COMPLETED
                </Badge>
              )}

              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button className="text-[#555] hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/5 group z-10 relative">
                    <MoreVertical className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={8}
                    className="z-[1000] w-[240px] rounded-[16px] p-2 bg-[#121212]/95 backdrop-blur-xl border border-white/10 shadow-2xl font-mona"
                  >
                    <MenuItem 
                      icon={ExternalLink} 
                      label="Open Workspace" 
                      onClick={() => router.push(`/active-team/${workspace.id}`)} 
                      disabled={status !== 'active' && !isOwner}
                    />
                    <MenuItem 
                      icon={MessageSquare} 
                      label="Team Chat" 
                      onClick={() => router.push(`/active-team/${workspace.id}`)} 
                      disabled={status !== 'active'}
                    />
                    {status === 'active' && (
                      <>
                        <DropdownMenu.Separator className="h-px bg-white/5 my-1" />
                        {isAuthority ? (
                          <>
                            {workspace.workspace_status !== 'completed' && (
                              <>
                                <MenuItem 
                                  icon={Pencil} 
                                  label="Rename Team" 
                                  onClick={() => { setModalInput(workspace.name); setActiveModal('rename') }}
                                />
                                <MenuItem 
                                  icon={UserPlus} 
                                  label="Invite Member" 
                                  onClick={() => router.push('/profession')}
                                />
                                <MenuItem 
                                  icon={CheckCircle} 
                                  label="Mark Project Complete" 
                                  onClick={() => { setModalInput(''); setActiveModal('complete') }}
                                />
                              </>
                            )}
                            {workspace.workspace_status === 'completed' && (
                              <MenuItem 
                                icon={Sparkles} 
                                label="Reactivate Team" 
                                variant="success"
                                onClick={() => setShowPlanModal(true)}
                              />
                            )}
                            {workspace.workspace_status === 'archived' ? (
                              <MenuItem 
                                icon={Archive} 
                                label="Restore Team" 
                                variant="success"
                                onClick={() => handleManagementAction('restore')}
                              />
                            ) : workspace.workspace_status !== 'completed' ? (
                              <MenuItem 
                                icon={Archive} 
                                label="Archive Team" 
                                variant="danger"
                                onClick={() => setActiveModal('archive')}
                              />
                            ) : null}
                            {isOwner && (
                              <>
                                <DropdownMenu.Separator className="h-px bg-red-500/20 my-1" />
                                <MenuItem 
                                  icon={Trash2} 
                                  label="Delete Workspace" 
                                  variant="danger"
                                  badge="PERMANENT"
                                  onClick={() => { setDeleteConfirmInput(''); setActiveModal('delete_workspace') }}
                                />
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            <MenuItem 
                              icon={Star} 
                              label="Rate the Owner" 
                              onClick={() => { setModalInput(''); setActiveModal('rate') }}
                            />
                            <MenuItem 
                              icon={LogOut} 
                              label="Leave Workspace" 
                              variant="danger"
                              onClick={() => { setModalInput(''); setActiveModal('leave') }}
                            />
                          </>
                        )}
                      </>
                    )}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>

            {/* ROW 2: Members — all avatars with hover tooltip, owner name only */}
            <div className="flex items-center gap-3 mb-8 mt-4">
              <div className="flex flex-wrap gap-1.5">
                {workspace.members?.map((member, i) => {
                  const isOwnerMember = member.role === 'owner'
                  const name = member.user?.id === currentUserId
                    ? 'You'
                    : (member.user?.full_name || 'Member')
                  return (
                    <div key={member.id} className="relative group/avatar" style={{ zIndex: 10 - Math.min(i, 9) }}>
                      <Avatar
                        src={member.user?.avatar_url}
                        seed={member.user?.id}
                        alt={name}
                        size="md"
                        className={`rounded-full !w-7 !h-7 sm:!w-8 sm:!h-8 border-[2px] border-[#0A0A0A] shadow-xl transition-transform hover:scale-125 hover:z-30 cursor-pointer ${isOwnerMember ? 'ring-1 ring-offset-1 ring-offset-[#0A0A0A] ring-brand-purple/60' : ''}`}
                      />
                      {/* Tooltip */}
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-[#1a1a1a] border border-white/10 rounded-lg text-[10px] font-lexend font-semibold text-white whitespace-nowrap pointer-events-none opacity-0 group-hover/avatar:opacity-100 transition-opacity duration-150 shadow-xl z-50">
                        {name}{isOwnerMember ? ' 👑' : ''}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#1a1a1a]" />
                      </div>
                    </div>
                  )
                })}
              </div>
              {/* Owner name only */}
              {(() => {
                const owner = workspace.members?.find(m => m.role === 'owner')
                if (!owner) return null
                const ownerName = owner.user?.id === currentUserId ? 'You' : owner.user?.full_name?.split(' ')[0]
                return (
                  <p className="font-lexend text-[11px] text-white/40 italic leading-tight truncate">
                    {ownerName} <span className="text-white/20">Owner</span>
                  </p>
                )
              })()}
            </div>

            {/* ROW 3: Type & Role */}
            <div className="grid grid-cols-2 gap-4 mb-8">
              <div className="flex flex-col gap-1.5">
                <p className="font-jetbrains text-[10px] text-white/30 uppercase tracking-[0.1em]">Type</p>
                <div className="flex items-center gap-2">
                  <span className="bg-white/5 w-6 h-6 rounded-md flex items-center justify-center text-[11px] border border-white/5">
                    {getDomainIcon(workspace.project_type)}
                  </span>
                  <span className="font-lexend text-[11px] sm:text-[13px] text-white/90 font-medium capitalize truncate">
                    {workspace.project_type.replace('_', ' ')}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="font-jetbrains text-[10px] text-white/30 uppercase tracking-[0.1em]">
                  {status === 'pending' ? 'Invited As' : 'Your Role'}
                </p>
                <div className="flex items-center gap-2">
                  <span className="font-lexend text-[11px] sm:text-[13px] text-white/90 font-medium truncate">
                    {team.role || 'Member'}
                  </span>
                </div>
              </div>
            </div>

            {/* ROW 4: Status / Stats */}
            <div className="space-y-4 mb-2">
               {status === 'pending' && !isSender && (
                 <div className="rounded-xl p-3 flex items-center gap-3 mb-4 animate-pulse" style={{ background: `${typeColor}10`, border: `1px solid ${typeColor}30` }}>
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: typeColor }} />
                    <span className="text-[12px] font-lexend font-bold uppercase tracking-wider" style={{ color: typeColor }}>
                      Pending — Awaiting Response
                    </span>
                 </div>
               )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={cn(
                    "w-2 h-2 rounded-full", 
                    workspace.workspace_status === 'completed' ? "bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.5)]" :
                    workspace.workspace_status === 'pending' ? "bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.5)]" :
                    status === 'active' ? "bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.5)]" : 
                    status === 'pending' ? "bg-[#F59E0B]" : "bg-[#F43F5E]"
                  )} />
                  <span className="font-lexend text-[11px] sm:text-[13px] text-white/70 font-medium capitalize">
                    {workspace.workspace_status === 'completed' ? 'Completed' : workspace.workspace_status === 'pending' ? 'Payment Pending' : status}
                  </span>
                  {isOwner && (
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveModal('track');
                      }}
                      className="p-1 px-2 rounded-md bg-brand-cyan/10 hover:bg-brand-cyan/20 text-brand-cyan border border-brand-cyan/20 transition-all flex items-center gap-1 group/track ml-2 shrink-0 shadow-[0_0_10px_rgba(33,197,219,0.1)]"
                      title="Track Invitations"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5 group-hover/track:scale-110 transition-transform" />
                      <span className="text-[9px] font-jetbrains font-bold uppercase tracking-tight hidden sm:inline">Track</span>
                    </button>
                  )}
                </div>
                <span className="font-mona text-[11px] text-white/30">
                  Created {formatDistanceToNow(new Date(workspace.created_at))} ago
                </span>
              </div>
              {status === 'active' && (
                <div className="flex items-center gap-4 text-white/30">
                   <div className="flex items-center gap-1.5 relative">
                     <MessageSquare className="w-3.5 h-3.5" />
                     <span className="text-[11px] font-jetbrains">{(workspace as any).message_count || 0} messages</span>
                     {(workspace as any).unread_count > 0 && (
                       <span className="flex h-3.5 px-1 min-w-[14px] items-center justify-center rounded-full bg-brand-cyan text-black text-[9px] font-bold font-jetbrains animate-pulse">
                         {(workspace as any).unread_count}
                       </span>
                     )}
                   </div>
                   <div className="flex items-center gap-1.5">
                     <Users className="w-3.5 h-3.5" />
                     <span className="text-[11px] font-jetbrains">{workspace.thread_count || 0} threads</span>
                   </div>
                </div>
              )}
            </div>

            {/* Action Area */}
            <div className="mt-auto pt-6">
               {status === 'active' && (
                 <ShinyButton className="w-full h-11 transition-all" style={{ borderColor: `${typeColor}30`, backgroundColor: `${typeColor}10` }} onClick={() => {
                   if (workspace.workspace_status === 'pending' && isOwner) {
                     setShowPlanModal(true);
                   } else if (workspace.workspace_status === 'completed' && !isOwner) {
                     setActiveModal('view_completion');
                   } else {
                     router.push(`/active-team/${workspace.id}`);
                   }
                 }}>
                   <span className="text-[14px] font-lexend font-bold flex items-center justify-center gap-2 group-hover/btn:gap-3 transition-all" style={{ color: typeColor }}>
                     {workspace.workspace_status === 'pending' && isOwner ? 'Complete Payment' :
                      workspace.workspace_status === 'completed' ? 'View Archive' : 'Open Workspace'} <ArrowRight className="w-4 h-4" />
                   </span>
                 </ShinyButton>
               )}
               {status === 'pending' && !isSender && pendingRequest && (
                 <div className="flex gap-2 sm:gap-3">
                   <ShinyButton className="flex-1 h-11 bg-[#00D4FF]/10 text-[#00D4FF] hover:bg-[#00D4FF]/20 border border-[#00D4FF]/30" onClick={() => pendingRequest?.id && onAccept?.(pendingRequest.id)}>
                     <span className="text-[13px] sm:text-[14px] font-bold">Accept</span>
                   </ShinyButton>
                   <button 
                     onClick={() => {
                       if (pendingRequest?.id) {
                         setModalInput('');
                         setActiveModal('reject');
                       }
                     }} 
                     className="w-11 sm:w-11 shrink-0 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[#F43F5E]/10 hover:border-[#F43F5E]/30 text-[#F43F5E] transition-all group/close"
                   >
                     <X className="w-5 h-5 group-hover:scale-110 transition-transform" />
                   </button>
                 </div>
               )}
               {status === 'pending' && isSender && (
                 <>
                   {workspace.members && workspace.members.length > 1 ? (
                     <ShinyButton className="w-full h-11 transition-all" style={{ borderColor: `${typeColor}30`, backgroundColor: `${typeColor}10` }} onClick={() => router.push(`/active-team/${workspace.id}`)}>
                       <span className="text-[14px] font-lexend font-bold flex items-center justify-center gap-2 group-hover/btn:gap-3 transition-all" style={{ color: typeColor }}>
                         Open Workspace <ArrowRight className="w-4 h-4" />
                       </span>
                     </ShinyButton>
                   ) : (
                     <ShinyButton variant="ghost" className="w-full h-11 border-white/10 hover:bg-white/5 group/cancel" onClick={() => setActiveModal('cancel_delete')}>
                       <span className="text-[14px] font-lexend font-bold text-white/40 group-hover/cancel:text-[#F43F5E] transition-colors">
                         Cancel Invite and Delete Team
                       </span>
                     </ShinyButton>
                   )}
                 </>
               )}
            </div>
          </div>
        </BorderGlow>
      </motion.div>

      <WorkspacePlanModal 
        isOpen={showPlanModal}
        onClose={() => setShowPlanModal(false)}
        workspaceId={workspace.id}
      />

      {/* MODALS */}
      <Dialog.Root open={!!activeModal} onOpenChange={(o) => !o && setActiveModal(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/80 backdrop-blur-md z-[1000]" />
          <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[420px] bg-[#141414] border border-white/10 rounded-[24px] p-8 z-[1001] shadow-2xl font-mona animate-in fade-in zoom-in-95 duration-200">
            {activeModal === 'rename' && (
              <div className="space-y-6">
                <div>
                  <Dialog.Title className="text-xl font-bold text-white mb-2">Rename Team</Dialog.Title>
                  <Dialog.Description className="text-sm text-white/50">Keep it professional and concise.</Dialog.Description>
                </div>
                <input autoFocus value={modalInput} onChange={e => setModalInput(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-purple" placeholder="New workspace name..." />
                <ShinyButton onClick={() => handleManagementAction('rename')} disabled={isLoading} className="w-full">{isLoading ? 'Renaming...' : 'Save Changes'}</ShinyButton>
              </div>
            )}
            {activeModal === 'complete' && (
              <div className="space-y-6">
                <div>
                  <Badge className="bg-success/10 text-success border-success/20 mb-2 font-jetbrains text-[10px]">PROJECT COMPLETION</Badge>
                  <Dialog.Title className="text-xl font-bold text-white mb-2">Mark Project Complete</Dialog.Title>
                  <Dialog.Description className="text-sm text-white/50 leading-relaxed mb-4">This locks the workspace for all members except the owner.</Dialog.Description>
                  <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                    <p className="text-sm text-red-400 font-mona leading-relaxed">
                      This action is reversible, but to reactivate this team in the future you will have to pay the ₹399 subscription again. 
                      Marking this project complete will instantly pause your automatic payment and block all team activity.
                    </p>
                  </div>
                </div>
                <textarea autoFocus value={modalInput} onChange={e => setModalInput(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-purple h-32 resize-none text-[14px]" placeholder="Summary message..." />
                <ShinyButton variant="primary" onClick={() => handleManagementAction('complete')} disabled={isLoading || modalInput.trim().length < 5} className="w-full py-6">{isLoading ? 'Processing...' : 'Complete Project'}</ShinyButton>
              </div>
            )}
            {activeModal === 'archive' && (
              <div className="space-y-6 text-center">
                <div className="w-16 h-16 bg-brand-red/10 rounded-full flex items-center justify-center mx-auto mb-2"><Archive className="w-8 h-8 text-brand-red" /></div>
                <Dialog.Title className="text-xl font-bold text-white mb-2">Archive Team</Dialog.Title>
                <Dialog.Description className="sr-only">Confirm deletion or archival of the team.</Dialog.Description>
                <div className="flex gap-3 pt-2"><button onClick={() => setActiveModal(null)} className="flex-1 h-11 rounded-xl bg-white/5 text-white/70 hover:bg-white/10 transition-colors">Cancel</button><ShinyButton variant="danger" onClick={() => handleManagementAction('archive')} disabled={isLoading} className="flex-1 h-11">Confirm Archive</ShinyButton></div>
              </div>
            )}
            {activeModal === 'view_completion' && (
              <div className="space-y-6 text-center">
                <div className="w-16 h-16 bg-[#22C55E]/10 rounded-full flex items-center justify-center mx-auto mb-2"><CheckCircle className="w-8 h-8 text-[#22C55E]" /></div>
                <Dialog.Title className="text-xl font-bold text-white mb-2">Project Completed</Dialog.Title>
                <Dialog.Description className="text-sm text-white/70 mb-4 whitespace-pre-wrap text-left p-4 bg-white/5 rounded-xl border border-white/10 font-mona leading-relaxed">
                  {workspace.completion_message || "This project has been marked as completed by the owner."}
                </Dialog.Description>
                <div className="flex justify-center pt-2">
                  <ShinyButton variant="default" onClick={() => setActiveModal(null)} className="w-full h-11">Close</ShinyButton>
                </div>
              </div>
            )}
            {activeModal === 'cancel_delete' && (
              <div className="space-y-6">
                <div>
                  <Dialog.Title className="text-xl font-bold text-white mb-2">Cancel Invitation?</Dialog.Title>
                  <Dialog.Description className="text-sm text-white/50 leading-relaxed">
                    Are you sure you want to cancel this invitation and delete the team workspace? This action is permanent and cannot be undone.
                  </Dialog.Description>
                </div>
                
                <div className="flex gap-3">
                  <button
                    disabled={isLoading}
                    onClick={() => setActiveModal(null)}
                    className="flex-1 h-12 rounded-xl bg-white/5 border border-white/10 text-white font-medium hover:bg-white/10 transition-all disabled:opacity-50"
                  >
                    No, Keep it
                  </button>
                  <button
                    disabled={isLoading}
                    onClick={handleCancelDelete}
                    className="flex-1 h-12 rounded-xl bg-[#F43F5E] text-white font-bold hover:bg-[#E11D48] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      'Yes, Delete Team'
                    )}
                  </button>
                </div>
              </div>
            )}
            {activeModal === 'rate' && (
              <div className="space-y-6">
                <div className="text-center">
                  <div className="w-12 h-12 bg-yellow-400/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Star className="w-6 h-6 text-yellow-400 fill-yellow-400/20" />
                  </div>
                  <Dialog.Title className="text-xl font-bold text-white mb-1">Rate the Owner</Dialog.Title>
                  <Dialog.Description className="text-sm text-white/40">Rate based on your collaboration experience.</Dialog.Description>
                  
                  {/* Current Owner Rating Profile */}
                  {(() => {
                    const owner = workspace.members?.find(m => m.role === 'owner')
                    if (!owner?.user) return null
                    return (
                      <div className="mt-4 p-3 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Avatar src={owner.user.avatar_url} size="sm" className="w-8 h-8 rounded-full border border-white/10" />
                          <div className="text-left">
                            <p className="text-[12px] font-bold text-white leading-tight">{owner.user.full_name}</p>
                            <p className="text-[10px] text-white/40 font-jetbrains uppercase tracking-tight">Owner Profile</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center gap-1 justify-end">
                            <Star className="w-3 h-3 text-yellow-400 fill-current" />
                            <span className="text-[13px] font-bold text-white leading-none">
                              {owner.user.overall_rating?.toFixed(1) || '0.0'}
                            </span>
                          </div>
                          <p className="text-[9px] text-white/30 font-jetbrains uppercase translate-y-0.5">
                            {owner.user.collab_count || 0} COLLABS
                          </p>
                        </div>
                      </div>
                    )
                  })()}
                </div>
                
                <div className="space-y-4 py-2">
                  {Object.keys(rating).map((key) => (
                    <div key={key} className="flex items-center justify-between group">
                      <span className="text-[13px] text-white/60 capitalize group-hover:text-white transition-colors">{key.replace('_', ' ')}</span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map(v => (
                          <button 
                            key={v}
                            onClick={() => setRating(prev => ({ ...prev, [key]: v }))}
                            className={cn("p-1.5 transition-all hover:scale-125", (rating as any)[key] >= v ? "text-yellow-400" : "text-white/5")}
                          >
                            <Star className={cn("w-4 h-4", (rating as any)[key] >= v && "fill-current")} />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-jetbrains text-white/20 uppercase">Message (Optional)</span>
                  <textarea 
                    value={modalInput}
                    onChange={e => setModalInput(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-purple h-20 resize-none text-sm"
                    placeholder="Any specific feedback..."
                  />
                </div>
                
                <ShinyButton onClick={handleRateOwner} disabled={isLoading} className="w-full">
                  {isLoading ? 'Submitting...' : 'Submit Review'}
                </ShinyButton>
              </div>
            )}
            {activeModal === 'leave' && (
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-brand-red/10 rounded-2xl flex items-center justify-center shrink-0"><LogOut className="w-6 h-6 text-brand-red" /></div>
                  <div>
                    <Dialog.Title className="text-xl font-bold text-white">{isAdmin ? 'Leave Admin Role' : 'Leave Team'}</Dialog.Title>
                    <Dialog.Description className="sr-only">Provide a reason to leave the team.</Dialog.Description>
                  </div>
                </div>
                <textarea autoFocus value={modalInput} onChange={e => setModalInput(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-red h-32 resize-none text-[14px]" placeholder="Reason..." />
                <div className="grid grid-cols-2 gap-3 pt-2"><button onClick={() => setActiveModal(null)} className="h-11 rounded-xl bg-white/5 text-white/70 hover:bg-white/10 transition-colors">Cancel</button><ShinyButton variant="danger" onClick={handleLeaveRequest} disabled={isLoading || modalInput.trim().length < 10} className="h-11">{isAdmin ? 'Leave Admin Role' : 'Send Request'}</ShinyButton></div>
              </div>
            )}
            {activeModal === 'reject' && (
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-[#F43F5E]/10 rounded-2xl flex items-center justify-center shrink-0"><X className="w-6 h-6 text-[#F43F5E]" /></div>
                  <div>
                    <Dialog.Title className="text-xl font-bold text-white">Reject Request</Dialog.Title>
                    <Dialog.Description className="text-sm text-white/40 leading-relaxed font-mona">
                      Tell the owner why you're declining this collaboration.
                    </Dialog.Description>
                  </div>
                </div>
                <div className="space-y-2">
                  <span className="text-[11px] font-jetbrains text-white/20 uppercase">Message (Optional)</span>
                  <textarea 
                    autoFocus
                    value={modalInput} 
                    onChange={e => setModalInput(e.target.value)} 
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#F43F5E] h-32 resize-none text-[14px]" 
                    placeholder="Reason for declining..." 
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button onClick={() => setActiveModal(null)} className="h-11 rounded-xl bg-white/5 text-white/70 hover:bg-white/10 transition-colors">Cancel</button>
                  <ShinyButton variant="danger" onClick={handleRejectAction} disabled={isLoading} className="h-11">
                    {isLoading ? 'Processing...' : 'Reject Now'}
                  </ShinyButton>
                </div>
              </div>
            )}
            {activeModal === 'track' && (
              <div className="space-y-6">
                <div>
                  <Dialog.Title className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                    <Users className="w-5 h-5 text-brand-cyan" />
                    Team Tracker
                  </Dialog.Title>
                  <Dialog.Description className="text-sm text-white/40 leading-relaxed font-mona">
                    Monitor who has accepted and who is still pending.
                  </Dialog.Description>
                </div>

                <div className="space-y-6 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {/* Section: Accepted Members */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest font-bold">Currently in Team ({workspace.members?.length || 0})</h4>
                      <Badge variant="outline" className="bg-success/10 text-success border-success/20 text-[9px] px-1.5 py-0">ACTIVE</Badge>
                    </div>
                    <div className="space-y-2">
                      {workspace.members?.map((m) => (
                        <div key={m.id} className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                          <div className="flex items-center gap-3">
                            <Avatar src={m.user?.avatar_url} size="sm" className="w-8 h-8 rounded-full" />
                            <div>
                              <p className="text-[13px] font-bold text-white leading-tight">
                                {m.user?.full_name} {m.user_id === currentUserId && "(You)"}
                              </p>
                              <p className="text-[10px] text-white/40 font-mona capitalize">{m.role}</p>
                            </div>
                          </div>
                          <Check className="w-4 h-4 text-success" />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section: Pending Invitations */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest font-bold">Awaiting Response ({workspace.pending_requests?.length || 0})</h4>
                      <Badge variant="outline" className="bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/20 text-[9px] px-1.5 py-0">PENDING</Badge>
                    </div>
                    <div className="space-y-2">
                      {workspace.pending_requests && workspace.pending_requests.length > 0 ? (
                        workspace.pending_requests.map((req) => (
                          <div key={req.id} className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.02] border border-white/5 group">
                            <div className="flex items-center gap-3">
                              <Avatar src={req.receiver?.avatar_url} size="sm" className="w-8 h-8 rounded-full opacity-60" />
                              <div>
                                <p className="text-[13px] font-bold text-white/80 leading-tight">
                                  {req.receiver?.full_name || 'Invited User'}
                                </p>
                                <p className="text-[10px] text-white/30 font-mona uppercase tracking-tight">@{req.receiver?.username || 'unknown'}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-jetbrains text-white/20 italic">
                                Sent {formatDistanceToNow(new Date(req.created_at))} ago
                              </span>
                              <Clock className="w-4 h-4 text-[#F59E0B]/40 animate-pulse" />
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center p-6 rounded-xl border border-dashed border-white/5 bg-white/[0.01]">
                          <p className="text-xs text-white/20 font-mona italic">No pending invitations found.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <ShinyButton onClick={() => setActiveModal(null)} className="w-full">
                  Close Tracker
                </ShinyButton>
              </div>
            )}
            {activeModal === 'delete_workspace' && (
              <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col items-center text-center gap-3">
                  <div className="w-14 h-14 bg-[#F43F5E]/10 border border-[#F43F5E]/30 rounded-2xl flex items-center justify-center">
                    <Trash2 className="w-7 h-7 text-[#F43F5E]" />
                  </div>
                  <Dialog.Title className="text-xl font-bold text-white">Permanently Delete Workspace</Dialog.Title>
                  <Dialog.Description className="text-sm text-white/50 leading-relaxed">
                    This action is <span className="text-[#F43F5E] font-bold">irreversible</span>. Once deleted, all team assets — messages, members, files, tasks, integrations — will be <span className="font-bold text-white">permanently erased from the database</span>.
                  </Dialog.Description>
                </div>

                {/* Warning Box */}
                <div className="bg-[#F43F5E]/5 border border-[#F43F5E]/20 rounded-xl p-4 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <TriangleAlert className="w-4 h-4 text-[#F43F5E] shrink-0 mt-0.5" />
                    <p className="text-[12px] text-[#F43F5E]/90 leading-relaxed font-medium">
                      This will cause permanent deletion of all team assets from the database. To create a new workspace afterwards, you will be required to pay the ₹399 subscription fee again.
                    </p>
                  </div>
                  <ul className="mt-2 space-y-1 pl-6 text-[11px] text-white/40 list-disc">
                    <li>All team messages & threads</li>
                    <li>All workspace members & their access</li>
                    <li>GitHub integrations & activity logs</li>
                    <li>Tasks, notes, and collaboration history</li>
                  </ul>
                </div>

                {/* Confirmation Input */}
                <div className="space-y-2">
                  <label className="text-[11px] font-jetbrains text-white/40 uppercase tracking-widest">
                    Type <span className="text-[#F43F5E] font-bold">DELETE</span> to confirm
                  </label>
                  <input
                    autoFocus
                    type="text"
                    value={deleteConfirmInput}
                    onChange={(e) => setDeleteConfirmInput(e.target.value)}
                    placeholder="DELETE"
                    className="w-full bg-[#F43F5E]/5 border border-[#F43F5E]/30 rounded-xl px-4 py-3 text-white font-mono tracking-widest focus:outline-none focus:border-[#F43F5E] placeholder:text-white/20 text-center text-lg"
                  />
                </div>

                {/* Actions */}
                <div className="flex gap-3">
                  <button
                    disabled={isDeleting}
                    onClick={() => setActiveModal(null)}
                    className="flex-1 h-11 rounded-xl bg-white/5 border border-white/10 text-white font-medium hover:bg-white/10 transition-all disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={isDeleting || deleteConfirmInput !== 'DELETE'}
                    onClick={handlePermanentDelete}
                    className="flex-1 h-11 rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed bg-[#F43F5E] hover:bg-[#E11D48] text-white"
                  >
                    {isDeleting ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <><Trash2 className="w-4 h-4" /> Delete Forever</>
                    )}
                  </button>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <WorkspacePlanModal 
        isOpen={showPlanModal}
        onClose={() => setShowPlanModal(false)}
        workspaceId={workspace.id}
      />
    </>
  )
}

