'use client'

import React, { useEffect, useState } from 'react'
import { useTeamStore } from '@/store/useTeamStore'
import { deriveTeamKey } from '@/lib/encryption/keyDerive'
import { getEncryptionSalt } from '@/app/actions/encryption'
import { decryptMessage } from '@/lib/encryption/crypto'
import * as keyCache from '@/lib/encryption/keyCache'
import { useWorkspaceSocket } from '@/lib/socket/useWorkspaceSocket'

import { WorkspaceLayout } from '@/components/active-team/WorkspaceLayout'
import { TeamChat } from '@/components/active-team/TeamChat'
import { CodeReviewsPanel } from '@/components/active-team/CodeReviewsPanel'
import { LegalDocumentsPanel } from '@/components/active-team/LegalDocumentsPanel'
import { FilesPanel } from '@/components/active-team/FilesPanel'
import { ProjectUpdatePanel } from '@/components/active-team/ProjectUpdatePanel'
import { GitHubActivityTab } from '@/features/github-activity/components/GitHubActivityTab'
import { KanbanBoard } from '@/components/workspace/tasks/KanbanBoard'
import { SuggestionBox } from '@/components/workspace/SuggestionBox'
import { MilestoneDashboard } from '@/components/workspace/milestones/MilestoneDashboard'
import WorkspaceBlockedBanner from '@/components/workspace/WorkspaceBlockedBanner'
import WorkspaceWarningFlicker from '@/components/workspace/WorkspaceWarningFlicker'
import WorkspacePlanModal from '@/components/subscription/WorkspacePlanModal'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { motion } from 'framer-motion'
import { MoreHorizontal, Mail, ShieldCheck, UserMinus, UserPlus, ExternalLink, MessageCircle, ShieldAlert, X, CheckCircle, MessageSquare, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { cn } from '@/lib/utils/cn'

import type { Workspace, WorkspaceMember, MemberWithUser } from '@/types/workspace.types'
import type {
  MessageWithSender,
  DecryptedMessage,
  DiscussionThread,
  LegalDocument,
  SharedLink,
} from '@/types/message.types'
import type {
  Poll,
  PollOption,
  PollResponse,
  MeetingEvent,
} from '@/types/polls_events.types'



interface WorkspaceClientProps {
  workspace: Workspace
  currentUserId: string
  currentUserRole: WorkspaceMember['role']
  members: MemberWithUser[]
  initialMessages: MessageWithSender[]
  threads: DiscussionThread[]
  sharedLinks: SharedLink[]
  legalDocuments: LegalDocument[]
  initialPolls: Poll[]
  initialPollOptions: Record<string, PollOption[]>
  initialPollResponses: Record<string, PollResponse[]>
  initialEvents: MeetingEvent[]
  initialReactions?: Record<string, any[]>
  unreadCount?: number
  githubUnreadCount?: number
}

export function WorkspaceClient({
  workspace,
  currentUserId,
  currentUserRole,
  members,
  initialMessages,
  threads,
  sharedLinks,
  legalDocuments,
  initialPolls,
  initialPollOptions,
  initialPollResponses,
  initialEvents,
  initialReactions = {},
  unreadCount = 0,
  githubUnreadCount = 0,
}: WorkspaceClientProps) {
  const [currentTab, setCurrentTab] = useState('chat')
  const [teamKey, setTeamKey] = useState<CryptoKey | null>(null)
  const [isDecrypting, setIsDecrypting] = useState(true)
  const [decryptionError, setDecryptionError] = useState<string | null>(null)
  
  // Member Removal State
  const [memberToRemove, setMemberToRemove] = useState<MemberWithUser | null>(null)
  const [removalReason, setRemovalReason] = useState('')
  const [isSubmittingRemoval, setIsSubmittingRemoval] = useState(false)
  const [isSubmittingAdmin, setIsSubmittingAdmin] = useState<string | null>(null)

  // ── Subscription Limits State ────────────────────────────────────────────
  const [subLimits, setSubLimits] = useState<{
    status: string
    can_write_messages: boolean
    show_warning_banner: boolean
    show_blocked_banner: boolean
    show_grace_banner: boolean
    is_effectively_blocked?: boolean
    billing_cycle_end?: string
    payment_mode?: string
    warning_dismissed?: boolean
  } | null>(null)
  
  const [showPlanModal, setShowPlanModal] = useState(false)

  const {
    setActiveWorkspace,
    setMembers,
    setMessages,
    setThreads,
    setSharedLinks,
    setLegalDocs,
    setPolls,
    setPollOptions,
    setPollResponses,
    setEvents,
    setReactions,
    setMessageCursor,
    messages: storeMessages,
  } = useTeamStore()

  const workspaceId = workspace.id
  const router = useRouter()

  // ── Fetch subscription limits ─────────────────────────────────────────────
  useEffect(() => {
    fetch(`/api/payments/workspace/limits?workspace_id=${workspaceId}`, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error('no limits'); return r.json() })
      .then(d => {
        setSubLimits({
          status: d.status,
          can_write_messages: d.features?.can_write_messages ?? true,
          show_warning_banner: d.features?.show_warning_banner ?? false,
          show_blocked_banner: d.features?.show_blocked_banner ?? false,
          show_grace_banner: d.features?.show_grace_banner ?? false,
          is_effectively_blocked: d.features?.is_effectively_blocked ?? false,
          billing_cycle_end: d.billing_cycle_end,
          payment_mode: d.payment_mode,
          warning_dismissed: d.warning_dismissed,
        })
      })
      .catch(() => {}) // fail silently — free/trial workspaces don't have records
  }, [workspaceId])

  // ── Process due event reminders while workspace is open ─────────────────────
  useEffect(() => {
    const processReminders = () => {
      if (document.visibilityState !== 'visible') return
      fetch(`/api/workspaces/${workspaceId}/process-reminders`, { method: 'POST' }).catch(() => {})
    }

    processReminders()
    const interval = setInterval(processReminders, 5 * 60 * 1000)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') processReminders()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [workspaceId])

  // ── 1. Hydrate store with server-prefetched data ────────────────────────────
  // Runs once per workspaceId. Server-fetched props are stable references from
  // the RSC boundary — they never change on the client, so it's safe (and
  // correct) to omit them from the dependency array. Including them caused
  // re-hydration on every render, cascading through TeamChat into useTeamChat.

  useEffect(() => {
    setActiveWorkspace(workspaceId)
    setMembers(workspaceId, members)
    setThreads(workspaceId, threads)
    setSharedLinks(workspaceId, sharedLinks)
    setLegalDocs(workspaceId, legalDocuments)
    setPolls(workspaceId, initialPolls)
    setEvents(workspaceId, initialEvents)

    Object.entries(initialPollOptions).forEach(([pollId, options]) => {
      setPollOptions(pollId, options)
    })
    Object.entries(initialPollResponses).forEach(([pollId, responses]) => {
      setPollResponses(pollId, responses)
    })
    Object.entries(initialReactions).forEach(([msgId, reactionsList]) => {
      setReactions(msgId, reactionsList)
    })

    // Mark workspace as read
    fetch(`/api/workspaces/${workspaceId}/read`, { method: 'PATCH' }).catch(() => {})

    return () => { setActiveWorkspace(null) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId]) // ← intentional: server props are stable; re-run only on workspace change

  // ── 2. Derive key + decrypt messages ────────────────────────────────────────

  useEffect(() => {
    let cancelled = false

    async function deriveAndDecrypt() {
      try {
        setIsDecrypting(true)
        setDecryptionError(null)

        let key = keyCache.getKey(workspaceId)

        if (!key) {
          const salt = await getEncryptionSalt()
          key = await deriveTeamKey(workspaceId, salt)
          keyCache.setKey(workspaceId, key)
        }

        if (cancelled) return
        setTeamKey(key)

        const decrypted: DecryptedMessage[] = await Promise.all(
          initialMessages.map(async (m): Promise<DecryptedMessage> => {
            const isSystem = m.is_system_message === true
            const needsDecryption = m.is_encrypted && !isSystem

            let decryptedContent: string | null

            if (needsDecryption) {
              decryptedContent = await decryptMessage(m.content, key!)
            } else {
              decryptedContent = m.content
            }

            return {
              ...m,
              decryptedContent,
              reply_to: m.reply_to,
            }
          })
        )

        if (cancelled) return
        setMessages(workspaceId, decrypted)

        // ── Initialise scroll-up pagination cursor ─────────────────────────
        // The server fetched the 50 most recent messages. If exactly 50 were
        // returned, older messages likely exist — set the cursor to the oldest
        // message ID so the scroll-up handler knows where to paginate from.
        if (decrypted.length > 0) {
          const oldestId = decrypted[0].id  // array is chronological (oldest first)
          const hasMore = decrypted.length >= 50
          setMessageCursor(workspaceId, hasMore ? oldestId : null, hasMore)
        }

        // ── Decrypt initial polls ──────────────────────────────────────────
        // Server returns encrypted poll text — we must decrypt with the teamKey.
        const decryptedPolls = await Promise.all(
          initialPolls.map(async (poll) => {
            try {
              const decryptedQuestion = await decryptMessage(poll.question, key!)
              return { ...poll, question: decryptedQuestion ?? poll.question }
            } catch {
              return poll // Return as-is if decryption fails (may already be plaintext)
            }
          })
        )
        if (!cancelled) setPolls(workspaceId, decryptedPolls)

        // ── Decrypt initial poll options ───────────────────────────────────
        const decryptedOptionsMap: Record<string, PollOption[]> = {}
        await Promise.all(
          Object.entries(initialPollOptions).map(async ([pollId, opts]) => {
            decryptedOptionsMap[pollId] = await Promise.all(
              opts.map(async (opt) => {
                try {
                  const decryptedText = await decryptMessage(opt.option_text, key!)
                  return { ...opt, option_text: decryptedText ?? opt.option_text }
                } catch {
                  return opt
                }
              })
            )
          })
        )
        if (!cancelled) {
          Object.entries(decryptedOptionsMap).forEach(([pollId, options]) => {
            setPollOptions(pollId, options)
          })
        }

        // ── Decrypt initial events ─────────────────────────────────────────
        const decryptedEvents = await Promise.all(
          initialEvents.map(async (event) => {
            try {
              const decryptedTitle = await decryptMessage(event.title, key!)
              let decryptedDesc = event.description
              if (event.description) {
                decryptedDesc = await decryptMessage(event.description, key!) ?? event.description
              }
              return {
                ...event,
                title: decryptedTitle ?? event.title,
                description: decryptedDesc,
              }
            } catch {
              return event
            }
          })
        )
        if (!cancelled) setEvents(workspaceId, decryptedEvents)

      } catch (err) {
        console.error('[WorkspaceClient] Key derivation / decryption failed:', err)
        if (!cancelled) {
          setDecryptionError(
            'Failed to derive encryption key. Check that the server encryption salt is configured properly.',
          )
        }
      } finally {
        if (!cancelled) setIsDecrypting(false)
      }
    }

    void deriveAndDecrypt()

    return () => {
      cancelled = true
    }
  }, [workspaceId, initialMessages, setMessages, setMessageCursor, initialPolls, initialPollOptions, initialEvents, setPolls, setPollOptions, setEvents])

  // ── 3. Realtime subscriptions ───────────────────────────────────────────────

  const { isConnected: chatConnected, sendTypingIndicator, broadcastMessage } = useWorkspaceSocket({
    workspaceId,
    currentUserId,
    teamKey,
    onDocumentFinalized: (doc) => {
      console.log(`[WorkspaceClient] Document finalized: ${doc.document_name}`)
    },
  })

  const currentMessages = storeMessages[workspaceId] ?? []
  const storeLegalDocsArray = useTeamStore(s => s.legalDocs[workspaceId]) ?? []
  
  // Real-time members from store — fall back to server-fetched members if store is empty
  const storeMembers = useTeamStore(s => s.members[workspaceId])
  const liveMembers: MemberWithUser[] = (storeMembers && storeMembers.length > 0) ? storeMembers : members

  // Real-time typing users for this workspace
  const typingUsers = useTeamStore(s => s.typingUsers[workspaceId]) ?? []

  // ── 4. Eviction Detection ──────────────────────────────────────────────────
  
  useEffect(() => {
    const me = liveMembers.find(m => m.user_id === currentUserId)
    if (me && me.status === 'removed') {
      toast.error('You have been removed from this team.', {
        description: 'The workspace owner has removed your access.',
        duration: Infinity,
      })
      router.push('/dashboard')
    }
  }, [liveMembers, currentUserId, router])

  // ── 5. Member Removal Handler ──────────────────────────────────────────────
  
  async function handleConfirmRemoval() {
    if (!memberToRemove || !removalReason.trim()) return

    try {
      setIsSubmittingRemoval(true)
      const response = await fetch(`/api/workspaces/${workspaceId}/members/${memberToRemove.user_id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: removalReason.trim() })
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.message || 'Failed to remove member')
      }

      toast.success(`${memberToRemove.user?.full_name} has been removed.`)
      setMemberToRemove(null)
      setRemovalReason('')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An unknown error occurred'
      toast.error(message)
    } finally {
      setIsSubmittingRemoval(false)
    }
  }

  async function handleToggleAdmin(member: MemberWithUser) {
    if (currentUserRole !== 'owner') return
    
    const newRole = member.role === 'admin' ? 'member' : 'admin'
    
    try {
      setIsSubmittingAdmin(member.user_id)
      const response = await fetch(`/api/workspaces/${workspaceId}/admin/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          target_user_id: member.user_id, 
          action: newRole === 'admin' ? 'PROMOTE' : 'DEMOTE' 
        })
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.message || `Failed to update role`)
      }

      toast.success(`Successfully ${newRole === 'admin' ? 'promoted' : 'demoted'} ${member.user?.full_name}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'An unknown error occurred')
    } finally {
      setIsSubmittingAdmin(null)
    }
  }
  
  // ── 6. Completion Blocking ───────────────────────────────────────────────
  const isCompleted = workspace.workspace_status === 'completed'
  const isOwner = currentUserRole === 'owner'

  // ── Render ────────────────────────────────────────────────────────────────

  if (isCompleted && !isOwner) {
    return (
      <div className="fixed inset-0 z-[1000] flex flex-col items-center justify-center p-6 bg-[#050505] overflow-hidden">
        {/* Animated Background Elements */}
        <div className="absolute top-[-10%] right-[-10%] w-[40vw] h-[40vw] rounded-full bg-brand-purple opacity-[0.05] blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40vw] h-[40vw] rounded-full bg-status-success opacity-[0.03] blur-[120px] animate-pulse" />

        <div className="relative z-10 w-full max-w-2xl text-center space-y-8">
           <div className="flex flex-col items-center">
             <div className="w-24 h-24 rounded-3xl bg-status-success/10 border border-status-success/20 flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(34,197,94,0.1)]">
               {/* @ts-ignore */}
               <CheckCircle className="w-12 h-12 text-status-success" />
             </div>
             {/* @ts-ignore */}
             <motion.h1 
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               className="font-lexend font-bold text-4xl md:text-5xl text-white tracking-tight"
             >
               Project Completed
             </motion.h1>
             <p className="font-mona text-lg text-white/40 mt-3 max-w-lg mx-auto">
               The workspace for <span className="text-white font-semibold">"{workspace.name}"</span> has been officially marked as complete by the owner.
             </p>
           </div>

           <motion.div 
             initial={{ opacity: 0, scale: 0.95 }}
             animate={{ opacity: 1, scale: 1 }}
             transition={{ delay: 0.2 }}
             className="bg-white/[0.03] border border-white/10 rounded-[28px] p-8 md:p-10 relative overflow-hidden group shadow-2xl"
           >
             <div className="absolute top-0 right-0 p-4">
                {/* @ts-ignore */}
                <MessageSquare className="w-8 h-8 text-white/[0.05]" />
             </div>
             <p className="font-jetbrains text-[10px] text-white/30 uppercase tracking-[0.2em] mb-4">Message from Owner</p>
             <div className="font-mona text-lg md:text-xl text-white leading-relaxed italic">
               "{workspace.complete_message || workspace.completion_message || 'The project has internal goals reached and is now in archival mode. Thank you for your amazing contribution!'}"
             </div>
           </motion.div>

           <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
             <ShinyButton variant="primary" onClick={() => router.push('/active-team')} className="w-full sm:w-auto h-12 px-8">
                View Other Teams
             </ShinyButton>
           </div>
        </div>

        <div className="absolute bottom-12 left-0 right-0 text-center">
           <p className="font-jetbrains text-[10px] text-white/20 uppercase tracking-widest">DEVOCEAN Archive Protocol Activated</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <WorkspaceLayout
        workspace={workspace}
        members={liveMembers}
        threads={threads}
        polls={initialPolls}
        events={initialEvents}
        sharedLinks={sharedLinks}
        currentUserId={currentUserId}
        currentUserRole={currentUserRole}
        activeTab={currentTab}
        onTabChange={setCurrentTab}
        unreadCount={unreadCount}
        githubUnreadCount={githubUnreadCount}
      >
        <WorkspacePlanModal 
          isOpen={showPlanModal}
          onClose={() => setShowPlanModal(false)}
          workspaceId={workspaceId}
        />

        {/* ── Subscription Warning / Blocked Banners ── */}
        {subLimits?.show_blocked_banner && (
          <WorkspaceBlockedBanner
            workspaceId={workspaceId}
            status={subLimits.status}
            userRole={currentUserRole as any}
            onRenew={() => setShowPlanModal(true)}
          />
        )}
        {subLimits?.show_warning_banner && subLimits.billing_cycle_end && (
          <WorkspaceWarningFlicker
            workspaceId={workspaceId}
            billingCycleEnd={subLimits.billing_cycle_end}
            paymentMode={(subLimits.payment_mode as any) || 'manual'}
            userRole={currentUserRole as any}
            onDismiss={async () => {
              await fetch('/api/payments/workspace/warning-dismiss', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ workspace_id: workspaceId })
              })
              setSubLimits(prev => prev ? { ...prev, show_warning_banner: false } : prev)
            }}
            onPayNow={() => {
              setShowPlanModal(true)
            }}
          />
        )}
        {isDecrypting && currentTab === 'chat' && (
          <div className="flex-1 flex items-center justify-center bg-[#000000]">
            <div className="text-center">
              <div className="w-10 h-10 rounded-full border-t-2 border-[#7B2FFF] animate-spin mx-auto mb-4" />
              <p className="font-lexend text-sm text-white/60">Deriving encryption key…</p>
              <p className="font-mona text-[12px] text-white/30 mt-1">
                Decrypting {initialMessages.length} messages with AES-256-GCM
              </p>
            </div>
          </div>
        )}

        {decryptionError && currentTab === 'chat' && (
          <div className="flex-1 flex items-center justify-center px-6 bg-[#000000]">
            <div className="text-center max-w-md">
              <div className="relative w-14 h-14 rounded-full bg-brand-red/10 border border-brand-red/30 flex items-center justify-center mx-auto mb-4">
                <span className="text-brand-red text-2xl">⚠</span>
              </div>
              <p className="font-lexend font-bold text-lg text-white mb-2">Encryption Error</p>
              <p className="font-mona text-sm text-[#A0A0A0]">{decryptionError}</p>
            </div>
          </div>
        )}

        {!isDecrypting && !decryptionError && ['chat', 'threads', 'polls', 'events', 'links'].includes(currentTab) && (
           <TeamChat 
             workspace={workspace}
             currentUserId={currentUserId}
             currentUserRole={currentUserRole}
             members={liveMembers}
             messages={currentMessages}
             threads={threads}
             typingUsers={typingUsers}
             sendTypingIndicator={sendTypingIndicator}
             broadcastMessage={broadcastMessage}
             isConnected={chatConnected}
             isReadOnly={subLimits?.show_blocked_banner || isCompleted || false}
             activeTab={currentTab}
             onTabChange={setCurrentTab}
           />
        )}

        {currentTab === 'reviews' && (
          <CodeReviewsPanel
            workspace={workspace}
            currentUserId={currentUserId}
            members={liveMembers}
            messages={currentMessages}
            isReadOnly={subLimits?.show_blocked_banner || isCompleted || false}
          />
        )}

        {currentTab === 'dashboard' && (
          <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar">
            <ProjectUpdatePanel
              workspace={workspace}
              isAuthority={currentUserRole === 'owner' || currentUserRole === 'admin'}
            />
          </div>
        )}

        {currentTab === 'files' && (
          <FilesPanel 
            messages={currentMessages}
            members={liveMembers}
          />
        )}

        {currentTab === 'github' && (
          <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar relative">
            {subLimits?.show_blocked_banner ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-6">
                  <span className="text-3xl">🔒</span>
                </div>
                <h3 className="font-lexend font-bold text-xl text-white mb-2">Upgrade the team to continue</h3>
                <p className="font-mona text-sm text-white/40 max-w-sm">Your workspace subscription has expired. Renew to access GitHub Activity and all other features.</p>
              </div>
            ) : (
              <GitHubActivityTab 
                workspaceId={workspace.id}
                myRole={currentUserRole}
                currentUserId={currentUserId}
                members={liveMembers.map(m => ({ id: m.user?.id ?? '', full_name: m.user?.full_name ?? '', avatar_url: m.user?.avatar_url ?? undefined }))}
              />
            )}
          </div>
        )}

        {currentTab === 'tasks' && (
          <div className="flex-1 flex flex-col overflow-hidden relative">
            {subLimits?.show_blocked_banner ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-6">
                  <span className="text-3xl">🔒</span>
                </div>
                <h3 className="font-lexend font-bold text-xl text-white mb-2">Upgrade the team to continue</h3>
                <p className="font-mona text-sm text-white/40 max-w-sm">Your workspace subscription has expired. Renew to assign tasks and manage your project board.</p>
              </div>
            ) : (
              <KanbanBoard
                workspaceId={workspace.id}
                currentUserId={currentUserId}
                currentUserRole={currentUserRole}
                teamKey={teamKey}
                isReadOnly={isCompleted}
              />
            )}
          </div>
        )}

        {currentTab === 'suggestions' && (
          <div className="flex-1 flex flex-col overflow-hidden relative">
            <SuggestionBox
              workspaceId={workspace.id}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              members={liveMembers.map(m => ({
                user_id: m.user_id,
                id: m.id,
                user: m.user ? {
                  id: m.user.id,
                  full_name: m.user.full_name || 'Member',
                  avatar_url: m.user.avatar_url || null,
                } : undefined,
              }))}
              isBlocked={subLimits?.show_blocked_banner || isCompleted || false}
            />
          </div>
        )}

        {currentTab === 'milestones' && (
          <div className="flex-1 flex flex-col overflow-hidden relative">
            <MilestoneDashboard
              workspaceId={workspace.id}
              myRole={currentUserRole}
              currentUserId={currentUserId}
              members={liveMembers.map(m => ({
                id: m.user_id,
                full_name: m.user?.full_name ?? '',
                avatar_url: m.user?.avatar_url ?? null
              }))}
            />
          </div>
        )}

        {currentTab === 'team' && (
          <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar p-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="font-lexend font-bold text-[28px] text-white tracking-tight">Team Management</h2>
                <p className="font-mona text-[14px] text-[#A0A0A0]">Manage roles, permissions, and collaboration access.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {liveMembers.map(member => (
                <div key={member.id} className="group relative bg-[#0D0D0D] border border-white/[0.06] rounded-2xl p-6 hover:border-white/20 transition-all duration-300 shadow-xl overflow-hidden">
                  {/* Subtle background glow on hover */}
                  <div className="absolute inset-0 bg-gradient-to-br from-[#7B2FFF]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  
                  <div className="relative flex flex-col sm:flex-row sm:items-center gap-6">
                    <div className="relative shrink-0 group/avatar">
                      {/* Perfect Thin Circle Border */}

                      
                      <div className="relative z-10 w-[64px] h-[64px] rounded-full bg-[#0D0D0D] overflow-hidden flex items-center justify-center p-[1px]">
                        <Avatar 
                          src={member.user?.avatar_url || ''} 
                          fallback={member.user?.full_name?.[0] || '?'} 
                          className="w-full h-full"
                        />
                      </div>
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-status-success rounded-full border-2 border-[#0D0D0D] z-20 shadow-lg" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-lexend font-bold text-[18px] text-white truncate">{member.user?.full_name || 'Loading member...'}</h3>
                        {member.role === 'owner' && (
                          <ShieldCheck className="w-4 h-4 text-brand-amber" />
                        )}
                        {member.role === 'admin' && (
                          <ShieldCheck className="w-4 h-4 text-[#22c55e] drop-shadow-[0_0_8px_rgba(34,197,94,0.8)]" />
                        )}
                      </div>
                      
                      <div className="space-y-2">
                        {/* THE ROLE - Fetching the one filled during collaboration */}
                        <div className="flex items-center gap-2">
                          <p className="font-jetbrains text-[12px] text-brand-purple font-medium uppercase tracking-tight">
                            {member.project_role || (member.role === 'owner' ? 'Workspace Owner' : member.role === 'admin' ? 'Workspace Admin' : 'Team Member')}
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className="bg-white/5 border-white/10 text-[11px] text-white/50 px-2 py-0.5">
                            @{member.user.username}
                          </Badge>
                          <span className="text-white/10 text-xs text-[10px] font-mono">{member.role}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center gap-3 shrink-0">
                      <Link href={member.user ? `/profile/${member.user.id}` : '#'} className="w-full sm:w-auto">
                        <ShinyButton 
                          variant="ghost" 
                          className="w-full h-9 px-4 text-[13px] border border-white/10 text-white/90 hover:border-brand-purple/50 group/btn"
                          disabled={!member.user}
                        >
                          <span className="flex items-center gap-2">
                            View Profile
                            <ExternalLink className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
                          </span>
                        </ShinyButton>
                      </Link>
                      
                      <div className="flex items-center gap-1.5 self-end sm:self-center">

                        {/* Admin Assignment (Owner only) */}
                        {currentUserRole === 'owner' && member.user?.id !== currentUserId && (
                          <button 
                            className={cn(
                              "p-3 rounded-xl transition-all shadow-sm",
                              member.role === 'admin' 
                                ? "bg-[#22c55e]/20 text-[#22c55e] border border-[#22c55e]/30 shadow-[0_0_15px_rgba(34,197,94,0.2)]" 
                                : "bg-white/5 hover:bg-[#22c55e]/10 text-white/40 hover:text-[#22c55e] border border-white/5 hover:border-[#22c55e]/20"
                            )}
                            onClick={() => handleToggleAdmin(member)}
                            disabled={isSubmittingAdmin === member.user_id}
                            title={member.role === 'admin' ? "Revoke Admin Position" : "Assign Admin Position"}
                          >
                            {isSubmittingAdmin === member.user_id ? (
                              <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                              <ShieldCheck className={cn("w-5 h-5", member.role === 'admin' && "fill-[#22c55e]/40 drop-shadow-[0_0_8px_rgba(34,197,94,0.8)]")} />
                            )}
                          </button>
                        )}

                        {/* Member Removal (Owner or Admin) */}
                        {((currentUserRole === 'owner' && member.user?.id !== currentUserId) || 
                          (currentUserRole === 'admin' && member.role === 'member')) && (
                          <button 
                            className="p-3 rounded-xl bg-white/5 hover:bg-[#EF4444]/10 text-[#EF4444]/60 hover:text-[#EF4444] border border-white/5 hover:border-[#EF4444]/20 transition-colors shadow-sm"
                            onClick={() => setMemberToRemove(member)}
                            disabled={!member.user}
                            title="Remove Member"
                          >
                            <UserMinus className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {currentTab === 'legal' && (
          <LegalDocumentsPanel 
            workspaceId={workspaceId}
            currentUserRole={currentUserRole}
            legalDocuments={storeLegalDocsArray}
            termsLocked={workspace.terms_locked}
            members={members}
          />
        )}
      </WorkspaceLayout>

      {/* ── Member Removal Modal ─────────────────────────────────────────── */}
      {memberToRemove && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="w-full max-w-md bg-[#0D0D0D] border border-white/10 rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/20 flex items-center justify-center">
                  <UserMinus className="w-5 h-5 text-[#EF4444]" />
                </div>
                <div>
                  <h3 className="font-lexend font-bold text-white text-lg">Remove Member</h3>
                  <p className="font-mona text-xs text-[#A0A0A0]">Revoke access for this workspace.</p>
                </div>
              </div>
              <button 
                onClick={() => setMemberToRemove(null)}
                className="p-2 rounded-xl hover:bg-white/5 text-white/40 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8">
              <div className="flex items-center gap-4 mb-8 p-4 bg-white/[0.02] border border-white/[0.04] rounded-2xl">
                <Avatar 
                  src={memberToRemove.user?.avatar_url || ''} 
                  fallback={memberToRemove.user?.full_name?.[0] || '?'} 
                  className="w-12 h-12 rounded-full border border-white/10"
                />
                <div>
                  <p className="font-lexend font-bold text-white">{memberToRemove.user?.full_name}</p>
                  <p className="font-mona text-xs text-white/40">@{memberToRemove.user?.username}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="font-mona text-[11px] font-bold text-white/40 uppercase tracking-widest pl-1">
                    Compulsory Removal Reason
                  </label>
                  <textarea
                    value={removalReason}
                    onChange={(e) => setRemovalReason(e.target.value)}
                    placeholder="Provide a clear reason (minimum 5 chars)..."
                    className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-[14px] text-white focus:outline-none focus:ring-1 focus:ring-[#EF4444]/50 focus:border-[#EF4444]/30 min-h-[120px] transition-all resize-none"
                    autoFocus
                  />
                  <p className="text-[10px] text-white/30 pl-1 font-mona italic">
                    This message will be broadcasted to the chat and sent to the removed user.
                  </p>
                </div>

                <div className="flex gap-3 pt-4">
                  <ShinyButton
                    variant="ghost"
                    onClick={() => setMemberToRemove(null)}
                    className="flex-1 h-12 border-white/10 text-white/70 hover:text-white font-mona"
                  >
                    Cancel
                  </ShinyButton>
                  <ShinyButton
                    variant="primary"
                    onClick={handleConfirmRemoval}
                    disabled={isSubmittingRemoval || removalReason.trim().length < 5}
                    className="flex-1 h-12 bg-red-600 hover:bg-red-500 text-white font-bold font-lexend shadow-lg shadow-red-900/20 disabled:bg-white/5 disabled:text-white/20 disabled:shadow-none"
                  >
                    {isSubmittingRemoval ? 'Removing...' : 'Confirm Removal'}
                  </ShinyButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Debug bar (development only) ────────────────────────────────────── */}
      {process.env.NODE_ENV === 'development' && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-black/80 border-t border-white/[0.06] px-4 py-1.5 flex items-center gap-4 font-jetbrains text-[10px] text-white/40">
          <span>WS: {workspaceId.slice(0, 8)}…</span>
          <span>Key: {teamKey ? '✓' : '✗'}</span>
          <span>Sync: {chatConnected ? '🟢' : '🟡'}</span>
          <span>Msgs: {currentMessages.length}</span>
          <span>Role: {currentUserRole}</span>
        </div>
      )}
    </>
  )
}
