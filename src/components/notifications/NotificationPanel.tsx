"use client"

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Heart, MessageCircle, FileText, Search, Loader2, CheckCircle, 
  UserPlus, UserCheck, Bell, Trash2, ChevronDown, UserMinus, 
  Zap, Rocket, MessageSquare, Shield, Activity, Sparkles, X, 
  ChevronRight, ArrowUpRight, CheckCheck, Calendar
} from 'lucide-react'
import { useNotificationStore } from '@/store/useNotificationStore'
import { Avatar } from '@/components/ui/Avatar'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { toast } from 'sonner'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import { cn } from '@/lib/utils/cn'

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
  | 'workspace_reactivated'
  | 'event_reminder'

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
  const followerCount = (notifications || []).filter(n => n.type === 'new_follower').length
  const { setNotifications } = useNotificationStore()
  const [isClearing, setIsClearing] = useState(false)
  const [isMarkingRead, setIsMarkingRead] = useState(false)
  const [activeTab, setActiveTab] = useState<'unread' | 'read' | 'following'>('unread')

  const filteredNotifications = (notifications || []).filter(n => {
    if (activeTab === 'unread') return !n.is_read
    if (activeTab === 'read') return n.is_read
    if (activeTab === 'following') return n.type === 'new_follower'
    return true
  })

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return
    setIsMarkingRead(true)

    const { markAllRead } = useNotificationStore.getState()
    markAllRead()

    try {
      const res = await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      })
      if (!res.ok) throw new Error('Failed to mark as read')
      toast.success('All notifications marked as read')
    } catch {
      window.dispatchEvent(new CustomEvent('DEVOCEAN:notifications:refresh'))
      toast.error('Failed to mark notifications as read')
    } finally {
      setIsMarkingRead(false)
    }
  }

  const handleDeleteAll = async () => {
    if (notifications.length === 0) return
    setIsClearing(true)
    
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
      className="fixed top-20 right-4 left-4 md:top-16 md:left-auto md:right-8 w-auto md:w-[345px] lg:w-[420px] rounded-[24px] border border-gray-200 shadow-[0_10px_40px_rgba(0,0,0,0.08)] flex flex-col z-[99999] overflow-hidden bg-white"
      style={{
        maxHeight: '85vh'
      }}
    >
      {/* ── HEADER ── */}
      <div className="flex items-center justify-between p-5 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="font-lexend font-bold text-[18px] text-black">Notifications</h2>
        </div>
        <div className="flex items-center gap-1">
           <button 
            onClick={handleMarkAllAsRead}
            disabled={isMarkingRead || unreadCount === 0}
            title="Mark all as read"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-gray-500 hover:text-black hover:bg-gray-50 transition-all disabled:opacity-30 group text-[12px] font-medium"
          >
            {isMarkingRead ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCheck className="w-4 h-4" />
            )}
            Mark all read
          </button>
           <button 
            onClick={handleDeleteAll}
            disabled={isClearing || notifications.length === 0}
            title="Delete all notifications"
            className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all disabled:opacity-30 group"
          >
            {isClearing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
          </button>
          <button 
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-black hover:bg-gray-50 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── TABS ── */}
      <div className="flex items-center gap-1 px-5 pb-2 border-b border-gray-100">
        <button 
          onClick={() => setActiveTab('unread')}
          className={cn(
            "px-4 py-1.5 rounded-full text-[13px] font-medium transition-all flex items-center gap-2",
            activeTab === 'unread' 
              ? "bg-black text-white" 
              : "text-gray-500 hover:text-black hover:bg-gray-50"
          )}
        >
          Unread
          {unreadCount > 0 && (
            <span className="flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold">
              {unreadCount}
            </span>
          )}
        </button>
        <button 
          onClick={() => setActiveTab('read')}
          className={cn(
            "px-4 py-1.5 rounded-full text-[13px] font-medium transition-all flex items-center gap-2",
            activeTab === 'read' 
              ? "bg-black text-white" 
              : "text-gray-500 hover:text-black hover:bg-gray-50"
          )}
        >
          Read
        </button>
        <button 
          onClick={() => setActiveTab('following')}
          className={cn(
            "px-4 py-1.5 rounded-full text-[13px] font-medium transition-all flex items-center gap-2",
            activeTab === 'following' 
              ? "bg-black text-white" 
              : "text-gray-500 hover:text-black hover:bg-gray-50"
          )}
        >
          Followers
          {followerCount > 0 && (
            <span className="flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-purple-500 text-white text-[9px] font-bold">
              {followerCount}
            </span>
          )}
        </button>
      </div>

      {/* ── NOTIFICATION LIST ── */}
      <div 
        className="flex-1 overflow-y-auto overscroll-contain custom-scrollbar min-h-[300px] max-h-[60vh] px-2 py-3 block"
        data-lenis-prevent="true"
      >
        <AnimatePresence mode="popLayout">
          {filteredNotifications.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-20 text-center flex flex-col items-center"
            >
              <Search className="w-10 h-10 text-gray-100 mb-4" />
              <p className="font-lexend text-gray-300 text-sm font-bold uppercase tracking-widest">No activity</p>
            </motion.div>
          ) : (
            <div className="space-y-1">
              {filteredNotifications.map(notif => (
                <NotificationItem key={notif.id} notification={notif} />
              ))}
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* ── FOOTER ── */}
      <div className="p-3 bg-gray-50/50 border-t border-gray-100">
        <Link 
          href="/notifications" 
          onClick={onClose}
          className="flex items-center justify-center w-full p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 transition-all group"
        >
          <span className="font-lexend font-bold text-[12px] text-gray-600">
            View full history
          </span>
        </Link>
      </div>
    </motion.div>
  )
}

function NotificationItem({ notification }: { notification: EnrichedNotification }) {
  const { type, sender, title, content, message, timestampStr, is_read, request_id, workspace_id, workspace_name, workspace_role, action_data } = notification
  const isEventReminder = type === 'event_reminder' || action_data?.is_event_reminder === true
  const router = useRouter()
  const [isActioning, setIsActioning] = useState(false)
  const [localState, setLocalState] = useState<'pending' | 'accepted' | 'rejected'>('pending')
  const [isReplying, setIsReplying] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [isSubmittingReply, setIsSubmittingReply] = useState(false)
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
    'ownership_reclaim_requested', 'workspace_reactivated'
  ]
  const isHandledType = handledTypes.includes(type)

  const handleRespond = async (e: React.MouseEvent, action: 'accepted' | 'rejected') => {
    e.preventDefault()
    e.stopPropagation()

    if (!request_id) {
      const isLeavePattern = 
        (action_data?.requester_id) || 
        (message?.toLowerCase().includes('leave')) || 
        (notification.content?.toLowerCase().includes('leave')) ||
        (title?.toLowerCase().includes('leave')) ||
        (message?.toLowerCase().includes('remove me')) ||
        (message?.toLowerCase().includes('withdraw'));

      const finalWorkspaceId = action_data?.workspace_id || workspace_id;

      if (isLeavePattern && finalWorkspaceId) {
        const fallbackRequesterId = action_data?.requester_id || action_data?.sender_id || (sender?.id && sender.id !== '' ? sender.id : null);
        if (!fallbackRequesterId) {
          toast.error('Missing requester context');
          return;
        }
        return handleLeaveRespond(e, action === 'accepted' ? 'APPROVED' : 'DENIED', fallbackRequesterId);
      }
      toast.error('Missing request context');
      return;
    }

    if (action === 'rejected') {
      setShowRejectInput(true)
      return 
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
        toast.success('Collaboration accepted!')
        window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
        if (data.workspace_id || workspace_id) {
          setTimeout(() => router.push(`/active-team/${data.workspace_id || workspace_id}`), 1500)
        }
      } else {
        toast.info('Request declined.')
      }

      const currentNotifs = useNotificationStore.getState().notifications
      setNotifications((currentNotifs || []).map((n: any) => 
        n.id === notification.id ? { ...n, is_read: true, handled: true, status: action } : n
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
      toast.error('Missing leave request context')
      return
    }

    setIsActioning(true)
    try {
      const res = await fetch(`/api/workspaces/${wId}/leave/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requester_id: rId, action })
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || err.error || 'Failed to process leave request')
      }

      setLocalState(action === 'APPROVED' ? 'accepted' : 'rejected')
      toast.success(`Leave request ${action === 'APPROVED' ? 'approved' : 'denied'}.`)

      const currentNotifs = useNotificationStore.getState().notifications
      setNotifications((currentNotifs || []).map((n: any) => 
        n.id === notification.id ? { ...n, is_read: true, handled: true, status: action === 'APPROVED' ? 'accepted' : 'rejected' } : n
      ))

      if (action === 'APPROVED') window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))

    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsActioning(false)
    }
  }

  const submitReply = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    const opinionId = notification.action_data?.opinion_id || notification.reference_id || notification.request_id;
    const commentId = notification.action_data?.comment_id || notification.comment_id;

    if (!replyText.trim() || !opinionId || !commentId) {
      toast.error('Could not post reply - missing context');
      return;
    }

    setIsSubmittingReply(true)
    try {
      const res = await fetch(`/api/opinions/${opinionId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: replyText, parent_id: commentId })
      })

      if (!res.ok) throw new Error('Failed to post reply')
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
          notification_id: notification.id,
        })
      })

      if (!res.ok) throw new Error('Failed to send reply')

      toast.success('Reply sent successfully!')
      setIsReplying(false)
      setReplyText('')
      
      const currentNotifs = useNotificationStore.getState().notifications
      setNotifications((currentNotifs || []).filter((n: any) => n.id !== notification.id))
      
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsSubmittingReply(false)
    }
  }

  const isHandled = notification.handled || localState !== 'pending'
  const displayStatus = notification.status || localState

  if (isHandled) {
    let displayText = `Processed: ${displayStatus}`
    const wName = notification.action_data?.workspace_name || notification.workspace_name || title || 'the team'
    const memberName = sender?.name || 'Developer'

    if (type === 'collab_request') {
      displayText = displayStatus === 'accepted'
        ? `Joined "${wName}"`
        : `Declined "${wName}"`
    } else if (type === 'team_leave_request') {
      displayText = displayStatus === 'accepted'
        ? `${memberName} left "${wName}"`
        : `Stayed in "${wName}"`
    }

    return (
      <div className="p-3 rounded-xl bg-gray-50/50 border border-gray-100">
        <p className="font-lexend text-[11px] text-gray-500 text-center font-medium uppercase tracking-wide">
          {displayText}
        </p>
      </div>
    )
  }

  return (
    <div 
      data-notif-id={notification.id}
      data-notif-type={type}
      className={cn(
        "p-3.5 rounded-xl border transition-all relative group",
        isEventReminder
          ? is_read
            ? "bg-red-50/40 border-red-100"
            : "bg-red-50 border-red-200 shadow-sm"
          : is_read 
            ? "bg-white border-transparent" 
            : "bg-blue-50/30 border-blue-100/50"
      )}
    >
      {!is_read && !isEventReminder && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-500 rounded-r-full" />
      )}
      {!is_read && isEventReminder && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-red-500 rounded-r-full" />
      )}

      <div className="flex gap-3 relative z-10">
        {isEventReminder ? (
          <div className="w-10 h-10 rounded-full bg-red-100 border border-red-200 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5 text-red-600" />
          </div>
        ) : (
        <div 
          id={`notif-avatar-${notification.id}`}
          className="cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            const profileId = action_data?.follower_uuid || action_data?.follower_id || action_data?.sender_id || sender?.id;
            if (profileId) router.push(`/profile/${profileId}`);
          }}
        >
          <Avatar 
            src={sender?.avatar || action_data?.follower_avatar || action_data?.sender_avatar} 
            fallback={(action_data?.follower_name || sender?.name || action_data?.sender_name || '?')[0]} 
            size="sm" 
            className="w-10 h-10 rounded-full border border-gray-100" 
          />
        </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start gap-2">
            <div className="font-lexend text-[13px] text-gray-900 leading-snug">
              {type === 'collab_request' && (
                <div 
                  className="cursor-pointer hover:underline inline-block"
                  onClick={(e) => {
                    e.stopPropagation();
                    const profileId = action_data?.sender_id || sender?.id;
                    if (profileId) router.push(`/profile/${profileId}`);
                  }}
                >
                  <span className="font-medium">{sender?.name}</span> invited you to <span className="text-blue-600 font-medium">{workspace_name || title}</span>
                </div>
              )}
              {type === 'new_follower' && (
                <div 
                  className="cursor-pointer hover:underline inline-block"
                  onClick={(e) => {
                    e.stopPropagation();
                    const profileId = action_data?.follower_uuid || action_data?.follower_id || action_data?.sender_id || sender?.id;
                    if (profileId) router.push(`/profile/${profileId}`);
                  }}
                >
                  <span className="font-medium">{action_data?.follower_name || action_data?.sender_name || sender?.name}</span> is now following you
                </div>
              )}
              {(type === 'project_liked' || type === 'opinion_liked') && (
                <div 
                  className="cursor-pointer hover:underline inline-block"
                  onClick={(e) => {
                    e.stopPropagation();
                    const profileId = action_data?.sender_id || sender?.id;
                    if (profileId) router.push(`/profile/${profileId}`);
                  }}
                >
                  <span className="font-medium">{sender?.name}</span> has liked your opinion <span className="font-medium">"{action_data?.opinion_title || title || 'post'}"</span>
                </div>
              )}
              {type === 'opinion_commented' && (
                <div 
                  className="cursor-pointer hover:underline inline-block"
                  onClick={(e) => {
                    e.stopPropagation();
                    const profileId = action_data?.sender_id || sender?.id;
                    if (profileId) router.push(`/profile/${profileId}`);
                  }}
                >
                  <span className="font-medium">{sender?.name}</span> has commented on your opinion <span className="font-medium">"{action_data?.opinion_title || title || 'post'}"</span>
                </div>
              )}
              {type === 'comment_replied' && (
                <div 
                  className="cursor-pointer hover:underline inline-block"
                  onClick={(e) => {
                    e.stopPropagation();
                    const profileId = action_data?.sender_id || sender?.id;
                    if (profileId) router.push(`/profile/${profileId}`);
                  }}
                >
                  <span className="font-medium">{sender?.name}</span> has replied to your comment on <span className="font-medium">"{action_data?.opinion_title || title || 'post'}"</span>
                </div>
              )}
              {type === 'direct_message' && (
                <div 
                  className="cursor-pointer hover:underline inline-block"
                  onClick={(e) => {
                    e.stopPropagation();
                    const profileId = action_data?.sender_id || sender?.id;
                    if (profileId) router.push(`/profile/${profileId}`);
                  }}
                >
                  <span className="font-medium">{sender?.name}</span> sent a message
                </div>
              )}
              {type === 'team_member_joined' && (
                <div 
                  className="cursor-pointer hover:underline inline-block"
                  onClick={(e) => {
                    e.stopPropagation();
                    const profileId = action_data?.sender_id || sender?.id;
                    if (profileId) router.push(`/profile/${profileId}`);
                  }}
                >
                  <span className="font-medium">{sender?.name}</span> joined <span className="font-medium">{workspace_name || title}</span>
                </div>
              )}
              {type === 'workspace_reactivated' && (
                <div 
                  className="cursor-pointer hover:underline inline-block"
                  onClick={(e) => {
                    e.stopPropagation();
                    const targetId = workspace_id || notification.reference_id || action_data?.workspace_id;
                    if (targetId) router.push(`/active-team/${targetId}`);
                  }}
                >
                  <span className="font-medium">{title || 'Team Reactivated 🚀'}</span>
                  <br />
                  <span className="text-gray-600">{message || content}</span>
                </div>
              )}
              {isEventReminder && (() => {
                // Build a clean readable message — never show raw encrypted DB data
                const wsName = action_data?.workspace_name || workspace_name || 'your team'
                const startsAt = action_data?.starts_at
                const timeLabel = startsAt
                  ? new Date(startsAt).toLocaleString('en-IN', {
                      weekday: 'short', month: 'short', day: 'numeric',
                      hour: '2-digit', minute: '2-digit', hour12: true,
                    })
                  : null
                const cleanMessage = timeLabel
                  ? `📅 An upcoming team event in ${wsName} starts at ${timeLabel}. Make sure to attend.`
                  : `📅 A team event in ${wsName} is starting soon. Make sure to attend.`
                return (
                  <div
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      const targetId = action_data?.workspace_id || workspace_id;
                      if (targetId) router.push(`/active-team/${targetId}`);
                    }}
                  >
                    <p className="font-lexend font-bold text-[13px] text-red-600 uppercase tracking-wide leading-snug">
                      THE EVENT WILL START IN 1 HOUR
                    </p>
                    <p className="font-lexend text-[12px] text-red-700/80 mt-1 leading-relaxed break-words">
                      {cleanMessage}
                    </p>
                  </div>
                )
              })()}
              {!['collab_request', 'new_follower', 'project_liked', 'opinion_liked', 'opinion_commented', 'comment_replied', 'direct_message', 'team_member_joined', 'workspace_reactivated', 'event_reminder'].includes(type) && !isEventReminder && (
                <span>{message || content || 'System update'}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 mt-1">
            <span className="text-[11px] text-gray-400">{timestampStr}</span>
          </div>

          {content && type !== 'new_follower' && !isEventReminder && (
            <div className="text-[12px] text-gray-500 mt-2 line-clamp-2">
              {content}
            </div>
          )}

          {/* Action Area */}
          <div className="flex flex-wrap gap-2 mt-3">
            {!is_read && (
              <button 
                onClick={async (e) => {
                  e.stopPropagation();
                  setIsActioning(true);
                  try {
                    const res = await fetch('/api/notifications/mark-read', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ ids: [notification.id] }),
                    });
                    if (!res.ok) throw new Error('Failed to mark as read');
                    const { markRead } = useNotificationStore.getState();
                    markRead(notification.id);
                  } catch {
                    toast.error('Failed to mark as read');
                  } finally {
                    setIsActioning(false);
                  }
                }}
                disabled={isActioning}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 font-lexend font-bold text-[11px] hover:bg-gray-50 transition-all flex items-center gap-1"
              >
                <CheckCheck className="w-3 h-3" /> Mark read
              </button>
            )}
            {type === 'collab_request' && (
              <>
                <button 
                  onClick={(e) => handleRespond(e, 'accepted')}
                  disabled={isActioning}
                  className="px-4 py-1.5 rounded-lg bg-black text-white font-lexend font-bold text-[11px] hover:opacity-90 transition-all"
                >
                  Join
                </button>
                <button 
                  onClick={(e) => handleRespond(e, 'rejected')}
                  disabled={isActioning}
                  className="px-4 py-1.5 rounded-lg border border-gray-200 text-black font-lexend font-bold text-[11px] hover:bg-gray-50 transition-all"
                >
                  Ignore
                </button>
              </>
            )}

            {type === 'new_follower' && (
              <button 
                onClick={() => {
                  const profileId = action_data?.follower_uuid || action_data?.follower_id || action_data?.sender_id || sender?.id
                  if (profileId) router.push(`/profile/${profileId}`)
                }}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-black font-lexend font-bold text-[11px] hover:bg-gray-50 transition-all"
              >
                View Profile
              </button>
            )}

            {type === 'workspace_reactivated' && (
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  const targetId = workspace_id || notification.reference_id || action_data?.workspace_id;
                  if (targetId) router.push(`/active-team/${targetId}`);
                }}
                className="px-4 py-1.5 rounded-lg bg-black text-white font-lexend font-bold text-[11px] hover:opacity-90 transition-all"
              >
                {action_data?.button_text || 'See Workspace'}
              </button>
            )}

            {(type === 'opinion_commented' || type === 'comment_replied' || type === 'direct_message') && !isReplying && (
              <button 
                onClick={(e) => { e.stopPropagation(); setIsReplying(true) }}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-black font-lexend font-bold text-[11px] hover:bg-gray-50 transition-all"
              >
                Reply
              </button>
            )}
          </div>

          {/* Reply Form */}
          {isReplying && (
            <div className="mt-3 pt-3 border-t border-gray-100" onClick={(e) => e.stopPropagation()}>
              <textarea
                value={replyText}
                onChange={e => setReplyText(e.target.value)}
                placeholder="Write a message..."
                autoFocus
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-[13px] text-black focus:outline-none focus:border-blue-500 resize-none h-[80px]"
              />
              <div className="flex gap-2 justify-end mt-2">
                <button 
                  className="px-3 py-1.5 text-[11px] font-bold text-gray-400" 
                  onClick={() => setIsReplying(false)}
                >
                  Cancel
                </button>
                <button 
                  className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-bold text-[11px] hover:bg-blue-700 disabled:opacity-50" 
                  onClick={type === 'direct_message' ? submitDMReply : submitReply}
                  disabled={isSubmittingReply || !replyText.trim()}
                >
                  {isSubmittingReply ? 'Sending...' : 'Send'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
