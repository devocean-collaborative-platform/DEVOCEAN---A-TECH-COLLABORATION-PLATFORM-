"use client"

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Bell, Heart, MessageCircle, FileText, CheckCircle2, XCircle, Search, Loader2 } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { toast } from 'sonner'
import { useNotificationStore } from '@/store/useNotificationStore'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'

// Simple type mapping based on typical usage
type InternalNotifStatus = 'pending' | 'accepted' | 'rejected'

export default function NotificationsPage() {
  const { notifications, clearNotifications } = useNotificationStore()

  const handleClearAll = async () => {
    if (!window.confirm('Delete all notifications permanently?')) return
    
    try {
      clearNotifications()
      const res = await fetch('/api/notifications', { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      toast.success('Activity log cleared')
    } catch {
      toast.error('Failed to sync deletion')
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] pt-24 pb-20 px-4">
      <div className="max-w-[700px] mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#00D4FF]/10 flex items-center justify-center border border-[#00D4FF]/20">
              <Bell className="w-5 h-5 text-[#00D4FF]" />
            </div>
            <h1 className="font-lexend font-bold text-2xl text-white">Full Activity Log</h1>
          </div>
          {notifications.length > 0 && (
            <button 
              onClick={handleClearAll}
              className="font-jetbrains text-[11px] text-[#555555] hover:text-white uppercase transition-colors px-4 py-2 border border-white/5 rounded-full hover:bg-white/5"
            >
              Clear All
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center bg-white/[0.02] border border-white/5 rounded-[16px]">
            <Search className="w-12 h-12 text-white/20 mb-4" />
            <p className="font-lexend text-white/50 text-lg">No notification left</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notif) => (
              <ActivityItem key={notif.id} notification={notif} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ActivityItem({ notification }: { notification: any }) {
  const { type, sender, title, content, timestampStr, is_read, request_id, workspace_id, action_data, reference_id } = notification
  const [isActioning, setIsActioning] = useState(false)
  const [localState, setLocalState] = useState<InternalNotifStatus>('pending')
  const [isReplying, setIsReplying] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [isSubmittingReply, setIsSubmittingReply] = useState(false)

  const handleRespond = async (action: 'accepted' | 'rejected') => {
    if (!request_id) {
      const isLeaveRequest = type === 'team_leave_request' || action_data?.type === 'leave_request';
      const finalWorkspaceId = action_data?.workspace_id || workspace_id || (notification.reference_type === 'workspace' ? notification.reference_id : null);

      if (isLeaveRequest && finalWorkspaceId) {
        const fallbackId = action_data?.requester_id || action_data?.sender_id || (sender?.id && sender.id !== '' ? sender.id : null);
        if (!fallbackId) {
          console.error('[notifications/page] ❌ Failed to find requester_id for leave pattern');
          toast.error('Missing requester context — please refresh the page');
          return;
        }
        return handleLeaveRespond(action === 'accepted' ? 'APPROVED' : 'DENIED', fallbackId);
      }

      toast.error('Missing request context');
      return;
    }

    let reason = ''
    if (action === 'rejected') {
      const input = window.prompt("Rejection reason (optional):")
      if (input === null) return
      reason = input.trim()
    }

    setIsActioning(true)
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
        throw new Error(err.message || 'Failed to process request')
      }

      toast.success(action === 'accepted' ? 'Collaboration accepted' : 'Collaboration rejected')
      setLocalState(action)
      
      // Update the notification in the store to reflect it's been handled
      const { setNotifications } = useNotificationStore.getState()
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

  const handleLeaveRespond = async (action: 'APPROVED' | 'DENIED', overrideRequesterId?: string) => {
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
        body: JSON.stringify({
          requester_id: rId,
          action
        })
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || 'Failed to process leave request')
      }

      toast.success(action === 'APPROVED' ? 'Leave request approved' : 'Leave request denied')
      setLocalState(action === 'APPROVED' ? 'accepted' : 'rejected')

      const { setNotifications } = useNotificationStore.getState()
      const currentNotifs = useNotificationStore.getState().notifications
      setNotifications((currentNotifs || []).map((n: any) => 
        n.id === notification.id 
          ? { ...n, is_read: true, handled: true, status: action === 'APPROVED' ? 'accepted' : 'rejected' } 
          : n
      ))

      if (action === 'APPROVED') {
        window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
      }
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsActioning(false)
    }
  }

  const submitReply = async () => {
    const opinionId = request_id || reference_id;
    const commentId = notification.comment_id || action_data?.comment_id;

    if (!replyText.trim() || !opinionId || !commentId) {
      toast.error('Missing context for reply')
      return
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

      if (!res.ok) throw new Error('Reply failed')
      toast.success('Reply posted!')
      setIsReplying(false)
      setReplyText('')
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setIsSubmittingReply(false)
    }
  }

  // Render varying rows based on type!
  const getIcon = () => {
     if (type === 'project_liked') return <Heart className="w-5 h-5 text-[#FF2E93] fill-[#FF2E93]/20" />
     if (type === 'opinion_commented' || type === 'comment_replied') return <MessageCircle className="w-5 h-5 text-[#00D4FF]" />
     if (type === 'collab_request') return <Avatar src={sender?.avatar} fallback={sender?.name?.[0] || '?'} size="sm" />
     if (type === 'collab_accepted') return <CheckCircle2 className="w-5 h-5 text-emerald-400" />
     if (type === 'collab_rejected') return <XCircle className="w-5 h-5 text-red-400" />
     return <Bell className="w-5 h-5 text-white/50" />
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`p-5 rounded-[16px] border transition-colors flex gap-4 ${is_read ? 'bg-white/[0.01] border-white/[0.03]' : 'bg-white/[0.03] border-white/10'}`}
    >
      <div className="shrink-0 mt-1">{getIcon()}</div>
      <div className="flex-1">
         {/* Types Switch */}
         {/* collab_request (Joining a team) */}
         {type === 'collab_request' && (
            <div>
              <div className="flex justify-between items-start mb-2">
                 <div>
                   <p className="font-lexend font-bold text-white text-base flex items-center gap-1.5">
                     {sender?.name || 'Someone'}
                     {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                       <VerifiedBadge tier={sender?.subscription_tier} isAdmin={sender?.is_admin} size="sm" />
                     )}
                   </p>
                   <p className="font-mona text-sm text-[#A0A0A0]">{sender?.role || 'User'}</p>
                 </div>
                 <span className="font-jetbrains text-xs text-[#555]">{timestampStr}</span>
              </div>
              <div className="bg-black/30 border border-white/5 rounded-lg p-3 mb-3">
                 <p className="font-mona text-sm text-[#A0A0A0] mb-2 leading-relaxed">
                   Requested to collaborate on <span className="text-[#00D4FF] font-medium">{title}</span>
                 </p>
                 {content && <p className="font-mona text-xs text-white/60 mb-2 italic">"{content}"</p>}
              </div>

             {(!notification.handled && localState === 'pending') ? (
                <div className="flex items-center gap-3">
                   <ShinyButton onClick={() => handleRespond('accepted')} disabled={isActioning} className="h-9 px-6 text-sm bg-[#00D4FF]/10 text-[#00D4FF] hover:bg-[#00D4FF]/20 border border-[#00D4FF]/30">
                     {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Accept Request'}
                   </ShinyButton>
                   <ShinyButton variant="ghost" onClick={() => handleRespond('rejected')} disabled={isActioning} className="h-9 px-6 text-sm border border-white/10 text-white/50 hover:text-white">
                     {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Decline'}
                   </ShinyButton>
                </div>
              ) : (
                <p className="text-sm font-jetbrains text-white/50">Request {notification.status || localState}</p>
              )}
            </div>
         )}

         {/* team_leave_request (Leaving a team) */}
         {type === 'team_leave_request' ? (
            <div>
              <div className="flex justify-between items-start mb-2">
                 <div>
                   <p className="font-lexend font-bold text-white text-base flex items-center gap-1.5">
                     {sender?.name}
                     {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                       <VerifiedBadge tier={sender?.subscription_tier} isAdmin={sender?.is_admin} size="sm" />
                     )}
                   </p>
                   <p className="font-mona text-xs text-brand-red font-bold uppercase tracking-widest mt-0.5">Leave Request</p>
                 </div>
                 <span className="font-jetbrains text-xs text-[#555]">{timestampStr}</span>
              </div>
              <div className="bg-red-500/5 border border-red-500/10 rounded-lg p-3 mb-3">
                 <p className="font-mona text-sm text-white/90 mb-1">
                   Requested to leave <span className="text-white font-semibold">"{notification.workspace_name || title}"</span>
                 </p>
                 {content && <p className="font-mona text-xs text-[#A0A0A0] italic">"{content}"</p>}
              </div>

              {(!notification.handled && localState === 'pending') ? (
                <div className="flex items-center gap-3">
                   <ShinyButton onClick={() => handleLeaveRespond('APPROVED')} disabled={isActioning} className="h-9 px-6 text-sm bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/30 font-lexend font-bold">
                     {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'APPROVE'}
                   </ShinyButton>
                   <ShinyButton variant="ghost" onClick={() => handleLeaveRespond('DENIED')} disabled={isActioning} className="h-9 px-6 text-sm border border-white/10 text-white/50 hover:text-white">
                     {isActioning ? <Loader2 className="w-4 h-4 animate-spin" /> : 'DENY'}
                   </ShinyButton>
                </div>
              ) : (
                <p className="text-sm font-jetbrains text-white/50">Leave request {notification.status || localState}</p>
              )}
            </div>
         ) : null}

         {type === 'project_liked' && (
            <div className="flex justify-between items-start">
               <p className="font-mona text-sm text-white/90 leading-relaxed max-w-[90%]">
                 <span className="font-bold text-white inline-flex items-center gap-1.5 align-bottom">
                   {sender?.name}
                   {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                     <VerifiedBadge tier={sender?.subscription_tier} isAdmin={sender?.is_admin} size="sm" />
                   )}
                 </span> {notification.meta_count ? `and ${notification.meta_count} others` : ''} liked your project <span className="text-[#00D4FF]">{title}</span>
               </p>
               <span className="font-jetbrains text-xs text-[#555] ml-4 shrink-0">{timestampStr}</span>
            </div>
         )}

          {(type === 'opinion_commented' || type === 'comment_replied') && (
            <div>
               <div className="flex justify-between items-start mb-2">
                 <p className="font-mona text-sm text-white/90 leading-relaxed max-w-[90%]">
                   <span className="font-bold text-white inline-flex items-center gap-1.5 align-bottom">
                     {sender?.name}
                     {(sender?.subscription_tier === 'pro' || sender?.is_admin) && (
                       <VerifiedBadge tier={sender?.subscription_tier} isAdmin={sender?.is_admin} size="sm" />
                     )}
                    </span> {type === 'comment_replied' ? 'replied to your comment' : 'commented on your post'} <span className="text-[#00D4FF]">{title}</span>
                 </p>
                 <span className="font-jetbrains text-xs text-[#555] ml-4 shrink-0">{timestampStr}</span>
               </div>
               <p className="font-mona text-sm text-[#A0A0A0] italic border-l-2 border-[#7B2FFF] pl-3 py-1 mt-1">
                 "{content}"
               </p>
               <div className="mt-3 flex items-center gap-4">
                 {!isReplying && (
                   <button 
                     onClick={() => setIsReplying(true)}
                     className="text-xs font-lexend text-blue-400 hover:text-blue-300 transition-colors uppercase tracking-widest"
                   >
                     Reply
                   </button>
                 )}
               </div>

               {isReplying && (
                 <div className="mt-3 flex flex-col gap-2">
                   <textarea
                     value={replyText}
                     onChange={e => setReplyText(e.target.value)}
                     placeholder="Write your reply..."
                     className="w-full bg-white/[0.02] border border-white/10 rounded-[12px] p-3 text-sm font-mona text-white focus:outline-none focus:border-blue-500/50 resize-none h-[80px]"
                   />
                   <div className="flex gap-2 justify-end">
                     <ShinyButton 
                       variant="ghost" 
                       className="h-8 text-[11px] text-white/50 border border-white/5" 
                       onClick={() => setIsReplying(false)}
                     >
                       CANCEL
                     </ShinyButton>
                     <ShinyButton 
                       className="h-8 text-[11px] bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/30" 
                       onClick={submitReply}
                       disabled={isSubmittingReply || !replyText.trim()}
                     >
                       {isSubmittingReply ? '...' : 'SEND REPLY'}
                     </ShinyButton>
                   </div>
                 </div>
               )}
            </div>
         )}
         
         {![ 'collab_request', 'team_leave_request', 'project_liked', 'opinion_commented' ].includes(type) && (
            <div className="flex justify-between items-start">
               <p className="font-mona text-sm text-white/80 leading-relaxed">
                  {content || notification.message || 'Notification received.'}
               </p>
               <span className="font-jetbrains text-xs text-[#555] ml-4 shrink-0">{timestampStr}</span>
            </div>
         )}
      </div>
    </motion.div>
  )
}

