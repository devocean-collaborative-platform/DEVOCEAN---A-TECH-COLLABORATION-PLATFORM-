"use client"

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Heart, MessageCircle, FileText, Search, Loader2, CheckCircle, UserPlus } from 'lucide-react'
import { useNotificationStore } from '@/store/useNotificationStore'
import { Avatar } from '@/components/ui/Avatar'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { toast } from 'sonner'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'

// Mock highly-enriched notification types matching the UI needs
export type EnrichedNotificationType = 
  | 'collab_request' 
  | 'project_liked' 
  | 'opinion_liked'
  | 'opinion_commented' 
  | 'comment_replied'
  | 'team_message' 
  | 'collab_accepted' 
  | 'collab_rejected' 
  | 'legal_document_uploaded'
  | 'workspace_completed'
  | 'ownership_reclaim_requested'
  | 'team_leave_request'
  | 'team_leave_response'
  | 'direct_message'
  | 'workspace_message'
  | 'collab_cancelled'
  | 'team_member_joined'
  | 'team_member_removed'
  | 'ownership_transferred'
  | 'removal_scheduled'
  | 'new_follower'

export interface EnrichedNotification {
  id: string
  type: EnrichedNotificationType
  is_read: boolean
  created_at: string
  timestampStr: string
  reference_id?: string
  
  sender?: {
    id?: string
    name: string
    avatar: string
    role?: string
    subscription_tier?: 'free' | 'pro'
    is_admin?: boolean
  }
  
  title?: string
  content?: string
  receiver_role?: string
  rejection_reason?: string
  doc_type?: string
  workspace_name?: string
  workspace_id?: string
  meta_count?: number
  request_id?: string   // Holds the ID of the collaboration_request
  reclaim_id?: string   // Holds the ID of the ownership_reclaim_request
  workspace_role?: string; // Real-time role in the team
  comment_id?: string   // Holds the ID of the comment (for reply flow)
  reference_type?: string;
  action_data?: any    // Holds arbitrary action data (e.g., completion message)
  handled?: boolean     // PERSISTENCE: true if actioned in this session
  status?: string;      // PERSISTENCE: 'accepted' | 'rejected'
  message?: string;     // Raw message from DB
}

interface NotificationPanelProps {
  notifications: EnrichedNotification[]
  onClose: () => void
}

export function NotificationPanel({ notifications, onClose }: NotificationPanelProps) {
  const unreadCount = (notifications || []).filter(n => !n.is_read).length
  const { setNotifications } = useNotificationStore()
  const [isClearing, setIsClearing] = useState(false)

  const handleMarkAllRead = async () => {
    if (notifications.length === 0) return
    setIsClearing(true)
    
    // Optimistically update store
    const { clearNotifications } = useNotificationStore.getState()
    clearNotifications()

    try {
      const res = await fetch('/api/notifications', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      })
      if (!res.ok) throw new Error('Failed to clear notifications')
      toast.success('Notifications permanently deleted')
    } catch {
      toast.error('Failed to sync deletion with server')
    } finally {
      setIsClearing(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="fixed md:fixed top-16 md:top-14 inset-x-0 md:left-auto md:right-8 w-screen md:w-[400px] rounded-none md:rounded-[14px] border-b md:border border-white/[0.09] shadow-2xl flex flex-col z-[99999] overflow-hidden"
      style={{
        background: 'linear-gradient(145deg, #1A1A1A, #0A0A0A, #111111)',
        maxHeight: 'calc(100vh - 64px)'
      }}
    >
      {/* ── HEADER ── */}
      <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <h2 className="font-lexend font-bold text-[16px] text-white tracking-wide">Notifications</h2>
          {unreadCount > 0 && (
            <div className="px-2 py-0.5 rounded-full bg-[#7B2FFF] text-white font-jetbrains text-[10px] font-bold">
              {unreadCount} NEW
            </div>
          )}
        </div>
        <button 
          onClick={handleMarkAllRead}
          disabled={isClearing || notifications.length === 0}
          className="font-jetbrains text-[11px] text-[#FF4D4D] hover:text-[#FF4D4D]/80 uppercase transition-colors disabled:opacity-50"
        >
          {isClearing ? 'Clearing...' : 'Clear All'}
        </button>
      </div>

      {/* ── NOTIFICATION LIST ── */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-1 min-h-[220px]">
        {notifications.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center">
            <Search className="w-8 h-8 text-white/20 mb-3" />
            <p className="font-lexend text-white/50 text-sm">No notification left</p>
          </div>
        ) : (
          notifications.map(notif => (
            <NotificationItem key={notif.id} notification={notif} />
          ))
        )}
      </div>

      {/* ── FOOTER ── */}
      <a href="/notifications" className="block p-3 border-t border-white/[0.06] text-center bg-black/40 hover:bg-black/80 transition-colors cursor-pointer">
         <span className="font-jetbrains text-[12px] text-[#555555] uppercase tracking-widest">
           Full Activity Log →
         </span>
      </a>
    </motion.div>
  )
}

function NotificationItem({ notification }: { notification: EnrichedNotification }) {
  const { type, sender, title, content, message, timestampStr, is_read, request_id, workspace_id, workspace_role, action_data } = notification
  const router = useRouter()
  const [isActioning, setIsActioning] = useState(false)
  const [localState, setLocalState] = useState<'pending' | 'accepted' | 'rejected'>('pending')
  const [isReplying, setIsReplying] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [isSubmittingReply, setIsSubmittingReply] = useState(false)
  // Inline rejection dialog state (replaces window.prompt)
  const [showRejectInput, setShowRejectInput] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const { setNotifications } = useNotificationStore()

  const handledTypes = [
    'collab_request', 'project_liked', 'opinion_liked', 'opinion_commented', 
    'comment_replied', 'team_message', 'workspace_message', 'collab_accepted', 
    'collab_rejected', 'collab_cancelled', 'legal_document_uploaded', 
    'workspace_completed', 'team_leave_request', 'team_leave_response', 
    'direct_message', 'team_member_joined', 'team_member_removed',
    'ownership_transferred', 'removal_scheduled', 'new_follower',
    'ownership_reclaim_requested'
  ]
  const isHandledType = handledTypes.includes(type)

  const handleRespond = async (e: React.MouseEvent, action: 'accepted' | 'rejected') => {
    e.preventDefault()
    e.stopPropagation()

    if (!request_id) {
      // ── SUPER-HYBRID FALLBACK ──
      // [FIX]: We now repair these in the API, but we keep this as a final safety net.
      const isLeavePattern = 
        (action_data?.requester_id) || 
        (message?.toLowerCase().includes('leave')) || 
        (notification.content?.toLowerCase().includes('leave')) ||
        (title?.toLowerCase().includes('leave')) ||
        (message?.toLowerCase().includes('remove me')) ||
        (message?.toLowerCase().includes('withdraw'));

      const finalWorkspaceId = action_data?.workspace_id || workspace_id;

      if (isLeavePattern && finalWorkspaceId) {
        console.log('[NotificationPanel] 🛡️ Legacy leave pattern detected:', {
          isLeavePattern,
          workspaceId: finalWorkspaceId,
          type: notification.type
        });

        // For legacy collab_requests used as leave pleas, sender.id or action_data.sender_id IS the requester_id
        // [FIX]: We trim and check for empty strings because our hydration mapping uses '' as default
        const fallbackRequesterId = action_data?.requester_id || action_data?.sender_id || (sender?.id && sender.id !== '' ? sender.id : null);
        
        if (!fallbackRequesterId) {
          console.error('[NotificationPanel] ❌ Failed to find requester_id for leave pattern');
          toast.error('Missing requester context — please refresh the page');
          return;
        }

        // We manually trigger handleLeaveRespond with these forced IDs
        return handleLeaveRespond(e, action === 'accepted' ? 'APPROVED' : 'DENIED', fallbackRequesterId);
      }

      console.warn('[NotificationPanel] ⚠️ Missing request_id for non-leave notification:', {
        type: notification.type,
        isLeavePattern,
        workspaceId: finalWorkspaceId,
        metadata: action_data
      });
      toast.error('Missing request context — please refresh the page');
      return;
    }

    // ── Inline rejection reason flow ──────────────────────────────────────────
    // Instead of window.prompt, we show an inline input. 
    // The reject button is replaced with a reason form.
    if (action === 'rejected') {
      setShowRejectInput(true)
      return // Wait for the user to fill in reason and confirm
    }

    await submitResponse(action, '')
  }

  const submitResponse = async (action: 'accepted' | 'rejected', reason: string) => {
    setIsActioning(true)
    setShowRejectInput(false)
    try {
      const res = await fetch('/api/collaboration/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id,
          action,
          rejection_reason: reason || undefined
        })
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || err.error || 'Failed to process request')
      }

      const data = await res.json()

      setLocalState(action)

      if (action === 'accepted') {
        toast.success('Collaboration accepted! Workspace is now active.')
        // Refresh Active Team page so the workspace card updates to 'active'
        window.dispatchEvent(new CustomEvent('DEVSYNQ:workspace:refresh'))
        // Navigate to the workspace after short delay
        if (data.workspace_id || workspace_id) {
          setTimeout(() => router.push(`/active-team/${data.workspace_id || workspace_id}`), 1500)
        }
      } else {
        toast.info('Collaboration request declined.')
      }

      // Update the notification in the store to reflect it's been handled
      const currentNotifs = useNotificationStore.getState().notifications
      setNotifications((currentNotifs || []).map((n: any) => 
        n.id === notification.id 
          ? { ...n, is_read: true, handled: true, status: action } 
          : n
      ))

    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsActioning(false)
    }
  }

  const handleLeaveRespond = async (e: React.MouseEvent, action: 'APPROVED' | 'DENIED', overrideRequesterId?: string) => {
    e.preventDefault()
    e.stopPropagation()

    const wId = action_data?.workspace_id || workspace_id
    const rId = overrideRequesterId || action_data?.requester_id || action_data?.sender_id || (sender?.id && sender.id !== '' ? sender.id : null)

    if (!wId || !rId) {
      toast.error('Missing leave request context — please refresh the page')
      return
    }

    setIsActioning(true)
    try {
      const res = await fetch(`/api/workspaces/${wId}/leave/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requester_id: rId,
          action
        })
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || err.error || 'Failed to process leave request')
      }

      setLocalState(action === 'APPROVED' ? 'accepted' : 'rejected')
      toast.success(`Leave request ${action === 'APPROVED' ? 'approved' : 'denied'}.`)

      // Update global store
      const currentNotifs = useNotificationStore.getState().notifications
      setNotifications((currentNotifs || []).map((n: any) => 
        n.id === notification.id 
          ? { ...n, is_read: true, handled: true, status: action === 'APPROVED' ? 'accepted' : 'rejected' } 
          : n
      ))

      if (action === 'APPROVED') {
        window.dispatchEvent(new CustomEvent('DEVSYNQ:workspace:refresh'))
      }

    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsActioning(false)
    }
  }

  const handleReclaimRespond = async (e: React.MouseEvent, action: 'accepted' | 'rejected') => {
    e.preventDefault()
    e.stopPropagation()

    const rId = action_data?.reclaim_id || notification.reclaim_id
    const wId = action_data?.workspace_id || workspace_id

    if (!rId || !wId) {
      toast.error('Missing reclaim context — please refresh the page')
      return
    }

    setIsActioning(true)
    try {
      const res = await fetch(`/api/workspaces/${wId}/reclaim/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reclaim_id: rId,
          action: action === 'accepted' ? 'accepted' : 'declined'
        })
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || err.error || 'Failed to process reclaim request')
      }

      setLocalState(action)
      toast.success(`Ownership reclaim ${action === 'accepted' ? 'accepted' : 'declined'}.`)

      // Update global store
      const currentNotifs = useNotificationStore.getState().notifications
      setNotifications((currentNotifs || []).map((n: any) => 
        n.id === notification.id 
          ? { ...n, is_read: true, handled: true, status: action } 
          : n
      ))

      if (action === 'accepted') {
        window.dispatchEvent(new CustomEvent('DEVSYNQ:workspace:refresh'))
      }

    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsActioning(false)
    }
  }

  const submitReply = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    // [STABILITY]: We look in action_data first for explicit IDs, then fallback to top-level reference_id
    const opinionId = notification.action_data?.opinion_id || notification.reference_id || notification.request_id;
    const commentId = notification.action_data?.comment_id || notification.comment_id;

    if (!replyText.trim() || !opinionId || !commentId) {
      console.warn('[Notification] Missing reply context:', { opinionId, commentId, type, action_data });
      toast.error('Could not post reply - missing context');
      return;
    }

    setIsSubmittingReply(true)
    try {
      const res = await fetch(`/api/opinions/${opinionId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: replyText,
          parent_id: commentId
        })
      })

      if (!res.ok) {
        throw new Error('Failed to post reply')
      }

      toast.success('Reply posted successfully!')
      setIsReplying(false)
      setReplyText('')
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsSubmittingReply(false)
    }
  }

  const submitDMReply = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (!replyText.trim() || !sender?.id) return

    setIsSubmittingReply(true)
    try {
      const res = await fetch('/api/messages/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiver_id: sender.id,
          message: replyText.trim(),
        })
      })

      if (!res.ok) {
        throw new Error('Failed to send reply')
      }

      toast.success('Reply sent successfully!')
      setIsReplying(false)
      setReplyText('')
      
      // Mark original as handled/read optimistically
      const currentNotifs = useNotificationStore.getState().notifications
      setNotifications((currentNotifs || []).map((n: any) => 
        n.id === notification.id ? { ...n, is_read: true } : n
      ))
      
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsSubmittingReply(false)
    }
  }

  // Render as handled if store reflects it or local state is active
  const isHandled = notification.handled || localState !== 'pending'
  const displayStatus = notification.status || localState

  if (isHandled) {
    let displayText = `Request ${displayStatus}`
    const wName = notification.action_data?.workspace_name || notification.workspace_name || title || 'the team'
    const memberName = sender?.name || 'MEMBER NAME'

    if (type === 'collab_request') {
      displayText = displayStatus === 'accepted'
        ? `YOU ARE SUCCESFULY A MEMBER OF THE TEAM "${wName.toUpperCase()}"`
        : `YOU JUST REJECT THE REQUEST OF "${wName.toUpperCase()}"`
    } else if (type === 'team_leave_request') {
      displayText = displayStatus === 'accepted'
        ? `(${memberName} HAS LEAVE THE TEAM "${wName}")`
        : `Leave Request Denied`
    }

    return (
      <div className="p-4 rounded-[12px] bg-white/[0.02] border border-white/5">
        <p className="font-mona text-[11px] text-[#A0A0A0] text-center font-bold tracking-wide uppercase">
          {displayText}
        </p>
      </div>
    )
  }

  return (
    <div className={`p-4 rounded-[12px] transition-colors relative cursor-pointer ${is_read ? 'hover:bg-white/[0.02]' : 'bg-white/[0.03] hover:bg-white/[0.05]'}`}>
      
      {!is_read && (
        <div className="absolute left-1.5 top-1/2 -mt-[3px] w-1.5 h-1.5 bg-[#00D4FF] rounded-full shadow-[0_0_8px_#00D4FF]" />
      )}

      {/* collab_request (Joining a team) */}
      {type === 'collab_request' && (
        <div className="flex flex-col gap-3">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-3">
              <Avatar src={sender?.avatar} fallback={sender?.name?.[0] || '?'} size="sm" className="w-[40px] h-[40px]" />
              <div className="flex flex-col">
                <p className="font-lexend font-bold text-[15px] text-white flex items-center gap-1.5">
                  {sender?.name} 
                  {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                    <VerifiedBadge tier={sender?.subscription_tier as 'pro'} isAdmin={sender?.is_admin} size="sm" />
                  )}
                  {workspace_role && <span className="text-[#555] font-normal mx-1">·</span>}
                  {workspace_role && <span className="text-[#00D4FF] text-[12px] font-medium uppercase">{workspace_role}</span>}
                </p>
                <p className="font-mona text-[13px] text-[#A0A0A0]">
                  {sender?.role || 'User'}
                </p>
              </div>
            </div>
            <span className="font-jetbrains text-[11px] text-[#555] whitespace-nowrap">{timestampStr}</span>
          </div>
          
          <div className="bg-black/30 border border-white/5 rounded-lg p-3">
            <p className="font-mona text-[13px] text-white/90 leading-snug mb-2">
              <span className="text-[#00D4FF] font-bold">{sender?.name}</span> has sent you a collaboration request for the <span className="text-[#7B2FFF] font-bold">{notification.action_data?.receiver_role || 'Member'}</span> role in <span className="text-[#00D4FF] font-medium">{title}</span> for the project: <span className="italic text-white/70">"{notification.action_data?.project_description || content || 'No description provided'}"</span>
            </p>
            
            {notification.action_data?.sender_message && (
              <div className="mb-3 p-2 bg-[#7B2FFF]/5 border border-[#7B2FFF]/10 rounded italic">
                <p className="font-mona text-[12px] text-[#A0A0A0]">
                  "{notification.action_data.sender_message}"
                </p>
              </div>
            )}

            <div className="flex items-center gap-2">
               <span className="bg-white/5 px-2 py-0.5 rounded text-[10px] font-jetbrains text-white/70 border border-white/10 uppercase">
                 Purpose: {notification.action_data?.project_purpose || 'Collab'}
               </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 mt-1">
            {/* Inline rejection reason form — shown instead of window.prompt */}
            {showRejectInput ? (
              <div className="flex flex-col gap-2 p-3 bg-[#F43F5E]/5 border border-[#F43F5E]/20 rounded-xl">
                <p className="font-jetbrains text-[10px] text-[#F43F5E] uppercase tracking-widest">Rejection Reason (Optional)</p>
                <textarea
                  autoFocus
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  placeholder="Tell the owner why you're declining..."
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-[13px] focus:outline-none focus:border-[#F43F5E]/50 resize-none h-20 font-mona"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => { setShowRejectInput(false); setRejectReason('') }}
                    className="h-8 rounded-lg bg-white/5 text-white/60 text-[12px] hover:bg-white/10 transition-colors font-mona"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => submitResponse('rejected', rejectReason.trim())}
                    disabled={isActioning}
                    className="h-8 rounded-lg bg-[#F43F5E]/20 text-[#F43F5E] text-[12px] hover:bg-[#F43F5E]/30 transition-colors font-mona border border-[#F43F5E]/30 disabled:opacity-50"
                  >
                    {isActioning ? 'Sending...' : 'Confirm Reject'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <ShinyButton 
                  onClick={(e) => handleRespond(e, 'accepted')}
                  disabled={isActioning}
                  className="flex-1 h-9 flex items-center justify-center text-[13px] bg-[#00D4FF]/10 text-[#00D4FF] hover:bg-[#00D4FF]/20 border border-[#00D4FF]/30"
                >
                  {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'ACCEPT'}
                </ShinyButton>
                <ShinyButton 
                  variant="ghost" 
                  onClick={(e) => handleRespond(e, 'rejected')}
                  disabled={isActioning}
                  className="flex-1 h-9 flex items-center justify-center text-[13px] border border-white/10 text-white/50 hover:text-white"
                >
                  {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'REJECT'}
                </ShinyButton>
              </div>
            )}
             <ShinyButton 
               onClick={(e) => {
                 e.preventDefault()
                 e.stopPropagation()
                 const wId = action_data?.workspace_id || workspace_id
                 if (wId) router.push(`/active-team/${wId}`)
                 else toast.error('Workspace ID not found')
               }}
               className="w-full h-9 flex items-center justify-center text-[12px] bg-white/5 text-white/70 hover:bg-white/10 border border-white/10 tracking-widest uppercase font-jetbrains"
             >
               CHECK TEAM
             </ShinyButton>
          </div>
        </div>
      )}

      {/* project_liked & opinion_liked */}
      {(type === 'project_liked' || type === 'opinion_liked') && (
        <div className="flex items-start gap-4 mt-2 mb-1">
          <Link href={`/profile/${sender?.id}`} className="relative cursor-pointer hover:opacity-80 transition-opacity">
             <Avatar src={sender?.avatar} fallback={sender?.name?.[0] || '?'} size="sm" className="w-[34px] h-[34px] shrink-0" />
             <div className="absolute -bottom-1 -right-1 bg-[#1A1A1A] rounded-full p-0.5">
               <div className="w-[15px] h-[15px] rounded-full bg-[#7B2FFF]/10 flex items-center justify-center border border-[#7B2FFF]/30">
                 <Heart className="w-[8px] h-[8px] text-[#7B2FFF] fill-[#7B2FFF]" />
               </div>
             </div>
          </Link>
          <div className="flex-1 flex flex-col justify-center">
            <p className="font-mona text-[14px] text-white/90 leading-snug flex items-center flex-wrap gap-x-1">
              <Link href={`/profile/${sender?.id}`} className="font-medium text-white hover:underline flex items-center gap-1">
                {sender?.name}
                {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                  <VerifiedBadge tier={sender?.subscription_tier as 'pro'} isAdmin={sender?.is_admin} size="sm" />
                )}
              </Link> 
              {notification.meta_count ? `and ${notification.meta_count} others` : ''} liked your post <span className="text-white hover:text-white/80 font-medium cursor-pointer">{title}</span>
            </p>
            <span className="font-jetbrains text-[10px] text-[#555] mt-1">{timestampStr}</span>
          </div>
        </div>
      )}

      {/* opinion_commented & comment_replied */}
      {(type === 'opinion_commented' || type === 'comment_replied') && (
        <div className="flex items-start gap-4 mt-2 mb-1">
          <Link href={`/profile/${sender?.id}`} className="relative cursor-pointer hover:opacity-80 transition-opacity">
             <Avatar src={sender?.avatar} fallback={sender?.name?.[0] || '?'} size="sm" className="w-[34px] h-[34px] shrink-0" />
             <div className="absolute -bottom-1 -right-1 bg-[#1A1A1A] rounded-full p-0.5">
               <div className="w-[15px] h-[15px] rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/30">
                 <MessageCircle className="w-[8px] h-[8px] text-blue-400" />
               </div>
             </div>
          </Link>
          <div className="flex-1">
            <p className="font-mona text-[14px] text-white/80 leading-snug mb-1 flex items-center flex-wrap gap-x-1">
              <Link href={`/profile/${sender?.id}`} className="font-medium text-white hover:underline flex items-center gap-1">
                {sender?.name}
                {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                  <VerifiedBadge tier={sender?.subscription_tier as 'pro'} isAdmin={sender?.is_admin} size="sm" />
                )}
              </Link> 
              {type === 'comment_replied' ? 'replied to your comment' : 'commented on your post'} <span className="text-white hover:text-white/80 font-medium cursor-pointer">{title}</span>
            </p>
            {content && (
              <p className="font-mona text-[13px] text-[#A0A0A0] bg-white/[0.02] border border-white/5 p-2 rounded-lg mt-1">
                {content}
              </p>
            )}
            <div className="flex items-center gap-3 mt-1.5">
              <span className="font-jetbrains text-[10px] text-[#555] block">{timestampStr}</span>
              {!isReplying && (
               <button 
                 onClick={(e) => { e.stopPropagation(); setIsReplying(true) }}
                 className="text-[10px] font-lexend text-blue-400 hover:text-blue-300 transition-colors uppercase tracking-wide"
               >
                 Reply
               </button>
              )}
            </div>

            {isReplying && (
               <div className="mt-2 flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
                 <textarea
                   value={replyText}
                   onChange={e => setReplyText(e.target.value)}
                   placeholder="Write your reply..."
                   className="w-full bg-white/[0.02] border border-white/10 rounded-md p-2 text-[12px] font-mona text-white focus:outline-none focus:border-blue-500/50 resize-none h-[50px] custom-scrollbar"
                 />
                 <div className="flex gap-2 justify-end">
                   <ShinyButton 
                     variant="ghost" 
                     className="h-6 text-[10px] text-white/50 border border-white/5" 
                     onClick={(e) => { e.stopPropagation(); setIsReplying(false) }}
                   >
                     CANCEL
                   </ShinyButton>
                   <ShinyButton 
                     className="h-6 text-[10px] bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/30" 
                     onClick={submitReply}
                     disabled={isSubmittingReply || !replyText.trim()}
                   >
                     {isSubmittingReply ? '...' : 'SEND REPLY'}
                   </ShinyButton>
                 </div>
               </div>
            )}
          </div>
        </div>
      )}


      {/* team_leave_request (Leaving a team) */}
      {(() => {
        const isLeaveRequest = type === 'team_leave_request';

        if (!isLeaveRequest) return null;

        return (
          <div className="flex flex-col gap-3">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-3">
                <Avatar src={sender?.avatar} fallback={sender?.name?.[0] || '?'} size="sm" className="w-[40px] h-[40px]" />
                <div className="flex flex-col">
                  <p className="font-lexend font-bold text-[15px] text-white flex items-center gap-1.5">
                    {sender?.name} 
                    {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                      <VerifiedBadge tier={sender?.subscription_tier as 'pro'} isAdmin={sender?.is_admin} size="sm" />
                    )}
                    {workspace_role && <span className="text-[#555] font-normal mx-1">·</span>}
                    {workspace_role && <span className="text-[#00D4FF] text-[12px] font-medium uppercase">{workspace_role}</span>}
                  </p>
                  <p className="font-mona text-[13px] text-brand-red font-medium uppercase tracking-tighter">
                    Leave Request
                  </p>
                </div>
              </div>
              <span className="font-jetbrains text-[11px] text-[#555] whitespace-nowrap">{timestampStr}</span>
            </div>
            
            <div className="bg-red-500/5 border border-red-500/10 rounded-lg p-3">
              <p className="font-mona text-[13px] text-white/90 leading-snug mb-2">
                Wants to leave <span className="text-white font-semibold">"{notification.workspace_name || title}"</span>
              </p>
              {content && (
                <p className="font-mona text-[13px] text-[#A0A0A0] bg-white/[0.02] border border-white/10 p-2 rounded-md italic">
                  "{content}"
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 mt-1">
               <ShinyButton 
                 onClick={(e) => {
                   const rId = action_data?.requester_id || sender?.id;
                   handleLeaveRespond(e, 'APPROVED', rId);
                 }}
                 disabled={isActioning}
                 className="flex-1 h-9 flex items-center justify-center text-[13px] bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/30 font-lexend font-bold"
               >
                 {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'APPROVE'}
               </ShinyButton>
               <ShinyButton 
                 variant="ghost" 
                 onClick={(e) => {
                   const rId = action_data?.requester_id || sender?.id;
                   handleLeaveRespond(e, 'DENIED', rId);
                 }}
                 disabled={isActioning}
                 className="flex-1 h-9 flex items-center justify-center text-[13px] border border-white/10 text-white/50 hover:text-white"
               >
                 {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'DENY'}
               </ShinyButton>
            </div>
          </div>
        );
      })()}

      {/* team_leave_response */}
      {type === 'team_leave_response' && (
        <div className="border-l-4 border-brand-purple pl-4 -ml-4 p-3 rounded-r-lg bg-white/[0.02]">
           <div className="flex justify-between items-start mb-2">
             <p className="font-mona text-[14px] text-white/90">
               👋 <span className="font-lexend font-medium text-white">Leave Request</span> updated
             </p>
             <span className="font-jetbrains text-[11px] text-[#555] whitespace-nowrap ml-2">{timestampStr}</span>
           </div>
           <p className="font-mona text-[13px] text-[#A0A0A0]">
             {content || notification.message}
           </p>
        </div>
      )}
      {(type === 'team_message' || type === 'workspace_message') && (
        <div className="flex items-start gap-4">
          <div className="w-[40px] h-[40px] rounded-full bg-black flex items-center justify-center shrink-0 border border-white/10">
            <MessageCircle className="w-[18px] h-[18px] text-white/70" />
          </div>
          <div className="flex-1">
             <div className="flex justify-between items-start mb-0.5">
               <p className="font-lexend font-medium text-[14px] text-white">New Message</p>
               <span className="font-jetbrains text-[11px] text-[#555]">{timestampStr}</span>
             </div>
             <p className="font-jetbrains text-[11px] text-[#00D4FF] mb-1.5 uppercase tracking-wide">
               {notification.workspace_name}
             </p>
             <p className="font-mona text-[13px] text-[#A0A0A0] mb-3 leading-snug flex items-center flex-wrap gap-x-1">
               <span className="text-white/80 flex items-center gap-1">
                 {sender?.name}
                 {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                   <VerifiedBadge tier={sender?.subscription_tier as 'pro'} isAdmin={sender?.is_admin} size="sm" />
                 )}
                 :
               </span> 
               {content}
             </p>
             <ShinyButton variant="ghost" className="w-full h-8 text-[12px] border border-white/10 text-white/80">
               VIEW THREAD
             </ShinyButton>
          </div>
        </div>
      )}

      {/* collab_accepted */}
      {type === 'collab_accepted' && (
        <div className="border-l-4 border-[#22C55E] pl-4 -ml-4 bg-[#22C55E]/[0.04] p-3 rounded-r-lg">
           <div className="flex justify-between items-start mb-2">
             <p className="font-mona text-[14px] text-white/90 leading-snug flex items-center flex-wrap gap-x-1">
               🎉 <span className="font-lexend font-medium text-white flex items-center gap-1">
                 {sender?.name}
                 {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                   <VerifiedBadge tier={sender?.subscription_tier as 'pro'} isAdmin={sender?.is_admin} size="sm" />
                 )}
               </span>{' '}
               {content ? (
                 <span className="text-white/80">{content.replace(sender?.name + ' ', '')}</span>
               ) : (
                 'added you to a workspace!'
               )}
             </p>
             <span className="font-jetbrains text-[11px] text-[#555] whitespace-nowrap ml-2 mt-1">{timestampStr}</span>
           </div>
           {notification.workspace_id ? (
             <Link href={`/active-team/${notification.workspace_id}`}>
               <ShinyButton className="w-full h-8 text-[12px] bg-[#22C55E]/10 text-[#22C55E] hover:bg-[#22C55E]/20 border border-[#22C55E]/30 mt-1">
                 Open Team Workspace
               </ShinyButton>
             </Link>
           ) : (
             <Link href="/active-team">
               <ShinyButton className="w-full h-8 text-[12px] bg-[#22C55E]/10 text-[#22C55E] hover:bg-[#22C55E]/20 border border-[#22C55E]/30 mt-1">
                 Open Team Workspace
               </ShinyButton>
             </Link>
           )}
        </div>
      )}

      {/* ownership_reclaim_requested (Reclaiming workspace ownership) */}
      {type === 'ownership_reclaim_requested' && (
        <div className="flex flex-col gap-3">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-3">
              <Avatar src={sender?.avatar} fallback={sender?.name?.[0] || '?'} size="sm" className="w-[40px] h-[40px]" />
              <div className="flex flex-col">
                <p className="font-lexend font-bold text-[15px] text-white flex items-center gap-1.5">
                  {sender?.name} 
                  {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                    <VerifiedBadge tier={sender?.subscription_tier as 'pro'} isAdmin={sender?.is_admin} size="sm" />
                  )}
                </p>
                <p className="font-mona text-[13px] text-brand-purple font-medium uppercase tracking-tighter">
                  Ownership Reclaim
                </p>
              </div>
            </div>
            <span className="font-jetbrains text-[11px] text-[#555] whitespace-nowrap">{timestampStr}</span>
          </div>
          
          <div className="bg-brand-purple/5 border border-brand-purple/10 rounded-lg p-3">
            <p className="font-mona text-[13px] text-white/90 leading-snug mb-2">
              Is requesting full ownership of <span className="text-white font-semibold">"{notification.workspace_name || title}"</span>
            </p>
            {content && (
              <p className="font-mona text-[13px] text-[#A0A0A0] bg-white/[0.02] border border-white/10 p-2 rounded-md italic">
                "{content}"
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 mt-1">
             <ShinyButton 
               onClick={(e) => handleReclaimRespond(e, 'accepted')}
               disabled={isActioning}
               className="flex-1 h-9 flex items-center justify-center text-[13px] bg-brand-purple/10 text-brand-purple hover:bg-brand-purple/20 border border-brand-purple/30 font-lexend font-bold"
             >
               {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'ACCEPT'}
             </ShinyButton>
             <ShinyButton 
               variant="ghost" 
               onClick={(e) => handleReclaimRespond(e, 'rejected')}
               disabled={isActioning}
               className="flex-1 h-9 flex items-center justify-center text-[13px] border border-white/10 text-white/50 hover:text-white"
             >
               {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'DECLINE'}
             </ShinyButton>
          </div>
        </div>
      )}

      {/* ownership_transferred */}
      {type === 'ownership_transferred' && (
        <div className="border-l-4 border-brand-purple pl-4 -ml-4 p-3 rounded-r-lg bg-white/[0.02]">
           <div className="flex justify-between items-start mb-2">
             <p className="font-mona text-[14px] text-white/90">
               👑 <span className="font-lexend font-medium text-white">Ownership Transferred</span>
             </p>
             <span className="font-jetbrains text-[11px] text-[#555] whitespace-nowrap ml-2">{timestampStr}</span>
           </div>
           <p className="font-mona text-[13px] text-[#A0A0A0]">
             {content || notification.message || 'Workspace ownership has been updated.'}
           </p>
           <button 
             onClick={(e) => {
               e.preventDefault()
               e.stopPropagation()
               if (workspace_id) router.push(`/active-team/${workspace_id}`)
             }}
             className="mt-3 text-[11px] font-jetbrains text-brand-purple hover:text-brand-purple/80 uppercase tracking-widest"
           >
             View Workspace →
           </button>
        </div>
      )}
      {type === 'collab_rejected' && (() => {
        // For realtime events, sender join data is null — use action_data as fallback
        const rejectorName = sender?.name || action_data?.sender_name || 'Someone'
        const rejectorAvatar = sender?.avatar || action_data?.sender_avatar || ''
        const wsName = notification.workspace_name || action_data?.workspace_name || title || 'your workspace'
        const rejectionMsg = notification.rejection_reason || action_data?.rejection_reason
        return (
          <div className="border-l-4 border-[#F43F5E] pl-3 -ml-4 p-3 rounded-r-xl bg-[#F43F5E]/[0.03] space-y-2">
            <div className="flex items-start gap-3">
              <Avatar src={rejectorAvatar} fallback={rejectorName?.[0] || '?'} size="sm" className="w-9 h-9 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start gap-2">
                  <p className="font-mona text-[13px] text-white/90 leading-snug">
                    ❌&nbsp;<span className="font-lexend font-semibold text-white">{rejectorName}</span> declined your collaboration request for{' '}
                    <span className="text-[#F43F5E] font-medium">{wsName}</span>
                  </p>
                  <span className="font-jetbrains text-[10px] text-[#555] whitespace-nowrap shrink-0">{timestampStr}</span>
                </div>
              </div>
            </div>
            {rejectionMsg && (
              <div className="bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2">
                <p className="font-jetbrains text-[9px] text-[#F43F5E] uppercase tracking-widest mb-1">Their message</p>
                <p className="font-mona text-[13px] text-[#A0A0A0] italic leading-relaxed">"{rejectionMsg}"</p>
              </div>
            )}
            <Link href="/profession" className="block">
              <button className="w-full h-8 rounded-lg bg-white/5 border border-white/10 font-mona text-[12px] text-[#00D4FF] hover:bg-white/10 transition-colors">
                Find Similar Talent →
              </button>
            </Link>
          </div>
        )
      })()}

      {/* collab_cancelled */}
      {type === 'collab_cancelled' && (
        <div className="border-l-4 border-yellow-500/50 pl-4 -ml-4 p-3 rounded-r-lg bg-white/[0.02]">
           <div className="flex justify-between items-start mb-1">
             <p className="font-mona text-[14px] text-white/90">
               ⚠️ <span className="font-lexend font-medium text-white">{sender?.name}</span> cancelled their request
             </p>
             <span className="font-jetbrains text-[11px] text-[#555]">{timestampStr}</span>
           </div>
           <p className="font-mona text-[12px] text-[#A0A0A0]">
             The collaboration request for <span className="text-[#00D4FF]">{title}</span> is no longer active.
           </p>
        </div>
      )}

      {/* team_member_joined */}
      {type === 'team_member_joined' && (
        <div className="flex items-center gap-3">
          <Avatar src={sender?.avatar} fallback={sender?.name?.[0] || '?'} size="sm" />
          <div className="flex flex-col">
            <p className="font-mona text-[14px] text-white/90 leading-snug">
              <span className="font-lexend font-medium text-white">{sender?.name}</span> joined <span className="text-[#00D4FF]">{title}</span>
            </p>
            <span className="font-jetbrains text-[11px] text-[#555]">{timestampStr}</span>
          </div>
        </div>
      )}

      {/* team_member_removed */}
      {type === 'team_member_removed' && (
        <div className="flex items-center gap-3">
          <div className="w-[32px] h-[32px] rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
             <span className="text-red-500 text-[14px]">👋</span>
          </div>
          <div className="flex-1">
            <p className="font-mona text-[14px] text-white/90 leading-snug">
               Member removed from <span className="text-[#00D4FF]">{title}</span>
            </p>
            <span className="font-jetbrains text-[11px] text-[#555]">{timestampStr}</span>
          </div>
        </div>
      )}

      {/* workspace_completed */}
      {type === 'workspace_completed' && (
        <div className="flex items-start gap-4">
          <div className="w-[40px] h-[40px] rounded-full bg-success/10 flex items-center justify-center shrink-0 border border-success/30">
            <CheckCircle className="w-[18px] h-[18px] text-success stroke-[1.5]" />
          </div>
          <div className="flex-1">
             <div className="flex justify-between items-start mb-1">
               <p className="font-mona text-[14px] text-white/90 leading-snug">
                 ✅ <span className="font-medium text-white">Project Complete:</span> <span className="text-[#00D4FF]">{notification.action_data?.workspace_name || 'Workflow'}</span>.
               </p>
               <span className="font-jetbrains text-[11px] text-[#555]">{timestampStr}</span>
             </div>
             {notification.action_data?.message && (
               <div className="mt-2 text-[12px] text-white/50 bg-white/5 p-2 rounded-lg italic border-l-2 border-brand-purple">
                 "{notification.action_data.message}"
               </div>
             )}
             <ShinyButton 
               variant="ghost" 
               className="h-8 mt-3 text-[12px] px-4 border border-white/10 text-white/80 w-full"
               onClick={() => router.push(`/active-team/${notification.reference_id || notification.workspace_id}`)}
             >
               View Final Archive
             </ShinyButton>
          </div>
        </div>
      )}

      {/* legal_document_uploaded */}
      {type === 'legal_document_uploaded' && (
        <div className="flex items-start gap-4">
          <div className="w-[40px] h-[40px] rounded-full bg-[#7B2FFF]/10 flex items-center justify-center shrink-0 border border-[#7B2FFF]/30">
            <FileText className="w-[18px] h-[18px] text-[#7B2FFF] stroke-[1.5]" />
          </div>
          <div className="flex-1">
             <div className="flex justify-between items-start mb-1">
               <p className="font-mona text-[14px] text-white/90 leading-snug flex items-center flex-wrap gap-x-1">
                 📄 <span className="font-medium text-white flex items-center gap-1">
                   {sender?.name}
                   {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                     <VerifiedBadge tier={sender?.subscription_tier as 'pro'} isAdmin={sender?.is_admin} size="sm" />
                   )}
                 </span> 
                 uploaded a <span className="text-white">{notification.doc_type}</span> in <span className="text-[#00D4FF] cursor-pointer">{notification.workspace_name}</span>.
               </p>
               <span className="font-jetbrains text-[11px] text-[#555]">{timestampStr}</span>
             </div>
             <ShinyButton variant="ghost" className="h-8 mt-2 text-[12px] px-4 border border-white/10 text-white/80">
               View Document
             </ShinyButton>
          </div>
        </div>
      )}

      {/* direct_message */}
      {type === 'direct_message' && (
        <div className="flex items-start gap-4 mt-2 mb-1">
          <Link href={`/profile/${sender?.id}`} className="relative cursor-pointer hover:opacity-80 transition-opacity">
             <Avatar src={sender?.avatar} fallback={sender?.name?.[0] || '?'} size="sm" className="w-[40px] h-[40px] shrink-0 border border-white/10" />
             <div className="absolute -bottom-1 -right-1 bg-[#1A1A1A] rounded-full p-0.5">
               <div className="w-[18px] h-[18px] rounded-full bg-cyan-500/10 flex items-center justify-center border border-cyan-500/30">
                 <MessageCircle className="w-[10px] h-[10px] text-cyan-400" />
               </div>
             </div>
          </Link>
          <div className="flex-1">
            <div className="flex justify-between items-start mb-1">
              <p className="font-lexend font-bold text-[14px] text-white">
                <Link href={`/profile/${sender?.id}`} className="hover:underline flex items-center gap-1">
                  {sender?.name}
                  {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                    <VerifiedBadge tier={sender?.subscription_tier as 'pro'} isAdmin={sender?.is_admin} size="sm" />
                  )}
                </Link>
              </p>
              <span className="font-jetbrains text-[10px] text-[#555]">{timestampStr}</span>
            </div>
            {content && (
              <p className="font-mona text-[13px] text-[#A0A0A0] bg-white/[0.03] border border-white/5 p-3 rounded-xl border-l-[3px] border-l-cyan-500 mt-1 mb-2 leading-relaxed italic">
                "{content}"
              </p>
            )}
            
            {!isReplying ? (
              <button 
                onClick={(e) => { e.stopPropagation(); setIsReplying(true) }}
                className="text-[11px] font-lexend text-cyan-400 hover:text-cyan-300 transition-colors uppercase tracking-widest font-bold"
              >
                Reply Now
              </button>
            ) : (
              <div className="mt-3 flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
                <textarea
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                  placeholder="Type your reply..."
                  autoFocus
                  maxLength={400}
                  className="w-full bg-white/[0.02] border border-white/10 rounded-xl p-3 text-[13px] font-mona text-white focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 resize-none h-[80px] custom-scrollbar transition-all"
                />
                <div className="flex items-center justify-between">
                  <span className={`text-[9px] font-jetbrains ${replyText.length > 360 ? 'text-orange-400' : 'text-white/20'}`}>
                    {replyText.length} / 400
                  </span>
                  <div className="flex gap-2">
                    <ShinyButton 
                      variant="ghost" 
                      className="h-7 px-3 text-[10px] text-white/40 border border-white/5 hover:text-white" 
                      onClick={(e) => { e.stopPropagation(); setIsReplying(false) }}
                    >
                      CANCEL
                    </ShinyButton>
                    <ShinyButton 
                      className="h-7 px-4 text-[10px] bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 border border-cyan-500/30 font-bold" 
                      onClick={submitDMReply}
                      disabled={isSubmittingReply || !replyText.trim()}
                    >
                      {isSubmittingReply ? <Loader2 className="w-3 h-3 animate-spin" /> : 'SEND REPLY'}
                    </ShinyButton>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* new_follower */}
      {type === 'new_follower' && (
        <div className="flex items-start gap-4 mt-2 mb-1">
          <Link href={`/profile/${action_data?.follower_id}`} className="relative cursor-pointer hover:opacity-80 transition-opacity">
             <Avatar src={action_data?.follower_avatar} fallback={action_data?.follower_name?.[0] || '?'} size="sm" className="w-[40px] h-[40px] shrink-0 border border-white/10" />
             <div className="absolute -bottom-1 -right-1 bg-[#1A1A1A] rounded-full p-0.5">
               <div className="w-[18px] h-[18px] rounded-full bg-[#7B2FFF]/10 flex items-center justify-center border border-[#7B2FFF]/30">
                 <UserPlus className="w-[10px] h-[10px] text-[#7B2FFF]" />
               </div>
             </div>
          </Link>
          <div className="flex-1">
            <div className="flex justify-between items-start mb-1">
              <p className="font-lexend font-bold text-[14px] text-white">
                <Link href={`/profile/${action_data?.follower_id}`} className="hover:underline flex items-center gap-1">
                  {action_data?.follower_name || 'Someone'}
                </Link>
              </p>
              <span className="font-jetbrains text-[10px] text-[#555]">{timestampStr}</span>
            </div>
            <p className="font-mona text-[13px] text-[#A0A0A0] mt-1 leading-relaxed">
              started following you
            </p>
          </div>
        </div>
      )}

      {/* Fallback for unhandled types */}
      {!isHandledType && (
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-start">
             <p className="font-lexend font-bold text-[14px] text-white/90 uppercase tracking-tight">
               Notification
             </p>
             <span className="font-jetbrains text-[11px] text-[#555]">{timestampStr}</span>
          </div>
          <p className="font-mona text-[13px] text-[#A0A0A0] leading-relaxed">
            {notification.message || notification.content || 'You have a new notification.'}
          </p>
        </div>
      )}
    </div>
  )
}

