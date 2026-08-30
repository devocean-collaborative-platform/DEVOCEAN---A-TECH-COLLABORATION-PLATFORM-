"use client"

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as Popover from '@radix-ui/react-popover'
import * as Dialog from '@radix-ui/react-dialog'
import {
  Paperclip, Smile, AtSign, Send, Lock,
  FileText, Download, Video, Play, X, MoreHorizontal, Settings, Archive, Trash, Edit2, MessageSquare, Share2, Plus,
  ExternalLink, Link2, Github, Film, Hash, Reply, Youtube, Search, Filter,
  BarChart3, CalendarDays, ShieldAlert, Vote, Calendar, MoreVertical, Clock, Copy, RefreshCw, Pin, PinOff,
  Bold, Italic, Strikethrough, List, Code2, LayoutGrid
  , CheckSquare, CircleDot, Sparkles
} from 'lucide-react'
import { ActivityLogModal } from '../workspace/ActivityLogModal'
import { CodeReviewRequestCard } from '../workspace/CodeReviewRequestCard'
import { RichLinkCard } from '../workspace/RichLinkCard'

import { toast } from 'sonner'
import { Avatar } from '@/components/ui/Avatar'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { encryptMessage, decryptMessage } from '@/lib/encryption/crypto'
import * as keyCache from '@/lib/encryption/keyCache'
import { deriveTeamKey } from '@/lib/encryption/keyDerive'
import { getEncryptionSalt } from '@/app/actions/encryption'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import type { Workspace, WorkspaceMember, MemberWithUser } from '@/types/workspace.types'
import { WorkspaceNotificationPanel } from '../workspace/WorkspaceNotificationPanel'
import type { DecryptedMessage, DiscussionThread, SharedLink, TypingUser } from '@/types/message.types'
import { useTeamStore } from '@/store/useTeamStore'
import { useTaskStore } from '@/store/useTaskStore'
import { createClient } from '@/lib/supabase/client'
import { toggleReactionAction, sendMessageAction } from '@/app/actions/chat'
import { useThreadReplies } from '@/lib/realtime/useThreadReplies'
import type { Poll, PollOption, PollResponse, MeetingEvent } from '@/types/polls_events.types'
import { PollCard } from './PollCard'
import { MeetingEventCard } from './MeetingEventCard'
import { CreatePollModal } from './CreatePollModal'
import { CreateEventModal } from './CreateEventModal'

// ─── Extracted utilities & constants ─────────────────────────────────────────
import { classifyUrl } from '@/lib/chat/classifyUrl'
import type { ValidLinkType } from '@/lib/chat/classifyUrl'
import { enqueueOfflineMessage, flushOfflineQueue } from '@/lib/chat/offlineQueue'
import { postMessageApi } from '@/lib/chat/postMessage'
import type { PostMessagePayload } from '@/lib/chat/postMessage'
import { EMOJI_CATEGORIES, EMOJIS_DATA } from '@/constants/emojis'

// --- Text Content Renderer ---
const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)/gi;

const ChatTextContent = ({ text, isImageCaption }: { text: string, isImageCaption?: boolean }) => {
  const [expanded, setExpanded] = useState(false);
  
  if (!text) return null;
  
  const renderText = (content: string) => {
    const parts = content.split(urlRegex);
    return parts.map((part, i) => {
      if (part.match(urlRegex)) {
        let href = part;
        if (part.includes('@') && !part.startsWith('mailto:') && !part.startsWith('http')) {
          href = 'mailto:' + part;
        } else if (!part.startsWith('http') && !part.startsWith('mailto:')) {
          href = 'https://' + part;
        }
        return (
          <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="text-green-500 hover:text-green-400 underline" onClick={(e) => e.stopPropagation()}>
            {part}
          </a>
        );
      }
      return part.split(/(\*\*[^*]+\*\*|_[^_]+_|~~[^~]+~~|`[^`]+`|@[\w.-]+)/g).map((token, tokenIndex) => {
        if (token.startsWith('**')) return <strong key={`${i}-${tokenIndex}`} className="font-bold">{token.slice(2, -2)}</strong>
        if (token.startsWith('_')) return <em key={`${i}-${tokenIndex}`}>{token.slice(1, -1)}</em>
        if (token.startsWith('~~')) return <s key={`${i}-${tokenIndex}`} className="text-white/65">{token.slice(2, -2)}</s>
        if (token.startsWith('`')) {
          const isBlock = token.startsWith('```');
          return <code key={`${i}-${tokenIndex}`} className={`rounded bg-black/30 px-1.5 py-0.5 font-jetbrains text-[0.9em] text-amber-200 break-words ${isBlock ? "block overflow-x-auto p-3 my-2" : "inline-block"}`}>{token.slice(isBlock ? 3 : 1, isBlock ? -3 : -1)}</code>
        }
        if (token.startsWith('@')) return <span key={`${i}-${tokenIndex}`} className="font-medium text-emerald-400">{token}</span>
        return <React.Fragment key={`${i}-${tokenIndex}`}>{token}</React.Fragment>
      });
    });
  };

  return (
    <div className="flex flex-col min-w-0 max-w-full">
      <div className={`${expanded ? 'whitespace-pre-wrap' : 'line-clamp-[8] whitespace-pre-wrap'} break-words word-break max-w-full overflow-x-hidden`}>
        {renderText(text)}
      </div>
      {text.length > 300 && (
        <button onClick={(e) => { e.stopPropagation(); setExpanded(value => !value); }} className="text-[#7B2FFF] hover:text-[#9b66ff] text-[11px] md:text-xs font-semibold self-start mt-1 cursor-pointer">
          {expanded ? 'See less' : 'See more'}
        </button>
      )}
    </div>
  );
};






// ─── Props ──────────────────────────────────────────────────────────────────

interface TeamChatProps {
  workspace: Workspace
  currentUserId: string
  currentUserRole?: WorkspaceMember['role']
  members: MemberWithUser[]
  messages: DecryptedMessage[]
  threads: DiscussionThread[]
  typingUsers?: TypingUser[]
  sendTypingIndicator?: (payload: { name: string; avatar_url?: string | null; is_typing?: boolean }) => void
  broadcastMessage?: (message: any) => void
  /** Whether the Supabase Realtime channel is currently SUBSCRIBED */
  isConnected?: boolean
  isReadOnly?: boolean
  activeTab?: string
  onTabChange?: (tab: string) => void
}

// ─── Link icon helper ────────────────────────────────────────────────────────

function LinkIcon({ type, url }: { type: string | null; url?: string }) {
  let activeType = type
  if ((!activeType || activeType === 'generic') && url) {
    activeType = classifyUrl(url)
  }

  if (!activeType) return <Link2 className="w-4 h-4 text-white/40" />
  const t = activeType.toLowerCase()
  if (t.startsWith('github')) return <Github className="w-4 h-4 text-white/70" />
  if (t === 'youtube') return <Youtube className="w-4 h-4 text-[#FF0000]" />
  if (['zoom', 'meet', 'teams', 'whereby', 'meeting'].includes(t)) return <Video className="w-4 h-4 text-[#2D8CFF]" />
  if (t === 'loom') return <Film className="w-4 h-4 text-[#625df5]" />
  if (t === 'figma') return <span className="text-[#F24E1E] font-bold text-sm">F</span>
  return <Link2 className="w-4 h-4 text-white/40" />
}

// ─── Date Formatting ───────────────────────────────────────────────────────

function formatChatHeaderDate(dateStr: string) {
  const date = new Date(dateStr)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  if (date.toDateString() === today.toDateString()) {
    return 'TODAY'
  } else if (date.toDateString() === yesterday.toDateString()) {
    return 'YESTERDAY'
  } else {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).toUpperCase()
  }
}

// ─── Component ──────────────────────────────────────────────────────────────

export function TeamChat({
  workspace,
  currentUserId,
  currentUserRole,
  members,
  messages,
  threads,
  typingUsers = [],
  sendTypingIndicator,
  broadcastMessage,
  isConnected = true,
  isReadOnly = false,
  activeTab = 'chat',
  onTabChange
}: TeamChatProps) {
  const isOwner = currentUserRole === 'owner'
  const isAdmin = currentUserRole === 'admin'
  const canManageEventsAndPolls = isOwner || isAdmin
  const router = useRouter()
  const workspaceId = workspace.id
  const onlineUsers = useTeamStore(state => state.onlineUsers[workspace.id]) || []
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [lightboxImg, setLightboxImg] = useState<string | null>(null)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isNewThreadOpen, setIsNewThreadOpen] = useState(false)
  const [newThreadTitle, setNewThreadTitle] = useState('')
  const [newThreadBody, setNewThreadBody] = useState('')
  const [newThreadTags, setNewThreadTags] = useState('')
  const [isCreatingThread, setIsCreatingThread] = useState(false)
  const [isArchiving, setIsArchiving] = useState(false)
  const [isActivityLogOpen, setIsActivityLogOpen] = useState(false)
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editInputText, setEditInputText] = useState('')
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [replyingToMessage, setReplyingToMessage] = useState<DecryptedMessage | null>(null)
  const [mobileReactionMsgId, setMobileReactionMsgId] = useState<string | null>(null)
  const [expandedEmojisMsgId, setExpandedEmojisMsgId] = useState<string | null>(null)
  const [mobileMenuPosition, setMobileMenuPosition] = useState<'above' | 'below'>('above')
  const [messageToDelete, setMessageToDelete] = useState<string | null>(null)
  const [attachedFile, setAttachedFile] = useState<File | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const chatScrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isLoadingOlder, setIsLoadingOlder] = useState(false)
  const [showScrollToBottom, setShowScrollToBottom] = useState(false)
  const [emojiSearch, setEmojiSearch] = useState('')
  const [activeEmojiTab, setActiveEmojiTab] = useState<string>('all')
  const [activePinIndex, setActivePinIndex] = useState(0)
  const chatInputRef = useRef<HTMLTextAreaElement>(null)
  const typingDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTypingSentRef = useRef(0)
  // Track whether the last store update was a prepend (older messages load)
  // so we don't auto-scroll to bottom when prepending.
  const isPrependRef = useRef(false)

  // Pre-warm encryption key for instant sends
  useEffect(() => {
    let cancelled = false
    async function warmupKey() {
      if (keyCache.getKey(workspaceId)) {
        setTeamKey(keyCache.getKey(workspaceId)!)
        return
      }
      try {
        const salt = await getEncryptionSalt()
        const key = await deriveTeamKey(workspaceId, salt)
        if (!cancelled) {
          keyCache.setKey(workspaceId, key)
          setTeamKey(key)
        }
      } catch {
        // key will be derived on first send as fallback
      }
    }
    void warmupKey()
    return () => { cancelled = true }
  }, [workspaceId])

  const emitTyping = useCallback((isTyping: boolean) => {
    if (!sendTypingIndicator) return
    const me = members?.find(m => m.user_id === currentUserId)
    sendTypingIndicator({
      name: me?.user?.full_name || 'Someone',
      avatar_url: me?.user?.avatar_url ?? null,
      is_typing: isTyping,
    })
  }, [sendTypingIndicator, members, currentUserId])

  const handleInputChange = useCallback((value: string) => {
    setInputText(value)
    if (!sendTypingIndicator) return

    if (!value.trim()) {
      if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current)
      emitTyping(false)
      return
    }

    const now = Date.now()
    if (now - lastTypingSentRef.current > 400) {
      lastTypingSentRef.current = now
      emitTyping(true)
    } else if (!typingDebounceRef.current) {
      typingDebounceRef.current = setTimeout(() => {
        typingDebounceRef.current = null
        lastTypingSentRef.current = Date.now()
        emitTyping(true)
      }, 400)
    }
  }, [sendTypingIndicator, emitTyping])

  const visibleTypingUsers = useMemo(
    () => typingUsers.filter(u => u.user_id !== currentUserId),
    [typingUsers, currentUserId]
  )

  // --- Threads & Links State ---
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null)
  const [threadFilter, setThreadFilter] = useState<'all' | 'open' | 'in_discussion' | 'converted_to_task' | 'resolved'>('all')
  const [threadSearch, setThreadSearch] = useState('')
  const [threadView, setThreadView] = useState<'list' | 'grid'>('list')
  const searchParams = useSearchParams()
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({})
  const [threadMessage, setThreadMessage] = useState('')
  const [threadIsSending, setThreadIsSending] = useState(false)
  const [threadBodyExpanded, setThreadBodyExpanded] = useState(false)
  const [decisionExpanded, setDecisionExpanded] = useState(false)

  useEffect(() => {
    const linkedThreadId = searchParams.get('thread')
    if (linkedThreadId) {
      setSelectedThreadId(linkedThreadId)
      onTabChange?.('threads')
    }
  }, [searchParams, onTabChange])

  const [isShareLinkOpen, setIsShareLinkOpen] = useState(false)
  const [shareLinkUrl, setShareLinkUrl] = useState('')
  const [shareLinkDescription, setShareLinkDescription] = useState('')
  const [isSharingLink, setIsSharingLink] = useState(false)
  const [shareLinkType, setShareLinkType] = useState<ValidLinkType>('generic')

  const [isCreatePollOpen, setIsCreatePollOpen] = useState(false)
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false)
  // teamKey is derived by WorkspaceClient and cached — we just read from cache here.
  // Do NOT call useTeamChat or deriveTeamKey again here (causes duplicate channel teardown).
  const [teamKey, setTeamKey] = useState<CryptoKey | null>(() => keyCache.getKey(workspaceId) ?? null)

  useEffect(() => {
    const cached = keyCache.getKey(workspaceId)
    if (cached) setTeamKey(cached)
  }, [workspaceId])

  const filteredEmojis = useMemo(() =>
    EMOJIS_DATA.filter(emoji => {
      const matchesSearch = emojiSearch
        ? emoji.name.toLowerCase().includes(emojiSearch.toLowerCase())
        : true
      const matchesCategory = activeEmojiTab === 'all' ? true : emoji.category === activeEmojiTab
      return matchesSearch && matchesCategory
    }),
    [emojiSearch, activeEmojiTab]
  )

  const {
    messages: storeMessages,
    deleteMessage: deleteFromStore,
    updateMessage: updateInStore,
    sharedLinks: storeLinks,
    threads: storeThreads,
    threadReplies,
    appendThreads,
    updateThread,
    polls: storePolls,
    pollOptions,
    pollResponses,
    events: storeEvents,
    reactions: storeReactions,
    prependMessages,
    setMessageCursor,
    messageCursors,
  } = useTeamStore()

  // Messages come from the store (hydrated by WorkspaceClient) — fall back to props only if store is empty
  const currentMessages = storeMessages[workspaceId] ?? messages

  const repliesByParent = useMemo(() =>
    currentMessages.filter((m: any) => m.reply_to_id).reduce((acc: any, m: any) => {
      const pid = m.reply_to_id
      if (!acc[pid]) acc[pid] = []
      acc[pid].push(m)
      return acc
    }, {} as Record<string, any[]>),
    [currentMessages]
  )

  // --- Realtime Hooks (thread replies + polls) ---
  // NOTE: useTeamChat is intentionally NOT called here.
  // WorkspaceClient.tsx owns the single Supabase channel for this workspace.
  // Calling it again here would create a duplicate channel with the same name,
  // causing both subscriptions to tear each other down in a loop.
  useThreadReplies({ threadId: selectedThreadId })

  useEffect(() => {
    if (!selectedThreadId) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [selectedThreadId])
  // --- User Role is derived from props (currentUserRole) ---

  const rawSharedLinks: SharedLink[] = storeLinks[workspaceId] ?? []
  const currentSharedLinks = useMemo(() =>
    rawSharedLinks.filter(link => {
      if (!searchQuery) return true
      const q = searchQuery.toLowerCase()
      return link.url.toLowerCase().includes(q) ||
        (link.title?.toLowerCase().includes(q)) ||
        (link.description?.toLowerCase().includes(q))
    }),
    [rawSharedLinks, searchQuery]
  )

  const rawThreads: DiscussionThread[] = (storeThreads[workspaceId] ?? threads)
  const currentThreads = useMemo(() =>
    rawThreads.filter(t => {
      if (!searchQuery) return true
      const q = searchQuery.toLowerCase()
      return t.title.toLowerCase().includes(q) || (t.body?.toLowerCase().includes(q))
    }),
    [rawThreads, searchQuery]
  )

  const visibleThreads = useMemo(() => currentThreads.filter(thread => {
    const status = thread.workflow_status || (thread.is_resolved ? 'resolved' : 'open')
    const matchesFilter = threadFilter === 'all' || status === threadFilter
    const haystack = `${thread.title} ${thread.body || ''} ${(thread.tags || []).join(' ')}`.toLowerCase()
    return matchesFilter && haystack.includes(threadSearch.toLowerCase())
  }), [currentThreads, threadFilter, threadSearch])

  const currentPolls = storePolls[workspaceId] ?? []
  const currentEvents = storeEvents[workspaceId] ?? []

  const pinnedThread = currentThreads.find(t => !t.is_resolved)

  // ── Initial mount: always jump to the bottom instantly (no animation)
  // This guarantees that on first load / page refresh the user sees the
  // most-recent message rather than the top of the 50-message batch.
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'instant' as any })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // runs once on mount

  // Scroll to bottom — but NOT when we just prepended older messages
  useEffect(() => {
    if (activeTab === 'chat' && !isPrependRef.current) {
      // Use 'instant' the first render after messages hydrate, smooth for new messages
      const behavior = currentMessages.length <= 50 ? ('instant' as any) : 'smooth'
      messagesEndRef.current?.scrollIntoView({ behavior })
    }
    isPrependRef.current = false
  }, [currentMessages, activeTab])

  // Flush offline queue when returning online
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const handleOnline = () => flushOfflineQueue(postMessageApi)
      window.addEventListener('online', handleOnline)
      return () => window.removeEventListener('online', handleOnline)
    }
  }, [])

  // ── Load older messages on scroll-up ─────────────────────────────────────
  const loadOlderMessages = useCallback(async () => {
    const cursor = messageCursors[workspaceId]
    if (!cursor?.hasMore || !cursor?.nextCursor || isLoadingOlder) return

    setIsLoadingOlder(true)
    const scrollEl = chatScrollRef.current
    const prevScrollHeight = scrollEl?.scrollHeight ?? 0

    try {
      let key = keyCache.getKey(workspaceId)
      if (!key) {
        const salt = await getEncryptionSalt()
        key = await deriveTeamKey(workspaceId, salt)
        keyCache.setKey(workspaceId, key)
      }

      const res = await fetch(`/api/messages/${workspaceId}?limit=50&before=${cursor.nextCursor}`)
      if (!res.ok) throw new Error('Failed to load older messages')
      const data = await res.json()

      const older: any[] = await Promise.all(
        (data.messages ?? []).map(async (m: any) => {
          const isSystem = m.is_system_message === true
          let decryptedContent = m.content
          if (m.is_encrypted && !isSystem) {
            try { decryptedContent = await decryptMessage(m.content, key!) } catch {}
          }
          let rawUsers = m.users ?? m.sender ?? null
          let sender = Array.isArray(rawUsers) ? rawUsers[0] : rawUsers
          if (!sender || !sender.full_name) {
            const storeMembers = useTeamStore.getState().members[workspaceId] || []
            const found = storeMembers.find(mem => mem.user_id === m.sender_id)
            sender = found
              ? { id: m.sender_id, full_name: found.user?.full_name || 'Unknown', avatar_url: found.user?.avatar_url || null }
              : { id: m.sender_id, full_name: 'Unknown', avatar_url: null }
          }
          let reply_to = m.reply_to ?? null
          if (reply_to) {
            let replyRaw = reply_to.users ?? reply_to.sender ?? null
            let replySender = Array.isArray(replyRaw) ? replyRaw[0] : replyRaw
            if (!replySender?.full_name) {
              const storeMembers = useTeamStore.getState().members[workspaceId] || []
              const found = storeMembers.find(mem => mem.user_id === reply_to.sender_id)
              replySender = found
                ? { id: reply_to.sender_id, full_name: found.user?.full_name || 'Unknown', avatar_url: found.user?.avatar_url || null }
                : { id: reply_to.sender_id, full_name: 'Unknown', avatar_url: null }
            }
            let replyDecrypted = reply_to.content
            if (reply_to.is_encrypted && !isSystem && key) {
              try { replyDecrypted = await decryptMessage(reply_to.content, key) } catch {}
            }
            reply_to = { ...reply_to, sender: replySender, decryptedContent: replyDecrypted }
          }
          return { ...m, sender, decryptedContent, reply_to }
        })
      )

      // Mark as prepend so the scroll-to-bottom effect is suppressed
      isPrependRef.current = true
      prependMessages(workspaceId, older)
      setMessageCursor(workspaceId, data.pagination.next_cursor, data.pagination.has_more)

      // Restore scroll position so the user stays at the same visual spot
      requestAnimationFrame(() => {
        if (scrollEl) {
          scrollEl.scrollTop = scrollEl.scrollHeight - prevScrollHeight
        }
      })
    } catch (err) {
      console.error('[TeamChat] loadOlderMessages error:', err)
    } finally {
      setIsLoadingOlder(false)
    }
  }, [workspaceId, messageCursors, isLoadingOlder, prependMessages, setMessageCursor])

  const handleChatScroll = useCallback(() => {
    const el = chatScrollRef.current
    if (!el) return
    // Trigger load when user scrolls within 80px of the top
    if (el.scrollTop < 80) {
      loadOlderMessages()
    }
    // Show/hide scroll-to-bottom button
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    setShowScrollToBottom(distanceFromBottom > 200)
  }, [loadOlderMessages])

  // ── Handlers ──────────────────────────────────────────────────────────────

  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const res = await fetch(`/api/messages/${workspaceId}?limit=50`);
      if (!res.ok) throw new Error('Failed to fetch messages');
      const data = await res.json();
      
      let key = keyCache.getKey(workspaceId);
      if (!key) {
        const salt = await getEncryptionSalt()
        key = await deriveTeamKey(workspaceId, salt);
        keyCache.setKey(workspaceId, key);
      }
      
      const decrypted = await Promise.all(
        data.messages.map(async (m: any) => {
          const isSystem = m.is_system_message === true;
          const needsDecryption = m.is_encrypted && !isSystem;
          let decryptedContent = m.content;
          if (needsDecryption) {
            try {
              decryptedContent = await decryptMessage(m.content, key!);
            } catch (e) {
              console.warn("Could not decrypt message", m.id);
            }
          }

          // ⚠️ FIX: The API returns sender info as `users` (Supabase join alias).
          // Depending on Supabase version/schema, it might be an object or an array.
          let rawUsers = m.users ?? m.sender ?? null;
          let sender = Array.isArray(rawUsers) ? rawUsers[0] : rawUsers;

          // Ultimate fallback: Look up sender in the team store members list
          if (!sender || !sender.full_name) {
            const members = useTeamStore.getState().members[workspaceId] || [];
            const senderMember = members.find(mem => mem.user_id === m.sender_id);
            if (senderMember) {
              sender = {
                id: m.sender_id,
                full_name: senderMember.user?.full_name || 'Unknown',
                avatar_url: senderMember.user?.avatar_url || null,
              };
            } else {
              sender = { id: m.sender_id, full_name: 'Unknown', avatar_url: null };
            }
          }

          // Also decrypt the reply_to message content if it's encrypted
          let reply_to = m.reply_to ?? null;
          if (reply_to) {
            let replyRawUsers = reply_to.users ?? reply_to.sender ?? null;
            let replySender = Array.isArray(replyRawUsers) ? replyRawUsers[0] : replyRawUsers;
            
            if (!replySender || !replySender.full_name) {
              const members = useTeamStore.getState().members[workspaceId] || [];
              const senderMember = members.find(mem => mem.user_id === reply_to.sender_id);
              if (senderMember) {
                replySender = {
                  id: reply_to.sender_id,
                  full_name: senderMember.user?.full_name || 'Unknown',
                  avatar_url: senderMember.user?.avatar_url || null,
                };
              } else {
                replySender = { id: reply_to.sender_id, full_name: 'Unknown', avatar_url: null };
              }
            }

            let replyDecrypted = reply_to.content;
            if (reply_to.is_encrypted && !isSystem && key) {
              try { replyDecrypted = await decryptMessage(reply_to.content, key); } catch {}
            }
            reply_to = { ...reply_to, sender: replySender, decryptedContent: replyDecrypted };
          }

          return { ...m, sender, decryptedContent, reply_to };
        })
      );
      
      useTeamStore.getState().setMessages(workspaceId, decrypted);
      // Store the cursor so scroll-up pagination works after a refresh
      setMessageCursor(workspaceId, data.pagination?.next_cursor ?? null, data.pagination?.has_more ?? false)

      // ── Hard-refresh polls, poll votes, and events via Supabase ──────────
      try {
        const supabase = createClient();

        // 1. Fetch all polls for this workspace
        const { data: pollsRaw } = await supabase
          .from('polls')
          .select('*')
          .eq('workspace_id', workspaceId)
          .order('created_at', { ascending: false });

        const freshPolls = pollsRaw ?? [];

        if (freshPolls.length > 0) {
          // Decrypt poll questions
          const decryptedPolls = await Promise.all(
            freshPolls.map(async (p: any) => {
              if (key && p.question) {
                try {
                  const dq = await decryptMessage(p.question, key!);
                  return { ...p, question: dq || p.question };
                } catch { return p; }
              }
              return p;
            })
          );
          useTeamStore.getState().setPolls(workspaceId, decryptedPolls as any[]);

          // 2. Fetch poll options for all polls
          const pollIds = freshPolls.map((p: any) => p.id);
          const { data: optionsRaw } = await supabase
            .from('poll_options')
            .select('*')
            .in('poll_id', pollIds);

          if (optionsRaw) {
            // Decrypt option texts and group by poll
            const grouped: Record<string, any[]> = {};
            await Promise.all(
              optionsRaw.map(async (opt: any) => {
                let optionText = opt.option_text;
                if (key && optionText) {
                  try { optionText = (await decryptMessage(optionText, key!)) || optionText; } catch {}
                }
                const decryptedOpt = { ...opt, option_text: optionText };
                if (!grouped[opt.poll_id]) grouped[opt.poll_id] = [];
                grouped[opt.poll_id].push(decryptedOpt);
              })
            );
            Object.entries(grouped).forEach(([pollId, opts]) => {
              useTeamStore.getState().setPollOptions(pollId, opts);
            });
          }

          // 3. Fetch poll responses (votes) for all polls — this is the key fix
          //    so that votes cast by other members appear without a page reload
          const { data: responsesRaw } = await supabase
            .from('poll_responses')
            .select('*')
            .in('poll_id', pollIds);

          if (responsesRaw) {
            const groupedResponses: Record<string, any[]> = {};
            responsesRaw.forEach((r: any) => {
              if (!groupedResponses[r.poll_id]) groupedResponses[r.poll_id] = [];
              groupedResponses[r.poll_id].push(r);
            });
            // Set responses for all polls (including ones that now have 0 votes)
            pollIds.forEach((pollId: string) => {
              useTeamStore.getState().setPollResponses(pollId, groupedResponses[pollId] ?? []);
            });
          }
        }

        // 4. Fetch meeting events
        const { data: eventsRaw } = await supabase
          .from('meeting_events')
          .select('*')
          .eq('workspace_id', workspaceId)
          .order('starts_at', { ascending: true });

        if (eventsRaw && eventsRaw.length > 0) {
          const decryptedEvents = await Promise.all(
            eventsRaw.map(async (ev: any) => {
              let title = ev.title;
              let description = ev.description;
              if (key) {
                try { title = (await decryptMessage(ev.title, key!)) || ev.title; } catch {}
                if (ev.description) {
                  try { description = (await decryptMessage(ev.description, key!)) || ev.description; } catch {}
                }
              }
              return { ...ev, title, description };
            })
          );
          useTeamStore.getState().setEvents(workspaceId, decryptedEvents as any[]);
        }
      } catch (pollEventErr) {
        console.warn('[handleRefresh] Failed to refresh polls/events:', pollEventErr);
        // Non-fatal — message refresh already succeeded above
      }

      toast.success('Chat refreshed');

      // If the realtime channel is disconnected, trigger a Next.js router refresh
      // so that WorkspaceClient re-establishes the Supabase channel from scratch.
      if (!isConnected) {
        router.refresh()
      }
    } catch (err) {
      toast.error('Failed to refresh chat');
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, workspaceId, isConnected, router]);

  const handleCopyMessage = useCallback((msg: DecryptedMessage) => {
    const textToCopy = msg.is_encrypted && !msg.decryptedContent ? '🔒 Encrypted Message' : (msg.decryptedContent || msg.content);
    navigator.clipboard.writeText(textToCopy)
      .then(() => toast.success('Message copied to clipboard'))
      .catch(() => toast.error('Failed to copy message'));
  }, [])

  // ── Send message ──────────────────────────────────────────────────────────

  const handleSend = async () => {
    const rawText = inputText.trim()
    if (!rawText && !attachedFile) return
    if (isSending) return

    const currentFile = attachedFile
    const currentReply = replyingToMessage

    // 1. Optimistic Setup
    const messageId = crypto.randomUUID()
    setIsSending(true)
    setInputText('')
    setAttachedFile(null)
    setReplyingToMessage(null)

    if (currentFile) {
      // Send file asynchronously with text content if present
      uploadAndSendFile(currentFile, currentReply, rawText).catch(console.error)
      
      // If we sent text with the file, we're done. No need to send a separate text message.
      if (rawText) {
        setIsSending(false)
        return
      }
    }

    if (!rawText) {
      setIsSending(false)
      return
    }

    try {
      // 2. Encryption Key
      let key = keyCache.getKey(workspaceId)
      if (!key) {
        const salt = await getEncryptionSalt()
        key = await deriveTeamKey(workspaceId, salt)
        keyCache.setKey(workspaceId, key)
      }

      // 3. Link Detection
      const urlMatch = rawText.match(/(https?:\/\/[^\s]+)/)
      let linkUrl: string | undefined = undefined
      let linkType: ValidLinkType | undefined = undefined
      if (urlMatch) {
        linkUrl = urlMatch[0]
        if (linkUrl && !/^https?:\/\//i.test(linkUrl)) {
          linkUrl = 'https://' + linkUrl
        }
        linkType = classifyUrl(linkUrl)
      }

      // 4. Encrypt
      const encryptedBase64 = await encryptMessage(rawText, key)

      // 5. Optimistic Push & Instant Broadcast
      const message_type = linkUrl ? 'link' : 'text';
      const me = members?.find(m => m.user_id === currentUserId)
      const optimisticMsg = {
        id: messageId,
        workspace_id: workspaceId,
        sender_id: currentUserId,
        content: encryptedBase64,
        decryptedContent: rawText,
        is_encrypted: true,
        message_type,
        link_url: linkUrl,
        link_type: linkType,
        created_at: new Date().toISOString(),
        // ── Reply support: include reply metadata so repliesByParent updates instantly ──
        reply_to_id: currentReply?.id ?? null,
        reply_to: currentReply ? {
          id: currentReply.id,
          sender_id: currentReply.sender_id,
          content: currentReply.content,
          decryptedContent: currentReply.decryptedContent,
          is_encrypted: currentReply.is_encrypted,
          sender: currentReply.sender,
        } : null,
        sender: {
          id: currentUserId,
          full_name: me?.user?.full_name || 'You',
          avatar_url: me?.user?.avatar_url ?? null
        }
      } as any;

      useTeamStore.getState().appendMessage(workspaceId, optimisticMsg)
      
      if (broadcastMessage) {
        broadcastMessage(optimisticMsg)
      }

      emitTyping(false)
      
      // FREE UI INSTANTLY FOR "WHATSAPP-LIKE" SPEED
      setIsSending(false)

      // 6. Robust Server Action (Background Fire-and-Forget)
      postMessageApi({
        id: messageId,
        workspace_id: workspaceId,
        content: encryptedBase64,
        link_url: linkUrl,
        link_type: linkType,
        reply_to_id: currentReply?.id,
        message_type
      }).then(result => {
        if (!result.message_id) {
          throw new Error('The server rejected your message.')
        }

        // Swap optimistic temp UUID → real server ID so the incoming realtime
        // postgres_changes event deduplicates instead of adding a second copy.
        useTeamStore.getState().replaceMessageId(workspaceId, messageId, result.message_id)
        
        if (linkUrl) {
          useTeamStore.getState().addSharedLink(workspaceId, {
            id: `temp-link-${Date.now()}`,
            workspace_id: workspaceId,
            shared_by: currentUserId,
            message_id: result.message_id,
            url: linkUrl,
            title: null,
            link_type: linkType || 'generic',
            created_at: new Date().toISOString()
          } as any)
        }

      }).catch(err => {
        console.error("[TeamChat] background send error:", err)
        toast.error(err.message || "Failed to send message. Please try again.")
        // Restore text if the user hasn't typed anything new
        if (!useTeamStore.getState().messages[workspaceId]?.find(m => m.id === messageId)) return;
        setInputText(prev => prev || rawText)
        setAttachedFile(currentFile)
        setReplyingToMessage(currentReply)
        const currentMsgs = useTeamStore.getState().messages[workspaceId] || []
        useTeamStore.getState().setMessages(workspaceId, currentMsgs.filter(m => m.id !== messageId))
      })

    } catch (err: any) {
      console.error("[TeamChat] encryption/setup error:", err)
      toast.error(err.message || "Failed to process message.")
      setInputText(rawText)
      setAttachedFile(currentFile)
      setReplyingToMessage(currentReply)
      setIsSending(false)
    }
  }


  // ── Edit / Delete Message ────────────────────────────────────────────────

  const confirmDeleteMessage = async (messageId: string) => {
    setMessageToDelete(null)

    // ── Optimistic: remove from UI instantly ────────────────────────────────
    // Snapshot the message so we can restore it if the server call fails.
    const snapshot = (useTeamStore.getState().messages[workspaceId] || [])
      .find(m => m.id === messageId)
    deleteFromStore(workspaceId, messageId)

    try {
      const res = await fetch(`/api/messages/${workspaceId}/${messageId}`, {
        method: 'DELETE'
      })

      if (res.status === 404) {
        // Already gone — optimistic delete was correct
        return
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.message || 'Failed to delete')
      }

      // The Socket.IO server relays this to every other member immediately.
      broadcastMessage?.({
        _event_name: 'workspace:message_deleted',
        workspace_id: workspaceId,
        messageId,
      })

      toast.success('Message deleted')
    } catch (err: any) {
      console.error('[TeamChat] delete error:', err)
      // Restore the message if deletion failed
      if (snapshot) {
        useTeamStore.getState().appendMessage(workspaceId, snapshot)
      }
      toast.error(err.message || 'Failed to delete message')
    }
  }

  const handleDeleteMessage = useCallback((messageId: string) => {
    setMessageToDelete(messageId)
  }, [])

  const handleToggleReaction = useCallback(async (msgId: string, emoji: string) => {
    const store = useTeamStore.getState();
    const currentReactions = store.reactions[msgId] || [];
    const existing = currentReactions.find(r => r.emoji === emoji && r.user_id === currentUserId);

    if (existing) {
      // ── Optimistic remove ──────────────────────────────────────────────
      store.removeReaction(msgId, existing.id);
      try {
        const result = await toggleReactionAction(msgId, emoji);
        if (!result.success) throw new Error(result.error || 'Failed to remove reaction');
        if (result.event && result.workspaceId) {
          broadcastMessage?.({
            _event_name: 'workspace:reaction',
            workspace_id: result.workspaceId,
            ...result.event,
          });
        }
      } catch (err) {
        console.error('Failed to remove reaction', err);
        // Revert: add it back
        store.addReaction(msgId, existing);
      }
    } else {
      // ── Optimistic add ─────────────────────────────────────────────────
      const tempReaction = {
        id: `temp-${Date.now()}`,
        message_id: msgId,
        user_id: currentUserId,
        emoji: emoji,
        created_at: new Date().toISOString()
      };
      store.addReaction(msgId, tempReaction as any);
      try {
        const result = await toggleReactionAction(msgId, emoji);
        if (!result.success) throw new Error(result.error || 'Failed to add reaction');

        // Replace the optimistic entry with the database-confirmed reaction
        // before relaying it to other active workspace members.
        if (result.event?.action === 'added' && result.event.reaction) {
          store.removeReaction(msgId, tempReaction.id);
          store.addReaction(msgId, result.event.reaction);
        }
        if (result.event && result.workspaceId) {
          broadcastMessage?.({
            _event_name: 'workspace:reaction',
            workspace_id: result.workspaceId,
            ...result.event,
          });
        }
      } catch (err) {
        console.error('Failed to add reaction', err);
        // Revert: remove the temp reaction
        store.removeReaction(msgId, tempReaction.id);
      }
    }
  }, [broadcastMessage, currentUserId]);

  const handleStartEdit = (msg: DecryptedMessage) => {
    setEditingMessageId(msg.id)
    setEditInputText(msg.is_encrypted && !msg.decryptedContent ? '' : (msg.decryptedContent || msg.content))
  }

  
  const handleTogglePin = async (msg: DecryptedMessage) => {
    const isPinned = !msg.is_pinned;
    try {
      useTeamStore.getState().updateMessage(workspaceId, msg.id, { is_pinned: isPinned, pinned_by: isPinned ? currentUserId : null });
      const res = await fetch(`/api/messages/${workspaceId}/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId: msg.id, isPinned })
      });
      if (!res.ok) {
        throw new Error('Failed to pin message');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to update pin status');
      useTeamStore.getState().updateMessage(workspaceId, msg.id, { is_pinned: msg.is_pinned, pinned_by: msg.pinned_by });
    }
  };

  const handleCancelEdit = () => {
    setEditingMessageId(null)
    setEditInputText('')
  }

  const handleSaveEdit = async (msgId: string) => {
    if (!editInputText.trim() || isSavingEdit) return
    setIsSavingEdit(true)

    const newText = editInputText.trim()

    try {
      let key = keyCache.getKey(workspaceId)
      if (!key) {
        const salt = await getEncryptionSalt()
        key = await deriveTeamKey(workspaceId, salt)
        keyCache.setKey(workspaceId, key)
      }

      const newEncrypted = await encryptMessage(newText, key)

      // ── Optimistic: update UI immediately ─────────────────────────────────
      const snapshot = (useTeamStore.getState().messages[workspaceId] || [])
        .find(m => m.id === msgId)
      useTeamStore.getState().updateMessage(workspaceId, msgId, {
        content: newEncrypted,
        decryptedContent: newText,
        is_edited: true
      })
      setEditingMessageId(null)

      const res = await fetch(`/api/messages/${workspaceId}/${msgId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newEncrypted })
      })

      if (res.status === 404) {
        // Message is gone from server, remove from local store instead of updating
        useTeamStore.getState().deleteMessage(workspaceId, msgId)
        toast.info('Message no longer exists.')
        return
      }

      if (!res.ok) throw new Error('Failed to edit')

      // Use the Socket.IO event and complete validated payload, not the old
      // Supabase broadcast event name.
      broadcastMessage?.({
        _event_name: 'workspace:message_edited',
        id: msgId,
        workspace_id: workspaceId,
        content: newEncrypted,
        is_edited: true,
      })

      toast.success('Message updated')
    } catch (err) {
      // Restore original content on failure
      const snapshot = (useTeamStore.getState().messages[workspaceId] || [])
        .find(m => m.id === msgId)
      if (snapshot) {
        // We already patched, so restore from the captured original isn't available here.
        // Just show the error; the realtime UPDATE event will re-sync correctly.
      }
      toast.error('Failed to update message')
      setEditingMessageId(msgId)
    } finally {
      setIsSavingEdit(false)
    }
  }


  const uploadAndSendFile = async (file: File, replyToMsg?: DecryptedMessage | null, textContent?: string) => {
    const isImage = file.type.startsWith('image/');
    const maxSize = isImage ? 10 * 1024 * 1024 : 25 * 1024 * 1024;

    if (file.size > maxSize) {
      toast.error(`File is too large. Maximum size is ${isImage ? '10MB' : '25MB'}.`);
      return;
    }

    setIsUploading(true);
    const toastId = toast.loading(`Uploading ${file.name}...`);

    // Create a local blob URL for instant/optimistic rendering
    const localUrl = URL.createObjectURL(file);
    const messageType = isImage ? 'image' : 'file';
    const tempId = `temp-upload-${Date.now()}`;

    try {
      // 1. Get or derive encryption key
      let key = keyCache.getKey(workspaceId)
      if (!key) {
        const salt = await getEncryptionSalt()
        key = await deriveTeamKey(workspaceId, salt)
        keyCache.setKey(workspaceId, key)
      }

      const messageText = textContent || file.name || 'Attached file'
      const encryptedBase64 = await encryptMessage(messageText, key)

      // 2. Optimistic UI: Append to store immediately
      const optimisticMsg = {
        id: tempId,
        workspace_id: workspaceId,
        sender_id: currentUserId,
        content: encryptedBase64,
        decryptedContent: messageText,
        is_encrypted: true,
        message_type: messageType,
        attachment_url: localUrl,
        attachment_name: file.name,
        attachment_size: file.size,
        attachment_mime_type: file.type,
        created_at: new Date().toISOString(),
        sender: {
          id: currentUserId,
          full_name: 'You',
          avatar_url: null
        }
      } as any;

      useTeamStore.getState().appendMessage(workspaceId, optimisticMsg);

      // 3. Perform server upload
      const formData = new FormData();
      formData.append('workspace_id', workspaceId);
      formData.append('file', file);

      const res = await fetch('/api/media/message-attachment', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Upload failed');
      }

      const data = await res.json();

      // 4. Send robust Server Action
      const result = await sendMessageAction(workspaceId, encryptedBase64, {
        message_type: data.message_type,
        attachment_url: data.attachment_url,
        attachment_name: data.attachment_name,
        attachment_mime_type: data.attachment_mime_type,
        attachment_size: data.attachment_size,
        reply_to_id: replyToMsg?.id
      })

      if (!result.success) {
        throw new Error(result.error || 'The server rejected your file.')
      }

      // 5. Replace tempId with the real ID and update with actual R2/S3 URL
      if (result.messageId) {
        useTeamStore.getState().updateMessage(workspaceId, tempId, {
          id: result.messageId,
          attachment_url: data.attachment_url,
          attachment_size: data.attachment_size,
          attachment_name: data.attachment_name,
          attachment_mime_type: data.attachment_mime_type
        });

        // Revoke local blob URL to free resources
        URL.revokeObjectURL(localUrl);

        // Broadcast message to other clients
        if (broadcastMessage && result.message) {
          broadcastMessage(result.message);
        }
      }

      toast.success('File sent successfully', { id: toastId });
    } catch (err: any) {
      console.error("Failed to upload/send file", err);
      toast.error(err.message || "Failed to upload file.", { id: toastId });
      
      // Clean up the optimistic message from the store on failure
      const currentMsgs = useTeamStore.getState().messages[workspaceId] || [];
      useTeamStore.getState().setMessages(workspaceId, currentMsgs.filter(m => m.id !== tempId));
      
      // Revoke blob URL
      URL.revokeObjectURL(localUrl);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    // Auto-name pasted screenshots if they don't have a real name
    if (file.name === 'image.png' || !file.name) {
      const newFile = new File([file], `screenshot-${Date.now()}.png`, { type: file.type });
      setAttachedFile(newFile);
    } else {
      setAttachedFile(file);
    }
  }, [])

  const handlePaste = useCallback(async (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = event.clipboardData?.items;
    if (!items) return;

    let file: File | null = null;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image/') !== -1) {
        file = items[i].getAsFile();
        break;
      }
    }

    if (!file) return;

    event.preventDefault();
    
    const newFile = new File([file], `screenshot-${Date.now()}.png`, { type: file.type });
    setAttachedFile(newFile);
  }, [])

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }, [handleSend])

  const handleAtClick = () => {
    setInputText(prev => prev + '@')
    setTimeout(() => {
      chatInputRef.current?.focus()
    }, 0)
  }

  const insertFormatting = (prefix: string, suffix = prefix) => {
    const input = chatInputRef.current
    const start = input?.selectionStart ?? inputText.length
    const end = input?.selectionEnd ?? inputText.length
    const selected = inputText.slice(start, end) || 'text'
    const nextText = `${inputText.slice(0, start)}${prefix}${selected}${suffix}${inputText.slice(end)}`
    setInputText(nextText)
    requestAnimationFrame(() => {
      input?.focus()
      const cursor = start + prefix.length + selected.length + suffix.length
      input?.setSelectionRange(cursor, cursor)
    })
  }

  // ── Create Thread ─────────────────────────────────────────────────────────

  const handleCreateThread = async () => {
    if (!newThreadTitle.trim() || isCreatingThread) return
    setIsCreatingThread(true)

    try {
      const response = await fetch('/api/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          title: newThreadTitle.trim(),
          body: newThreadBody.trim() || null,
          tags: newThreadTags.split(',').map(tag => tag.trim()).filter(Boolean)
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || `Error ${response.status}: ${response.statusText}`)
      }

      const data = await response.json()

      // Append to store
      if (data) {
        const newThread: DiscussionThread = {
          id: data.id,
          workspace_id: workspaceId,
          title: data.title,
          body: data.body ?? null,
          created_by: data.created_by,
          is_resolved: false,
          reply_count: 0,
          resolved_at: null,
          created_at: data.created_at || new Date().toISOString(),
        }
        appendThreads(workspaceId, [newThread])
      }

      setNewThreadTitle('')
      setNewThreadBody('')
      setNewThreadTags('')
      setIsNewThreadOpen(false)
      toast.success('Thread created!')
    } catch (err: any) {
      console.error('[TeamChat] thread create error details:', {
        message: err.message,
        stack: err.stack,
        raw: err
      })
      toast.error(err.message || 'Failed to create thread')
    } finally {
      setIsCreatingThread(false)
    }
  }

  // ── Archive Workspace ─────────────────────────────────────────────────────

  const handleArchive = async () => {
    setIsArchiving(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from('workspaces')
        .update({ workspace_status: 'archived' } as never)
        .eq('id', workspaceId)

      if (error) throw error
      toast.success('Workspace archived. Redirecting…')
      setTimeout(() => router.push('/active-team'), 1500)
    } catch (err: any) {
      toast.error('Archive failed: ' + (err.message || 'Unknown error'))
    } finally {
      setIsArchiving(false)
    }
  }

  // ── Thread Replies ────────────────────────────────────────────────────────

  const handleOpenThread = (threadId: string) => {
    setSelectedThreadId(threadId)
    if (onTabChange) onTabChange('threads')
  }

  const handleSendThreadReply = useCallback(async () => {
    if (!selectedThreadId || !threadMessage.trim() || threadIsSending) return
    setThreadIsSending(true)

    const content = threadMessage.trim()
    setThreadMessage('')

    try {
      const response = await fetch(`/api/threads/${workspaceId}/${selectedThreadId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to send reply')
      }

      const newReply = await response.json()
      useTeamStore.getState().addThreadReply(selectedThreadId, newReply)

      toast.success('Reply sent')
    } catch (err: any) {
      console.error('[TeamChat] reply error:', err)
      toast.error(err.message || 'Failed to send reply')
      setThreadMessage(content) // restore on error
    } finally {
      setThreadIsSending(false)
    }
  }, [selectedThreadId, threadMessage, threadIsSending, workspaceId])

  const updateThreadWorkflow = async (threadId: string, updates: Record<string, unknown>) => {
    try {
      const response = await fetch(`/api/threads/${workspaceId}/${threadId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) })
      const updated = await response.json()
      if (!response.ok) throw new Error(updated.error || 'Unable to update thread')
      updateThread(workspaceId, threadId, updated)
      toast.success(updates.workflow_status === 'resolved' ? 'Thread marked resolved' : 'Thread updated')
    } catch (error: any) { toast.error(error.message || 'Unable to update thread') }
  }

  const convertThreadToTask = async (threadId: string) => {
    try {
      const response = await fetch(`/api/threads/${workspaceId}/${threadId}/convert-to-task`, { method: 'POST' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to create task')
      updateThread(workspaceId, threadId, { linked_task_id: result.task?.task_id || result.task_id, workflow_status: 'converted_to_task' })
      toast.success(result.already_linked ? 'Task is already linked' : 'Task created from discussion')
    } catch (error: any) { toast.error(error.message || 'Unable to create task') }
  }

  const addReplyAsSubtask = async (threadId: string, content: string) => {
    const thread = currentThreads.find(item => item.id === threadId)
    if (!thread?.linked_task_id) return

    try {
      const title = content.trim().split('\n')[0].slice(0, 160) || 'Thread follow-up'
      const response = await fetch(`/api/workspaces/${workspaceId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description: content.trim(),
          parent_task_id: thread.linked_task_id,
          status: 'todo',
          priority: 'medium',
        }),
      })
      const task = await response.json()
      if (!response.ok) throw new Error(task.message || task.error || 'Unable to add subtask')
      useTaskStore.getState().addTask(workspaceId, task)
      toast.success('Reply added as a subtask')
    } catch (error: any) {
      toast.error(error.message || 'Unable to add subtask')
    }
  }

  const deleteThreadReply = async (threadId: string, replyId: string) => {
    try {
      const response = await fetch(`/api/threads/${workspaceId}/${threadId}/replies?replyId=${replyId}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Unable to delete reply')
      useTeamStore.getState().deleteThreadReply(threadId, replyId)
      toast.success('Reply deleted')
    } catch (error: any) { toast.error(error.message || 'Unable to delete reply') }
  }

  // ── Share Link ────────────────────────────────────────────────────────────

  const handleShareLink = async () => {
    if (!shareLinkUrl.trim() || isSharingLink) return
    setIsSharingLink(true)

    try {
      // 1. Get or derive team key
      let key = keyCache.getKey(workspaceId)
      if (!key) {
        const salt = await getEncryptionSalt()
        key = await deriveTeamKey(workspaceId, salt)
        keyCache.setKey(workspaceId, key)
      }

      // 2. Classify and prepare
      let url = shareLinkUrl.trim()

      // Normalize URL (ensure it has a protocol)
      if (url && !/^https?:\/\//i.test(url)) {
        url = 'https://' + url
      }

      const type = classifyUrl(url)
      const desc = shareLinkDescription.trim()

      // 3. Encrypt description if present
      const encryptedDesc = desc ? await encryptMessage(desc, key) : null

      // 4. POST to API (using the existing message send API)
      const response = await postMessageApi({
        workspace_id: workspaceId,
        content: desc || `Shared a link: ${url}`, // fallback content
        link_url: url,
        link_type: type,
        message_type: 'link',
        // @ts-ignore - we updated the schema but might need build to propagate
        description: desc || undefined
      })

      // 5. Optimistic: immediately show the link card for the sender.
      //    Other members see it via the real-time postgres_changes INSERT.
      //    The realtime hook de-dupes by message ID so no double-entry occurs.
      const realId = (response as any)?.id || (response as any)?.messageId || `temp-link-${Date.now()}`
      useTeamStore.getState().appendMessage(workspaceId, {
        id: realId,
        workspace_id: workspaceId,
        sender_id: currentUserId,
        content: desc || `Shared a link: ${url}`,
        decryptedContent: desc || `Shared a link: ${url}`,
        is_encrypted: false,
        link_url: url,
        link_type: type as any,
        message_type: 'link',
        is_pinned: false,
        is_deleted: false,
        reply_to_id: null,
        attachment_url: null,
        attachment_name: null,
        attachment_size: null,
        attachment_mime_type: null,
        created_at: new Date().toISOString(),
        sender: { id: currentUserId, full_name: 'You', avatar_url: null },
      } as any)

      setIsShareLinkOpen(false)
      setShareLinkUrl('')
      setShareLinkDescription('')
      toast.success('Link shared with team')
    } catch (err: any) {
      toast.error(err.message || 'Failed to share link')
    } finally {
      setIsSharingLink(false)
    }
  }



  // ──────────────────────────────────────────────────────────────────────────
  // RENDER
  // ──────────────────────────────────────────────────────────────────────────

  return (
    <>
      <div className="flex flex-col h-full bg-[#000000]">


        {/* ── INTERIOR HEADER ── */}
        <div className="px-3 lg:px-8 py-1.5 lg:py-2 border-b border-white/4 shrink-0">
          <div className="flex items-center justify-between">
            <div className="min-w-0 pr-4">
              <div className="flex items-center gap-2">
                {/* Dynamic connection status dot */}
                <div
                  title={isConnected ? 'Live — realtime connected' : 'Reconnecting…'}
                  className={`w-1.5 h-1.5 rounded-full transition-colors duration-500 ${
                    isConnected
                      ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.6)]'
                      : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)] animate-pulse'
                  }`}
                />
                <span className="font-mona text-[10px] md:text-[11px] text-[#A0A0A0] truncate">
                  {currentMessages.length} messages
                  <span className="mx-1.5 text-white/20">•</span>
                  <span className="text-emerald-400/80">{Math.max(1, onlineUsers.length)} online</span>
                  {!isConnected && (
                    <span className="ml-1 text-amber-400/70">· reconnecting</span>
                  )}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!isReadOnly && (
                <button
                  onClick={() => setIsNewThreadOpen(true)}
                  className="h-7 px-2.5 flex items-center gap-1.5 text-[10px] md:text-[12px] font-mona border border-white/10 bg-white/3 text-white/70 hover:text-white hover:bg-white/5 rounded-lg transition-all active:scale-95"
                >
                  <Hash className="w-3 h-3 text-white/40" />
                  <span className="hidden sm:inline">Thread</span>
                </button>
              )}
              <WorkspaceNotificationPanel workspaceId={workspaceId} />
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className={`h-7 px-2 flex items-center justify-center text-[10px] md:text-[13px] font-mona border rounded-lg transition-all active:scale-95 disabled:opacity-50 ${
                  !isConnected
                    ? 'border-amber-400/40 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20'
                    : 'border-white/10 bg-white/3 text-white/70 hover:text-white hover:bg-white/5'
                }`}
                title={isConnected ? 'Refresh chat' : 'Reconnect & refresh'}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''} ${!isConnected ? 'text-amber-300' : 'text-white/40'}`} />
              </button>

              {currentUserRole === 'owner' && (
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button className="w-7 h-7 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 border border-white/10 rounded-lg transition-all">
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content 
                      className="min-w-[200px] bg-[#111] border border-white/10 rounded-xl p-1.5 shadow-2xl z-[100]" 
                      align="end"
                      sideOffset={8}
                    >
                      <DropdownMenu.Item 
                        onClick={() => setIsSettingsOpen(true)}
                        className="flex items-center gap-3 px-3 py-2 text-[13px] text-white/70 hover:text-white hover:bg-white/5 rounded-lg cursor-pointer outline-none transition-colors"
                      >
                        <Settings className="w-4 h-4" />
                        Workspace Settings
                      </DropdownMenu.Item>
                      <DropdownMenu.Item 
                        onClick={() => setIsActivityLogOpen(true)}
                        className="flex items-center gap-3 px-3 py-2 text-[13px] text-white/70 hover:text-white hover:bg-white/5 rounded-lg cursor-pointer outline-none transition-colors"
                      >
                        <Clock className="w-4 h-4" />
                        Activity Log
                      </DropdownMenu.Item>
                      <DropdownMenu.Separator className="h-px bg-white/5 my-1" />
                      <DropdownMenu.Item 
                        onClick={() => setIsArchiving(true)}
                        className="flex items-center gap-3 px-3 py-2 text-[13px] text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg cursor-pointer outline-none transition-colors"
                      >
                        <Archive className="w-4 h-4" />
                        Archive Team
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              )}
            </div>
          </div>

        </div>

        {/* ── CHAT TAB ── */}
        {activeTab === 'chat' && (
          
          <div className="flex flex-col flex-1 overflow-hidden relative">
            {/* Pinned Messages Banner */}
            {(() => {
              const pinnedMsgs = [...(currentMessages || [])].reverse().filter((m: any) => m.is_pinned);
              if (pinnedMsgs.length === 0) return null;
              const pinnedMsg = pinnedMsgs[activePinIndex % pinnedMsgs.length] || pinnedMsgs[0];
              return (
                <div className="bg-[#111] border-b border-white/10 px-4 py-2.5 flex items-start gap-3 relative z-20 cursor-pointer hover:bg-white/5 transition-colors" onClick={() => {
                  const el = document.getElementById(`message-${pinnedMsg.id}`);
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  if (pinnedMsgs.length > 1) setActivePinIndex((prev) => (prev + 1) % pinnedMsgs.length);
                }}>
                  <Pin className="w-4 h-4 text-[#7B2FFF] mt-0.5 shrink-0" />
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-[11px] font-bold text-[#7B2FFF] font-lexend">
                      Pinned Message {pinnedMsgs.length > 1 ? `(${(activePinIndex % pinnedMsgs.length) + 1}/${pinnedMsgs.length})` : ''}
                    </span>
                    <span className="text-[13px] text-white/80 font-mona truncate w-full">
                      {pinnedMsg.message_type === 'image' ? '📸 Image' : (pinnedMsg.is_encrypted && !pinnedMsg.decryptedContent ? '🔒 Encrypted Message' : (pinnedMsg.decryptedContent || pinnedMsg.content))}
                    </span>
                  </div>
                  {pinnedMsg.pinned_by === currentUserId && (
                    <button onClick={(e) => { e.stopPropagation(); handleTogglePin(pinnedMsg as any); }} className="p-1 hover:bg-white/10 rounded-md text-white/40 hover:text-white transition-colors shrink-0">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Messages scroll area */}
            <div
              ref={chatScrollRef}
              onScroll={handleChatScroll}
              className="flex-1 overflow-y-auto overflow-x-hidden px-1 lg:px-2 py-4 flex flex-col gap-2 relative custom-scrollbar"
              style={{
                backgroundImage: 'radial-gradient(circle at top right, rgba(118, 39, 55, 0.18), transparent 35%), linear-gradient(180deg, #120c0e 0%, #0c090a 100%)',
                backgroundColor: '#0c090a',
              }}
            >
              {/* Loading older messages spinner */}
              {isLoadingOlder && (
                <div className="flex items-center justify-center gap-2 py-2 text-white/40">
                  <span className="w-4 h-4 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
                  <span className="font-mona text-[11px]">Loading older messages…</span>
                </div>
              )}
              {/* End of history indicator */}
              {!isLoadingOlder && messageCursors[workspaceId] && !messageCursors[workspaceId].hasMore && currentMessages.length > 0 && (
                <div className="flex items-center gap-3 py-2">
                  <div className="h-px flex-1 bg-white/5" />
                  <span className="font-mona text-[10px] text-white/20 uppercase tracking-widest">Beginning of conversation</span>
                  <div className="h-px flex-1 bg-white/5" />
                </div>
              )}

              {pinnedThread && (
                <div className="sticky top-1 z-10 mx-auto w-fit max-w-100 bg-black/40 backdrop-blur-xl mb-4 group">
                  <div className="flex items-center gap-4 p-1.5 px-3 rounded-[14px] border border-indigo-500/30 bg-indigo-500/10 shadow-[0_8px_32px_rgba(0,0,0,0.4),0_0_15px_rgba(99,102,241,0.1)] transition-all hover:bg-indigo-500/20">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-lg bg-indigo-500/20 flex items-center justify-center text-indigo-400 font-lexend font-bold text-[10px] shadow-inner">#</div>
                      <div className="min-w-0">
                        <h4 className="font-lexend font-bold text-[11px] md:text-[13px] text-white leading-tight truncate max-w-45">{pinnedThread.title}</h4>
                        <div className="flex items-center gap-1.5">
                          <div className="w-1 h-1 rounded-full bg-indigo-500 animate-pulse" />
                          <p className="font-mona font-medium text-[10px] text-indigo-300/60 uppercase tracking-tighter">
                            Active {pinnedThread.reply_count > 0 && `· ${pinnedThread.reply_count} replies`}
                          </p>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => onTabChange ? onTabChange('threads') : undefined}
                      className="text-[11px] font-lexend font-bold bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1 rounded-lg transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
                    >
                      View
                    </button>
                  </div>
                </div>
              )}

              {/* Messages & Date Separators */}
              {currentMessages.map((msg, i) => {
                const isOwn = msg.sender_id === currentUserId
                const prevMsg = currentMessages[i - 1]

                // Day transition check
                const currentDate = new Date(msg.created_at).toDateString()
                const prevDate = prevMsg ? new Date(prevMsg.created_at).toDateString() : null
                const isNewDay = currentDate !== prevDate

                const showAvatar = !isOwn && (!prevMsg || prevMsg.sender_id !== msg.sender_id || new Date(msg.created_at).getTime() - new Date(prevMsg.created_at).getTime() > 5 * 60000 || isNewDay)

                return (
                  <React.Fragment key={msg.id}>
                    {isNewDay && (
                      <div className="flex items-center justify-center my-6 first:mt-2">
                        <div className="flex-1 h-px bg-white/4" />
                        <span className="shrink-0 mx-4 bg-[#0A0A0A] border border-white/6 px-4 py-1.5 rounded-full font-jetbrains text-[11px] text-white/40 tracking-wider">
                          {formatChatHeaderDate(msg.created_at)}
                        </span>
                        <div className="flex-1 h-px bg-white/4" />
                      </div>
                    )}

                    {false ? (
                      // System message rendering (disabled - property not available on DecryptedMessage)
                      <div className="flex flex-col items-center justify-center my-6 gap-2 w-full px-12">
                        <div className="flex items-center gap-3 w-full">
                          <div className="flex-1 h-px bg-white/6" />
                          <div className="shrink-0 flex items-center gap-2 bg-[#1A1A1A] border border-white/10 px-5 py-2 rounded-2xl shadow-xl">
                            <ShieldAlert className="w-3.5 h-3.5 text-brand-purple animate-pulse" />
                            <span className="font-sans text-[14px] md:text-[15px] text-white/90 leading-tight">
                              {msg.is_encrypted && !msg.decryptedContent ? '🔒 Encrypted Message' : (msg.decryptedContent || msg.content)}
                            </span>
                          </div>
                          <div className="flex-1 h-px bg-white/6" />
                        </div>
                        <span className="font-sans text-[11px] text-white/20 uppercase tracking-widest">System Notification</span>
                      </div>
                    ) : (
                      <div id={`message-${msg.id}`} className={`flex w-full group ${isOwn ? 'justify-end' : 'justify-start'} min-w-0`}>
                        <div className={`flex items-start min-w-0 ${msg.reply_to_id ? 'w-full max-w-[85%] lg:max-w-[55%]' : 'w-fit max-w-[85%] lg:max-w-[55%]'} ${isOwn ? 'flex-row-reverse' : 'flex-row'} gap-2 lg:gap-3`}>

                          {!isOwn && (
                            <div className="w-8 shrink-0 flex justify-center">
                              {showAvatar && (
                                <Avatar
                                  src={msg.sender?.avatar_url}
                                  fallback={msg.sender?.full_name?.[0] || '?'}
                                  size="sm"
                                  className="!w-6 !h-6"
                                />
                              )}
                            </div>
                          )}

                          <div 
                            onContextMenu={(e) => {
                              e.preventDefault()
                              setMobileReactionMsgId(msg.id)
                              setMobileMenuPosition('above')
                            }}
                            className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} ${msg.reply_to_id ? 'w-full' : ''} group/msg relative ${mobileReactionMsgId === msg.id ? 'z-50' : 'z-10 hover:z-20'}`}
                          >
                            {(!isOwn && showAvatar) && (
                              <div className="flex items-baseline gap-2 mb-1 pl-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-lexend font-medium text-[12px] md:text-[14px] text-white">
                                    {msg.sender?.full_name}
                                  </span>
                                  {(['pro', 'enterprise'].includes(String(msg.sender?.subscription_tier ?? '').toLowerCase()) || msg.sender?.developer_plan === 'developer_pro') && (
                                    <VerifiedBadge tier={msg.sender?.subscription_tier} isVerified={msg.sender?.developer_plan === 'developer_pro'} size="sm" showTooltip={false} />
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Action Dropdown */}
                            {editingMessageId !== msg.id && (
                              <div className={`absolute top-2 ${isOwn ? 'right-[105%]' : 'left-[105%]'} opacity-100 z-10 flex ${isOwn ? 'flex-row-reverse' : 'flex-row'} gap-1`}>
                                <Popover.Root>
                                  <Popover.Trigger asChild>
                                    <button className="hidden md:flex p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-md transition-colors" title="Add Reaction">
                                      <Smile className="w-4 h-4" />
                                    </button>
                                  </Popover.Trigger>
                                  <Popover.Portal>
                                    <Popover.Content
                                      className="z-50 bg-[#0A0A0A] border border-white/10 rounded-xl p-3 shadow-2xl w-80 animate-in fade-in slide-in-from-bottom-2 select-none"
                                      sideOffset={10}
                                    >
                                      {/* Emoji Search */}
                                      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white/5 border border-white/10 rounded-lg mb-2">
                                        <Search className="w-4 h-4 text-white/40 shrink-0" />
                                        <input
                                          type="text"
                                          placeholder="Search emojis..."
                                          value={emojiSearch}
                                          onChange={(e) => setEmojiSearch(e.target.value)}
                                          className="bg-transparent border-none outline-none text-xs text-white placeholder-white/30 flex-1 w-full"
                                          onClick={(e) => e.stopPropagation()}
                                        />
                                        {emojiSearch && (
                                          <button
                                            onClick={(e) => { e.stopPropagation(); setEmojiSearch(''); }}
                                            className="text-white/40 hover:text-white text-xs font-bold"
                                          >
                                            ✕
                                          </button>
                                        )}
                                      </div>
              
                                      {/* Emoji Categories Row */}
                                      <div className="flex gap-1 overflow-x-auto pb-2 mb-2 scrollbar-none border-b border-white/5">
                                        {EMOJI_CATEGORIES.map(cat => (
                                          <button
                                            key={cat.id}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setActiveEmojiTab(cat.id);
                                              setEmojiSearch('');
                                            }}
                                            className={`px-2 py-0.5 rounded text-[10px] font-medium transition-all ${
                                              activeEmojiTab === cat.id
                                                ? 'bg-[#7B2FFF] text-white'
                                                : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
                                            }`}
                                          >
                                            {cat.name}
                                          </button>
                                        ))}
                                      </div>
              
                                      {/* Scrollable Emojis Grid */}
                                      <div className="overflow-y-auto max-h-48 grid grid-cols-6 gap-1 pr-1 custom-scrollbar scroll-smooth">
                                        {filteredEmojis.map(emoji => (
                                          <button
                                            key={`${emoji.category}-${emoji.char}`}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleToggleReaction(msg.id, emoji.char);
                                            }}
                                            title={emoji.name}
                                            className="w-9 h-9 flex items-center justify-center hover:bg-white/10 rounded-lg text-xl transition-all duration-150 hover:scale-110 active:scale-95"
                                          >
                                            {emoji.char}
                                          </button>
                                        ))}
                                        {filteredEmojis.length === 0 && (
                                          <div className="col-span-6 py-6 text-center text-xs text-white/40 font-jetbrains">
                                            No emojis found
                                          </div>
                                        )}
                                      </div>
                                    </Popover.Content>
                                  </Popover.Portal>
                                </Popover.Root>

                                <DropdownMenu.Root>
                                  <DropdownMenu.Trigger asChild>
                                    <button id={`dropdown-trigger-${msg.id}`} className="hidden" title="Message Options">
                                      <MoreHorizontal className="w-4 h-4" />
                                    </button>
                                  </DropdownMenu.Trigger>
                                  <DropdownMenu.Portal>
                                    <DropdownMenu.Content align={isOwn ? "end" : "start"} sideOffset={4} className="bg-[#151515] border border-white/10 rounded-xl shadow-2xl p-1.5 min-w-35 z-50 animate-in fade-in zoom-in duration-200">
                                      <DropdownMenu.Item onClick={() => setReplyingToMessage(msg)} className="flex items-center gap-2 px-2 py-1.5 text-[13px] font-mona text-white/70 hover:text-white hover:bg-white/10 rounded outline-none cursor-pointer">
                                        <Reply className="w-3.5 h-3.5" /> Reply
                                      </DropdownMenu.Item>
                                      <DropdownMenu.Item onClick={() => handleCopyMessage(msg)} className="flex items-center gap-2 px-2 py-1.5 text-[13px] font-mona text-white/70 hover:text-white hover:bg-white/10 rounded outline-none cursor-pointer group">
                                        <Copy className="w-3.5 h-3.5 group-hover:text-white transition-colors" /> Copy
                                      </DropdownMenu.Item>
                                      <DropdownMenu.Item onClick={() => handleTogglePin(msg)} className="flex items-center gap-2 px-2 py-1.5 text-[13px] font-mona text-white/70 hover:text-white hover:bg-white/10 rounded outline-none cursor-pointer group">
                                        {msg.is_pinned ? <PinOff className="w-3.5 h-3.5 group-hover:text-white transition-colors" /> : <Pin className="w-3.5 h-3.5 group-hover:text-white transition-colors" />} {msg.is_pinned ? 'Unpin' : 'Pin'}
                                      </DropdownMenu.Item>

                                      {isOwn && (
                                        <DropdownMenu.Item onClick={() => handleStartEdit(msg)} className="flex items-center gap-2 px-2 py-1.5 text-[13px] font-mona text-white/70 hover:text-white hover:bg-white/10 rounded outline-none cursor-pointer group">
                                          <Edit2 className="w-3.5 h-3.5 group-hover:text-white transition-colors" /> Edit
                                        </DropdownMenu.Item>
                                      )}
                                      {(isOwn || isOwner || isAdmin) && (
                                        <>
                                          <DropdownMenu.Separator className="h-px bg-white/10 my-1 mx-1 cursor-default" />
                                          <DropdownMenu.Item onClick={() => handleDeleteMessage(msg.id)} className="flex items-center gap-2 px-2 py-1.5 text-[13px] font-mona text-red-500/80 hover:text-red-400 hover:bg-red-500/10 rounded outline-none cursor-pointer group">
                                            <Trash className="w-3.5 h-3.5 group-hover:text-red-400 transition-colors" /> Delete
                                          </DropdownMenu.Item>
                                        </>
                                      )}
                                      <DropdownMenu.Arrow className="fill-[#151515]" />
                                    </DropdownMenu.Content>
                                  </DropdownMenu.Portal>
                                </DropdownMenu.Root>
                              </div>
                            )}

                            {/* Mobile Long Press Backdrop & Reaction Overlay */}
                            {mobileReactionMsgId === msg.id && (
                              <>
                                {/* Fixed screen backdrop that closes on click anywhere */}
                                <div 
                                  className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] transition-opacity duration-150" 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMobileReactionMsgId(null);
                                    setMobileMenuPosition('above');
                                  }}
                                />
                                
                                {/* WhatsApp-style Reactions — below the bubble */}
                                {storeReactions?.[msg.id]?.length > 0 && (
                                  <div className={`flex flex-wrap gap-1 mt-[-4px] mb-1 ${isOwn ? 'justify-end pr-1' : 'justify-start pl-1'}`}>
                                    {Object.entries(
                                      storeReactions[msg.id].reduce((acc, r) => {
                                        if (!acc[r.emoji]) acc[r.emoji] = []
                                        if (!acc[r.emoji].includes(r.user_id)) acc[r.emoji].push(r.user_id)
                                        return acc
                                      }, {} as Record<string, string[]>)
                                    ).map(([emoji, userIds]) => (
                                      <button 
                                        key={emoji} 
                                        onClick={() => handleToggleReaction(msg.id, emoji)}
                                        className={`group relative flex items-center gap-1 text-[13px] px-2 py-0.5 rounded-full border shadow-sm transition-all active:scale-95 ${
                                          userIds.includes(currentUserId) 
                                            ? 'bg-[#7B2FFF]/20 border-[#7B2FFF]/50 hover:bg-red-500/10 hover:border-red-500/30' 
                                            : 'bg-[#1e1e1e] border-white/10 hover:bg-[#2a2a2a]'
                                        }`}
                                        title={userIds.includes(currentUserId) ? "Click to remove reaction" : "Click to react"}
                                      >
                                        {userIds.includes(currentUserId) ? (
                                          <>
                                            <span className="group-hover:hidden text-[13px]">{emoji}</span>
                                            <X className="w-3 h-3 hidden group-hover:block text-red-400" />
                                          </>
                                        ) : (
                                          <span className="text-[13px]">{emoji}</span>
                                        )}
                                        <span className={`font-medium text-[11px] ${userIds.includes(currentUserId) ? 'text-[#7B2FFF] group-hover:text-red-400' : 'text-white/60'}`}>
                                          {userIds.length}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                                
                                {/* Menu popup containing both floating emojis & action items */}
                                <div 
                                  className={`absolute z-50 bg-[#1c1215] border border-[#6b3c45]/70 p-3 rounded-2xl shadow-2xl flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-150 w-[270px] max-w-[85vw] ${
                                    mobileMenuPosition === 'below'
                                      ? `top-[calc(100%+10px)] ${isOwn ? 'right-0 origin-top-right' : 'left-0 origin-top-left'}`
                                      : `bottom-[calc(100%+10px)] ${isOwn ? 'right-0 origin-bottom-right' : 'left-0 origin-bottom-left'}`
                                  }`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="w-full border-b border-white/5 pb-2.5">
                                    <div className="flex flex-wrap gap-2 w-[240px] max-h-[160px] overflow-y-auto overflow-x-hidden custom-scrollbar pr-1">
                                      {EMOJIS_DATA.map(item => item.char).map(emoji => (
                                        <button 
                                          key={emoji} 
                                          onClick={() => { 
                                            handleToggleReaction(msg.id, emoji); 
                                            setMobileReactionMsgId(null);
                                            setExpandedEmojisMsgId(null);
                                          }} 
                                          className="text-2xl shrink-0 active:scale-125 transition-transform p-1 hover:scale-110"
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                  
                                  {/* Mobile Actions Menu (Reply, Edit, Delete) */}
                                  <div className="flex flex-col gap-1 w-full">
                                    <button 
                                      onClick={() => { 
                                        setReplyingToMessage(msg); 
                                        setMobileReactionMsgId(null); 
                                      }} 
                                      className="flex items-center gap-3 w-full px-3 py-2 text-[13.5px] font-lexend font-medium text-white/85 active:bg-white/10 rounded-xl transition-colors text-left"
                                    >
                                      <Reply className="w-4 h-4 text-[#7B2FFF]" />
                                      <span>Reply</span>
                                    </button>

                                    <button 
                                      onClick={() => { 
                                        handleCopyMessage(msg); 
                                        setMobileReactionMsgId(null); 
                                      }} 
                                      className="flex items-center gap-3 w-full px-3 py-2 text-[13.5px] font-lexend font-medium text-white/85 active:bg-white/10 rounded-xl transition-colors text-left"
                                    >
                                      <Copy className="w-4 h-4 text-[#7B2FFF]" />
                                      <span>Copy</span>
                                    </button>
                                    
                                    {isOwn && (
                                      <button 
                                        onClick={() => { 
                                          handleStartEdit(msg); 
                                          setMobileReactionMsgId(null); 
                                        }} 
                                        className="flex items-center gap-3 w-full px-3 py-2 text-[13.5px] font-lexend font-medium text-white/85 active:bg-white/10 rounded-xl transition-colors text-left"
                                      >
                                        <Edit2 className="w-4 h-4 text-[#7B2FFF]" />
                                        <span>Edit</span>
                                      </button>
                                    )}

                                    <button 
                                      onClick={() => { 
                                        handleTogglePin(msg); 
                                        setMobileReactionMsgId(null); 
                                      }} 
                                      className="flex items-center gap-3 w-full px-3 py-2 text-[13.5px] font-lexend font-medium text-white/85 active:bg-white/10 rounded-xl transition-colors text-left"
                                    >
                                      {msg.is_pinned ? <PinOff className="w-4 h-4 text-[#7B2FFF]" /> : <Pin className="w-4 h-4 text-[#7B2FFF]" />}
                                      <span>{msg.is_pinned ? 'Unpin' : 'Pin'}</span>
                                    </button>

                                    
                                    {(isOwn || isOwner || isAdmin) && (
                                      <button 
                                        onClick={() => { 
                                          handleDeleteMessage(msg.id); 
                                          setMobileReactionMsgId(null); 
                                        }} 
                                        className="flex items-center gap-3 w-full px-3 py-2 text-[13.5px] font-lexend font-medium text-red-500 active:bg-red-500/10 rounded-xl transition-colors text-left"
                                      >
                                        <Trash className="w-4 h-4 text-red-500" />
                                        <span>Delete</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </>
                            )}

                            {/* Chat Bubble or Edit Input */}
                            {editingMessageId === msg.id ? (
                              <div className="w-full min-w-70 max-w-100 mb-2 p-3 bg-[#1A1A1A] border border-white/10 rounded-xl relative z-20 shadow-xl">
                                <textarea
                                  value={editInputText}
                                  onChange={(e) => setEditInputText(e.target.value)}
                                  className="w-full bg-white/5 border border-[#7B2FFF]/50 rounded-lg p-3 text-[14px] text-white focus:outline-none focus:ring-1 focus:ring-[#7B2FFF] resize-none min-h-15"
                                  autoFocus
                                />
                                <div className="flex justify-end gap-2 mt-3">
                                  <button onClick={handleCancelEdit} className="text-[12px] text-white/50 hover:text-white px-3 py-1 rounded transition-colors bg-white/5 hover:bg-white/10">Cancel</button>
                                  <ShinyButton variant="primary" onClick={() => handleSaveEdit(msg.id)} disabled={isSavingEdit} className="px-4 py-1.5 text-[12px] h-auto min-w-17.5">
                                    {isSavingEdit ? 'Saving...' : 'Save'}
                                  </ShinyButton>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col gap-1 min-w-0 max-w-full relative">
                                {/* Reply Context */}
                                {msg.reply_to_id && (() => {
                                  const repliedMsg = currentMessages.find(m => m.id === msg.reply_to_id)
                                  if (!repliedMsg) return null
                                  
                                  const isCodeReview = repliedMsg.message_type === 'code_review' || 
                                    repliedMsg.decryptedContent?.includes('"type":"code_review_request"') || 
                                    repliedMsg.content?.includes('"type":"code_review_request"')
                                    
                                  const previewText = isCodeReview ? 'Requested a code review' : ((repliedMsg.is_encrypted && !repliedMsg.decryptedContent) ? '🔒 Encrypted Message' : (repliedMsg.decryptedContent || repliedMsg.content || 'Original message...'))

                                  return (
                                    <div
                                      className={`flex mb-0 px-3 py-2 rounded-t-lg border-l-[3px] border-l-[#7B2FFF] w-full overflow-hidden cursor-pointer transition-all ${isOwn ? 'bg-blue-800/50 hover:bg-blue-800/70' : 'bg-white/[0.07] hover:bg-white/[0.11]'}`}
                                      onClick={() => {
                                        const element = document.getElementById(`msg-${msg.reply_to_id}`)
                                        if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' })
                                      }}
                                    >
                                      <div className="flex flex-col min-w-0 w-full gap-0.5">
                                        <span className="text-[10px] font-bold text-[#a78bfa] uppercase tracking-wide">
                                          {repliedMsg.sender?.full_name || "Someone"}
                                        </span>
                                        <p className="text-[11px] text-white/60 line-clamp-2 break-words leading-tight">
                                          {previewText}
                                        </p>
                                      </div>
                                    </div>
                                  )
                                })()}

                                <motion.div
                                  id={`msg-${msg.id}`}
                                  drag="x"
                                  dragConstraints={{ left: 0, right: 0 }}
                                  dragElastic={0.2}
                                  onDragEnd={(e, info) => {
                                    if (Math.abs(info.offset.x) > 50) {
                                      setReplyingToMessage(msg)
                                    }
                                  }}
                                  onTouchStart={() => {
                                    (window as any)._longPressTimer = setTimeout(() => {
                                      setMobileReactionMsgId(msg.id)
                                      
                                      // Safely scroll message into view so popup isn't clipped
                                      const el = document.getElementById(`msg-${msg.id}`);
                                      if (el) {
                                        const rect = el.getBoundingClientRect();
                                        // If the message bubble is close to the top of the screen, place the menu below it
                                        if (rect.top < 220) {
                                          setMobileMenuPosition('below');
                                        } else {
                                          setMobileMenuPosition('above');
                                        }
                                        
                                        // Scroll to center if it is extreme top or bottom
                                        if (rect.top < 120 || rect.bottom > window.innerHeight - 120) {
                                          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                        }
                                      } else {
                                        setMobileMenuPosition('above');
                                      }
                                    }, 500)
                                  }}
                                  onTouchEnd={() => clearTimeout((window as any)._longPressTimer)}
                                  onTouchMove={() => clearTimeout((window as any)._longPressTimer)}
                                  onDoubleClick={() => {
                                    const rect = document.getElementById(`msg-${msg.id}`)?.getBoundingClientRect()
                                    setMobileMenuPosition(rect && rect.top < 220 ? 'below' : 'above')
                                    setMobileReactionMsgId(msg.id)
                                  }}
                                    className={`relative ${msg.message_type === 'image' ? 'p-[2px] flex flex-col w-full max-w-[320px] md:max-w-[400px] lg:max-w-72' : 'px-4 py-2 flex flex-col max-w-full min-w-0'} rounded-2xl w-fit min-w-[70px] ${isOwn
                                      ? 'bg-[#5a2632] border border-[#a4485b]/35 shadow-black/30 shadow-lg text-white rounded-br-sm'
                                      : 'bg-[#231a1c] border border-[#533438]/45 shadow-black/25 shadow-lg text-white rounded-bl-sm'
                                      } ${msg.reply_to_id ? 'rounded-t-none' : ''} ${mobileReactionMsgId === msg.id ? 'ring-2 ring-[#3B82F6]/60 bg-opacity-35 scale-[1.01] z-45' : ''}`}
                                >
                                  {msg.message_type === 'image' && msg.attachment_url ? (
                                    <div className="relative w-full max-w-[320px] md:max-w-[400px] lg:max-w-72 max-h-[250px] overflow-hidden rounded-[14px] cursor-pointer border border-white/10" onClick={() => !msg.attachment_url!.startsWith('blob:') && setLightboxImg(msg.attachment_url!)}>
                                      <img src={msg.attachment_url} alt={msg.attachment_name || 'Attached image'} className={`w-full h-full max-h-[250px] object-cover hover:scale-[1.02] transition-transform ${msg.attachment_url.startsWith('blob:') ? 'blur-[2px] brightness-[0.4]' : ''}`} />
                                      {msg.attachment_url.startsWith('blob:') && (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 backdrop-blur-[3px] gap-2">
                                          <div className="w-8 h-8 rounded-full border-2 border-[#7B2FFF] border-t-transparent animate-spin" />
                                          <span className="font-lexend text-[11px] text-white/90 tracking-wide font-medium bg-black/40 px-2.5 py-1 rounded-full border border-white/5">Uploading...</span>
                                        </div>
                                      )}
                                    </div>
                                  ) : msg.message_type === 'file' && msg.attachment_url ? (
                                    msg.attachment_url.startsWith('blob:') ? (
                                      <div className="relative flex items-center gap-2 lg:gap-3 p-2 lg:p-3 mb-2 rounded-lg bg-black/40 border border-white/10 backdrop-blur-[3px] overflow-hidden select-none">
                                        <div className="w-8 h-8 lg:w-10 lg:h-10 shrink-0 bg-[#7B2FFF]/20 text-[#7B2FFF] rounded-md flex items-center justify-center relative">
                                          <div className="absolute inset-0 rounded-md border-2 border-[#7B2FFF] border-t-transparent animate-spin scale-75" />
                                        </div>
                                        <div className="flex-1 min-w-0 pr-2">
                                          <p className="font-lexend font-medium text-[12px] lg:text-[13px] text-white truncate">{msg.attachment_name || 'Attached document'}</p>
                                          <p className="font-mona text-[10px] lg:text-[11px] text-white/40">Uploading...</p>
                                        </div>
                                      </div>
                                    ) : (
                                      <a href={msg.attachment_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 lg:gap-3 p-2 lg:p-3 mb-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                                        <div className="w-8 h-8 lg:w-10 lg:h-10 shrink-0 bg-[#7B2FFF]/20 text-[#7B2FFF] rounded-md flex items-center justify-center">
                                          <FileText className="w-4 h-4 lg:w-5 lg:h-5" />
                                        </div>
                                        <div className="flex-1 min-w-0 pr-2">
                                          <p className="font-lexend font-medium text-[12px] lg:text-[13px] text-white truncate">{msg.attachment_name || 'Attached document'}</p>
                                          {msg.attachment_size && (
                                            <p className="font-mona text-[10px] lg:text-[11px] text-white/40">{(msg.attachment_size / 1024 / 1024).toFixed(2)} MB</p>
                                          )}
                                        </div>
                                        <Download className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-white/40 shrink-0" />
                                      </a>
                                    )
                                  ) : null}

                                  {/* Caption for image/file messages — shown when decryptedContent differs from the filename */}
                                  {(msg.message_type === 'image' || msg.message_type === 'file') &&
                                    msg.decryptedContent &&
                                    msg.decryptedContent !== msg.attachment_name && (
                                    <div className="text-[12px] md:text-[13px] lg:text-[14px] text-white/90 whitespace-pre-wrap leading-relaxed break-words overflow-hidden mt-1.5 px-1" style={{ fontFamily: 'Roboto, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif' }}>
                                      <ChatTextContent text={msg.decryptedContent} isImageCaption={msg.message_type === 'image'} />
                                    </div>
                                  )}

                                  {msg.message_type !== 'image' && msg.message_type !== 'file' && (
                                    <div className={`text-[12px] md:text-[13px] lg:text-[14px] text-white/95 whitespace-pre-wrap leading-relaxed break-words [word-break:break-word] overflow-hidden`} style={{ fontFamily: 'Roboto, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif' }}>
                                      {msg.message_type === 'poll' ? 'Launched a team poll ↓' :
                                        msg.message_type === 'event' ? 'Scheduled a team event ↓' :
                                          (msg.message_type === 'code_review' || 
                                           msg.decryptedContent?.includes('"type":"code_review_request"') || 
                                           msg.content?.includes('"type":"code_review_request"')) ? 'Requested a code review ↓' :
                                            <ChatTextContent text={msg.is_encrypted && !msg.decryptedContent ? '🔒 Encrypted Message' : (msg.decryptedContent || msg.content)} />}
                                    </div>
                                  )}

                                  {/* Timestamp + edited tag — inside the bubble */}
                                  {editingMessageId !== msg.id && (
                                    <div className={`flex items-center justify-end gap-1 ${msg.message_type === 'image' && !msg.decryptedContent ? 'absolute bottom-2 right-2 bg-black/50 backdrop-blur-sm px-1.5 py-0.5 rounded-md' : 'mt-1 -mb-0.5 ml-6'}`}>
                                      <span className={`font-sans text-[9.5px] whitespace-nowrap leading-none ${msg.message_type === 'image' && !msg.decryptedContent ? 'text-white/90' : isOwn ? 'text-white/55' : 'text-white/40'}`}>
                                        {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                      </span>
                                      {msg.is_edited && (
                                        <span className={`font-sans text-[9.5px] italic whitespace-nowrap leading-none ${msg.message_type === 'image' && !msg.decryptedContent ? 'text-white/90' : isOwn ? 'text-white/55' : 'text-white/40'}`}>(edited)</span>
                                      )}
                                    </div>
                                  )}

                                </motion.div>

                                {/* WhatsApp-style Reactions — below the bubble */}
                                {storeReactions?.[msg.id]?.length > 0 && (
                                  <div className={`flex flex-wrap gap-1 -mt-1 mb-1 ${isOwn ? 'justify-end pr-1' : 'justify-start pl-1'}`}>
                                    {Object.entries(
                                      storeReactions[msg.id].reduce((acc, r) => {
                                        if (!acc[r.emoji]) acc[r.emoji] = []
                                        if (!acc[r.emoji].includes(r.user_id)) acc[r.emoji].push(r.user_id)
                                        return acc
                                      }, {} as Record<string, string[]>)
                                    ).map(([emoji, userIds]) => (
                                      <button 
                                        key={emoji} 
                                        onClick={() => handleToggleReaction(msg.id, emoji)}
                                        className={`group flex items-center gap-1 text-[13px] px-2 py-0.5 rounded-full border shadow-sm transition-all active:scale-95 ${
                                          userIds.includes(currentUserId) 
                                            ? 'bg-[#7B2FFF]/20 border-[#7B2FFF]/50 hover:bg-red-500/10 hover:border-red-500/30' 
                                            : 'bg-[#1e1e1e] border-white/10 hover:bg-[#2a2a2a]'
                                        }`}
                                        title={userIds.includes(currentUserId) ? "Click to remove reaction" : "Click to react"}
                                      >
                                        {userIds.includes(currentUserId) ? (
                                          <>
                                            <span className="group-hover:hidden text-[13px]">{emoji}</span>
                                            <X className="w-3 h-3 hidden group-hover:block text-red-400" />
                                          </>
                                        ) : (
                                          <span className="text-[13px]">{emoji}</span>
                                        )}
                                        <span className={`font-medium text-[11px] ${userIds.includes(currentUserId) ? 'text-[#7B2FFF] group-hover:text-red-400' : 'text-white/60'}`}>
                                          {userIds.length}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}

                                {/* Inline Replies */}
                                {repliesByParent[msg.id]?.length > 0 && (
                                  <div className={`mt-1 flex flex-col ${isOwn ? 'items-end' : 'items-start'} w-full`}>
                                    <button 
                                      onClick={() => setExpandedReplies(prev => ({...prev, [msg.id]: !prev[msg.id]}))}
                                      className="flex items-center gap-1.5 text-[11.5px] font-lexend font-semibold text-yellow-500 hover:text-yellow-400 active:scale-95 transition-all py-1"
                                    >
                                      <Reply className="w-3.5 h-3.5 text-yellow-500" />
                                      <span>{repliesByParent[msg.id].length} {repliesByParent[msg.id].length === 1 ? 'reply' : 'replies'}</span>
                                    </button>
                                    
                                    {expandedReplies[msg.id] && (
                                      <div className={`mt-2 flex flex-col gap-2 w-full max-w-[90%] ${isOwn ? 'items-end' : 'items-start'}`}>
                                        {repliesByParent[msg.id].map((reply: any) => (
                                          <div key={reply.id} className={`flex items-start gap-2 ${reply.sender_id === currentUserId ? 'flex-row-reverse' : 'flex-row'}`}>
                                            <div className="w-6 shrink-0">
                                              <Avatar src={reply.sender?.avatar_url} fallback={reply.sender?.full_name?.[0] || '?'} size="sm" className="!w-6 !h-6" />
                                            </div>
                                            <div className={`bg-white/5 border border-white/10 rounded-xl px-3 py-2 max-w-full ${reply.sender_id === currentUserId ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}>
                                              <div className="flex items-center gap-2 mb-0.5">
                                                <span className="font-lexend font-medium text-[10px] text-white/80">{reply.sender?.full_name}</span>
                                                <span className="font-mona text-[9px] text-white/30">{new Date(reply.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                              </div>
                                              <p className="font-sans text-[12px] text-white/90 whitespace-pre-wrap leading-relaxed break-words">{reply.is_encrypted && !reply.decryptedContent ? '🔒 Encrypted Message' : (reply.decryptedContent || reply.content)}</p>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Specialized Cards */}
                                {msg.message_type === 'poll' && (() => {
                                  const poll = currentPolls.find(p => p.message_id === msg.id)
                                  if (!poll) return null
                                  return (
                                    <div className="mt-3">
                                      <PollCard
                                        id={poll.id}
                                        question={poll.question}
                                        options={pollOptions[poll.id] || []}
                                        responses={pollResponses[poll.id] || []}
                                        currentUserId={currentUserId}
                                        expiresAt={poll.expires_at}
                                        workspaceId={workspace.id}
                                      />
                                    </div>
                                  )
                                })()}

                                {msg.message_type === 'event' && (() => {
                                  const event = currentEvents.find(e => e.message_id === msg.id)
                                  return (
                                    <div className="mt-3">
                                      <MeetingEventCard
                                        eventId={event?.id}
                                        title={event?.title || (msg.is_encrypted && !msg.decryptedContent ? '🔒 Encrypted Message' : msg.decryptedContent) || 'Encrypted Event'}
                                        description={event?.description}
                                        startTime={event?.starts_at || msg.created_at || new Date().toISOString()}
                                        endTime={event?.ends_at}
                                        location={event?.location}
                                        workspaceId={workspace.id}
                                        remindersEnabledAt={event?.reminders_enabled_at}
                                        reminderSentAt={event?.reminder_sent_at}
                                      />
                                    </div>
                                  )
                                })()}
                                {(msg.message_type === 'code_review' || 
                                  (msg.decryptedContent?.includes('"type":"code_review_request"') || 
                                   msg.content?.includes('"type":"code_review_request"'))) && (
                                  <div className="mt-3 w-full max-w-full min-w-0 overflow-hidden">
                                    <CodeReviewRequestCard
                                      message={msg}
                                      currentUserId={currentUserId}
                                      members={members}
                                      workspaceId={workspace.id}
                                    />
                                  </div>
                                )}

                                {/* Rich Link Card rendering removed per user request */}

                                {/* Own message timestamp + edited tag */}
                                {/* Removed as it is now inside the bubble */}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                )
              })}

              <div ref={messagesEndRef} />
            </div>

            {/* Scroll to Bottom Button */}
            {showScrollToBottom && (
              <button
                onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="absolute bottom-[88px] left-4 z-30 w-10 h-10 rounded-full bg-[#1a1a1a] border border-white/15 shadow-xl flex items-center justify-center text-white/70 hover:text-white hover:bg-[#252525] hover:border-white/30 transition-all active:scale-95"
                title="Scroll to latest"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
            )}

            {/* ── BOTTOM INPUT AREA ── */}
            <div className="shrink-0 bg-[#000000] relative">

              {/* Floating typing badge */}
              <AnimatePresence>
                {visibleTypingUsers.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className="absolute -top-12 left-4 lg:left-6 z-20 flex items-center gap-2"
                  >
                    {visibleTypingUsers.slice(0, 3).map(user => (
                      <div
                        key={user.user_id}
                        className="flex items-center gap-2 pl-1 pr-3 py-1.5 rounded-full bg-[#0A0A0A]/95 border border-emerald-500/40 shadow-[0_4px_20px_rgba(16,185,129,0.25)] backdrop-blur-md"
                      >
                        <Avatar
                          src={user.avatar_url || undefined}
                          fallback={user.name?.[0] || '?'}
                          className="w-7 h-7 ring-2 ring-emerald-400/80"
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="font-lexend text-[11px] font-semibold text-emerald-400 truncate max-w-[120px]">
                            {user.name}
                          </span>
                          <span className="font-lexend text-[10px] text-emerald-500/70 flex items-center gap-1">
                            typing
                            <span className="flex gap-0.5">
                              <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.2, repeat: Infinity, delay: 0 }} className="w-1 h-1 rounded-full bg-emerald-400" />
                              <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.2, repeat: Infinity, delay: 0.2 }} className="w-1 h-1 rounded-full bg-emerald-400" />
                              <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.2, repeat: Infinity, delay: 0.4 }} className="w-1 h-1 rounded-full bg-emerald-400" />
                            </span>
                          </span>
                        </div>
                      </div>
                    ))}
                    {visibleTypingUsers.length > 3 && (
                      <div className="px-3 py-1.5 rounded-full bg-[#0A0A0A]/95 border border-emerald-500/40 font-lexend text-[11px] text-emerald-400">
                        +{visibleTypingUsers.length - 3} more
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Reply Banner */}
              <AnimatePresence>
                {replyingToMessage && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="px-6 pt-2 pb-0">
                    <div className="flex items-start justify-between px-3 py-2 bg-black/25 border border-white/5 border-l-[3px] border-l-[#7B2FFF] rounded-r-lg max-w-full">
                      <div className="flex flex-col min-w-0 gap-0.5 flex-1 pr-4">
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Reply className="w-3.5 h-3.5 text-[#7B2FFF] shrink-0" />
                          <span className="font-lexend font-bold text-[11px] text-[#7B2FFF] uppercase tracking-wide">Replying to {replyingToMessage.sender?.full_name || 'Someone'}</span>
                        </div>
                        <p className="font-sans text-[12px] text-white/60 line-clamp-2 break-words leading-snug">
                          {replyingToMessage.is_encrypted && !replyingToMessage.decryptedContent ? '🔒 Encrypted Message' : (replyingToMessage.decryptedContent || replyingToMessage.content)}
                        </p>
                      </div>
                      <button onClick={() => setReplyingToMessage(null)} className="p-1 text-white/40 hover:text-white hover:bg-white/10 rounded transition-colors shrink-0" title="Cancel Reply">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Attached File Banner */}
              <AnimatePresence>
                {attachedFile && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="px-6 pt-2 pb-0">
                    <div className="flex items-center justify-between px-3 py-2 bg-[#7B2FFF]/10 border border-[#7B2FFF]/30 rounded-lg shadow-lg">
                      <div className="flex items-center gap-3 overflow-hidden">
                        {attachedFile.type.startsWith('image/') ? (
                          <div className="w-10 h-10 rounded bg-black/50 overflow-hidden shrink-0 border border-white/10 relative">
                            <img src={URL.createObjectURL(attachedFile)} alt="Attachment" className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded bg-white/5 flex items-center justify-center shrink-0 border border-white/10">
                            <Paperclip className="w-5 h-5 text-[#7B2FFF]" />
                          </div>
                        )}
                        <div className="flex flex-col">
                          <span className="font-lexend font-medium text-[12px] text-white truncate max-w-[200px]">{attachedFile.name || 'Pasted Image'}</span>
                          <span className="font-mona text-[10px] text-white/50">{(attachedFile.size / 1024).toFixed(1)} KB</span>
                        </div>
                      </div>
                      <button onClick={() => setAttachedFile(null)} className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-md transition-colors" title="Remove attachment">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>


              {/* Reply Banner */}
              {!isReadOnly && (
                <div className="border-t border-white/8 p-2 lg:p-3 px-2 lg:px-6 flex items-end gap-1.5 lg:gap-3 mt-1 pb-4 lg:pb-3">
                  <div className="flex-1 min-h-[44px] lg:min-h-12.5 bg-white/5 lg:bg-[#0A0A0A] border border-white/8 rounded-[20px] px-1 lg:px-2 py-1 flex items-end focus-within:border-white/20 focus-within:bg-[#111111] transition-colors relative">
                  {/* Attachment Popover */}
                  <Popover.Root>
                    <Popover.Trigger asChild>
                      <div className="flex items-center justify-center p-1.5 lg:p-2 text-white/40 hover:text-white cursor-pointer transition-all hover:scale-110 pb-1.5 lg:pb-2.5 relative group">
                        {isUploading ? (
                          <span className="w-4 h-4 lg:w-4.5 lg:h-4.5 border-2 border-white/30 border-t-brand-purple rounded-full animate-spin" />
                        ) : (
                          <Paperclip className="w-5 h-5 lg:w-4.5 lg:h-4.5 max-h-[20px] group-hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.3)] transition-all" />
                        )}
                      </div>
                    </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content
                      className="z-50 bg-[#0A0A0A]/95 backdrop-blur-xl border border-white/10 rounded-[20px] p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] w-55 animate-in fade-in slide-in-from-bottom-4 zoom-in-95 duration-200"
                      sideOffset={12}
                      side="top"
                      align="start"
                    >
                        <div className="flex flex-col gap-1.5">
                          <Popover.Close asChild>
                            <button
                              onClick={() => { if (!isUploading) fileInputRef.current?.click() }}
                              className="flex items-center gap-3.5 px-3 py-3 hover:bg-white/8 rounded-xl text-[14px] font-mona text-white/90 transition-all group/item"
                            >
                              <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20 group-hover/item:scale-110 transition-transform">
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></svg>
                              </div>
                              <div className="flex flex-col items-start translate-y-0.5">
                                <span className="font-bold">Gallery</span>
                                <span className="text-[10px] text-white/30 uppercase tracking-wider font-jetbrains">Share files</span>
                              </div>
                            </button>
                          </Popover.Close>

                          <Popover.Close asChild>
                            <button
                              onClick={() => {
                                if (!canManageEventsAndPolls) {
                                  toast.error('Only workspace owners and admins can create polls.')
                                  return
                                }
                                setIsCreatePollOpen(true)
                              }}
                              className="flex items-center gap-3.5 px-3 py-3 hover:bg-white/8 rounded-xl text-[14px] font-mona text-white/90 transition-all group/item"
                            >
                              <div className="w-10 h-10 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20 group-hover/item:scale-110 transition-transform">
                                <BarChart3 className="w-5 h-5" />
                              </div>
                              <div className="flex flex-col items-start translate-y-0.5">
                                <span className="font-bold">Polls</span>
                                {canManageEventsAndPolls ? (
                                  <span className="text-[10px] text-white/30 uppercase tracking-wider font-jetbrains">Real-time vote</span>
                                ) : (
                                  <span className="text-[10px] text-red-500/40 uppercase tracking-wider font-jetbrains">Admin Only</span>
                                )}
                              </div>
                            </button>
                          </Popover.Close>

                          <Popover.Close asChild>
                            <button
                              onClick={() => {
                                if (!canManageEventsAndPolls) {
                                  toast.error('Only workspace owners and admins can schedule events.')
                                  return
                                }
                                setIsCreateEventOpen(true)
                              }}
                              className="flex items-center gap-3.5 px-3 py-3 hover:bg-white/8 rounded-xl text-[14px] font-mona text-white/90 transition-all group/item"
                            >
                              <div className="w-10 h-10 rounded-full bg-pink-500/10 text-pink-400 flex items-center justify-center border border-pink-500/20 group-hover/item:scale-110 transition-transform">
                                <CalendarDays className="w-5 h-5" />
                              </div>
                              <div className="flex flex-col items-start translate-y-0.5">
                                <span className="font-bold">Events</span>
                                {canManageEventsAndPolls ? (
                                  <span className="text-[10px] text-white/30 uppercase tracking-wider font-jetbrains">Live meetings</span>
                                ) : (
                                  <span className="text-[10px] text-red-500/40 uppercase tracking-wider font-jetbrains">Admin Only</span>
                                )}
                              </div>
                            </button>
                          </Popover.Close>
                        </div>
                      </Popover.Content>
                    </Popover.Portal>
                  </Popover.Root>

                  <input
                    type="file"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,text/csv,application/zip,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/javascript,text/typescript,application/json,text/markdown"
                  />
                  <div className="hidden md:flex items-center gap-0.5 self-center mr-1 border-r border-white/10 pr-2">
                    <button type="button" onClick={() => insertFormatting('**')} className="p-1.5 text-white/45 hover:text-white hover:bg-white/10 rounded" title="Bold"><Bold className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('_')} className="p-1.5 text-white/45 hover:text-white hover:bg-white/10 rounded" title="Italic"><Italic className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('~~')} className="p-1.5 text-white/45 hover:text-white hover:bg-white/10 rounded" title="Strikethrough"><Strikethrough className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('`')} className="p-1.5 text-white/45 hover:text-amber-200 hover:bg-white/10 rounded" title="Inline code"><Code2 className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('- ', '')} className="p-1.5 text-white/45 hover:text-white hover:bg-white/10 rounded" title="List"><List className="w-3.5 h-3.5" /></button>
                  </div>
                    <textarea
                      ref={chatInputRef}
                      value={inputText}
                      onChange={e => handleInputChange(e.target.value)}
                      onBlur={() => emitTyping(false)}
                      onKeyDown={handleKeyDown}
                      onPaste={handlePaste}
                      placeholder="Type a message..."
                      className="flex-1 bg-transparent border-none outline-none font-sans text-[14px] md:text-[16px] lg:text-[17px] resize-none max-h-50 min-h-[30px] lg:min-h-6 py-2 px-1 text-white/90 placeholder-white/40 custom-scrollbar mt-0.5"
                      style={{ height: `${Math.min(Math.max(inputText.split('\n').length * 24, 24), 200)}px` }}
                    />

                  {/* Emoji Popover */}
                  <Popover.Root>
                    <Popover.Trigger asChild>
                      <button className="hidden sm:flex items-center justify-center p-1.5 lg:p-2 text-white/40 hover:text-white cursor-pointer transition-colors pb-1.5 lg:pb-2.5 outline-none">
                        <Smile className="w-5 h-5 lg:w-4.5 lg:h-4.5 max-h-[20px]" />
                      </button>
                    </Popover.Trigger>
                    <Popover.Portal>
                      <Popover.Content
                        className="z-50 bg-[#0A0A0A] border border-white/10 rounded-xl p-3 shadow-2xl w-80 animate-in fade-in slide-in-from-bottom-2 select-none"
                        sideOffset={10}
                      >
                        {/* Emoji Search */}
                        <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white/5 border border-white/10 rounded-lg mb-2">
                          <Search className="w-4 h-4 text-white/40 shrink-0" />
                          <input
                            type="text"
                            placeholder="Search emojis..."
                            value={emojiSearch}
                            onChange={(e) => setEmojiSearch(e.target.value)}
                            className="bg-transparent border-none outline-none text-xs text-white placeholder-white/30 flex-1 w-full"
                          />
                          {emojiSearch && (
                            <button
                              onClick={() => setEmojiSearch('')}
                              className="text-white/40 hover:text-white text-xs font-bold"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        {/* Emoji Categories Row */}
                        <div className="flex gap-1 overflow-x-auto pb-2 mb-2 scrollbar-none border-b border-white/5">
                          {EMOJI_CATEGORIES.map(cat => (
                            <button
                              key={cat.id}
                              onClick={() => {
                                setActiveEmojiTab(cat.id);
                                setEmojiSearch('');
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-medium transition-all ${
                                activeEmojiTab === cat.id
                                  ? 'bg-[#7B2FFF] text-white'
                                  : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              {cat.name}
                            </button>
                          ))}
                        </div>

                        {/* Scrollable Emojis Grid */}
                        <div className="overflow-y-auto max-h-48 grid grid-cols-6 gap-1 pr-1 custom-scrollbar scroll-smooth">
                          {filteredEmojis.map(emoji => (
                            <button
                              key={`${emoji.category}-${emoji.char}`}
                              onClick={() => {
                                setInputText(prev => prev + emoji.char);
                                chatInputRef.current?.focus();
                              }}
                              title={emoji.name}
                              className="w-9 h-9 flex items-center justify-center hover:bg-white/10 rounded-lg text-xl transition-all duration-150 hover:scale-110 active:scale-95"
                            >
                              {emoji.char}
                            </button>
                          ))}
                          {filteredEmojis.length === 0 && (
                            <div className="col-span-6 py-6 text-center text-xs text-white/40 font-jetbrains">
                              No emojis found
                            </div>
                          )}
                        </div>
                      </Popover.Content>
                    </Popover.Portal>
                  </Popover.Root>

                  <button
                    onClick={handleAtClick}
                    className="hidden sm:flex items-center justify-center p-1.5 lg:p-2 text-white/40 hover:text-white cursor-pointer transition-colors pb-1.5 lg:pb-2.5 mr-1 outline-none"
                  >
                    <AtSign className="w-5 h-5 lg:w-4.5 lg:h-4.5 max-h-[20px]" />
                  </button>
                </div>

                <button
                  onClick={handleSend}
                  disabled={isSending || !inputText.trim()}
                  className="bg-[#7B2FFF] hover:bg-[#6A25E8] disabled:opacity-50 disabled:hover:bg-[#7B2FFF] w-11 h-11 lg:w-12.5 lg:h-12.5 shrink-0 rounded-full lg:rounded-lg flex items-center justify-center text-white transition-all transform active:scale-95 shadow-lg shadow-brand-purple/20 mb-0.5"
                >
                  {isSending ? (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Send className="w-4.5 h-4.5 lg:w-5 lg:h-5 -ml-0.5 mt-0.5" />
                  )}
                </button>
              </div>
              )}

              {/* E2EE Trust Footer */}
              <div className="border-t border-white/4 py-2 px-6 flex justify-center items-center gap-2 bg-[#050505]">
                <Lock className="w-3 h-3 text-[#333333]" />
                <span className="font-jetbrains text-[11px] text-[#333333]">
                  END-TO-END ENCRYPTED · AES-256-GCM
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ── THREADS TAB ── */}
        {activeTab === 'threads' && (
          <div className="flex-1 overflow-y-auto bg-[radial-gradient(ellipse_at_top,_rgba(34,211,238,.06),transparent_38%),#08090d] p-4 md:p-7 custom-scrollbar relative">
            <div className="mx-auto max-w-5xl">
            <div className="mb-5 flex flex-col gap-4 border-b border-white/[0.06] pb-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="font-jetbrains text-[9px] uppercase tracking-[.22em] text-cyan-200/60">Workspace decisions</p>
                <h3 className="mt-1 font-lexend font-bold text-[20px] md:text-[26px] text-white">Discussion Threads</h3>
                <p className="font-mona text-[11px] md:text-[13px] text-white/40">Focused conversations. Clear ownership. Shippable outcomes.</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative hidden sm:block"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/30" /><input value={threadSearch} onChange={e => setThreadSearch(e.target.value)} placeholder="Search threads, tags..." className="w-52 rounded-lg border border-white/[0.08] bg-black/25 py-2 pl-8 pr-3 font-mona text-[11px] text-white outline-none placeholder:text-white/25 focus:border-cyan-400/35" /></div>
                <div className="flex rounded-lg border border-white/[0.08] bg-black/25 p-0.5"><button onClick={() => setThreadView('list')} className={`rounded p-1.5 ${threadView === 'list' ? 'bg-cyan-400/15 text-cyan-100' : 'text-white/35'}`}><List className="h-3.5 w-3.5" /></button><button onClick={() => setThreadView('grid')} className={`rounded p-1.5 ${threadView === 'grid' ? 'bg-cyan-400/15 text-cyan-100' : 'text-white/35'}`}><LayoutGrid className="h-3.5 w-3.5" /></button></div>
              {!isReadOnly && (
                <button
                  onClick={() => setIsNewThreadOpen(true)}
                  className="flex items-center gap-2 px-3 md:px-4 py-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white hover:from-violet-500 hover:to-cyan-500 rounded-lg font-mona text-[11px] md:text-[13px] transition-colors shadow-lg shadow-cyan-950/50"
                >
                  <Plus className="w-3 h-3 md:w-4 md:h-4" /> New Thread
                </button>
              )}
              </div>
            </div>

            <div className="mb-5 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {([['all', 'All threads'], ['open', 'Open'], ['in_discussion', 'In discussion'], ['converted_to_task', 'Linked tasks'], ['resolved', 'Resolved']] as const).map(([value, label]) => <button key={value} onClick={() => setThreadFilter(value)} className={`shrink-0 rounded-lg border px-3 py-1.5 font-jetbrains text-[9px] uppercase tracking-wider transition ${threadFilter === value ? 'border-cyan-400/40 bg-cyan-400/12 text-cyan-100' : 'border-white/[0.07] bg-white/[0.025] text-white/40 hover:text-white/70'}`}>{label} <span className="ml-1 text-white/80">{value === 'all' ? currentThreads.length : currentThreads.filter(t => (t.workflow_status || (t.is_resolved ? 'resolved' : 'open')) === value).length}</span></button>)}
            </div>

            {visibleThreads.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                  <Hash className="w-7 h-7 text-white/30" />
                </div>
                <p className="font-lexend font-medium text-white/60 mb-1">No threads yet</p>
                <p className="font-mona text-[13px] text-white/30">Start a focused discussion to collaborate better.</p>
              </div>
            ) : (
              <div className={threadView === 'grid' ? 'grid grid-cols-1 xl:grid-cols-2 gap-x-8 gap-y-0' : 'divide-y divide-white/[0.06]'}>
                {visibleThreads.map(thread => (
                  <div
                    key={thread.id}
                    onClick={() => setSelectedThreadId(thread.id)}
                    className={`flex items-start gap-3 md:gap-4 py-5 transition-all cursor-pointer group ${threadView === 'grid' ? 'border-b border-white/[0.06]' : ''} hover:bg-cyan-400/[0.025]`}
                  >
                    <div className="w-2 h-2 rounded-full bg-cyan-400/60 mt-2.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2 md:gap-3">
                          <h4 className="font-lexend font-semibold text-[13px] md:text-[15px] text-white group-hover:text-cyan-100 transition-colors">{thread.title}</h4>
                          <span className={`text-[9px] font-bold font-jetbrains uppercase tracking-wider px-1.5 py-0.5 rounded border ${thread.workflow_status === 'resolved' || thread.is_resolved ? 'bg-emerald-400/10 border-emerald-400/20 text-emerald-200' : thread.linked_task_id ? 'bg-violet-400/10 border-violet-400/20 text-violet-200' : 'bg-cyan-400/10 border-cyan-400/20 text-cyan-100'}`}>{thread.workflow_status?.replaceAll('_', ' ') || 'Open'}</span>
                        </div>
                        <span className="font-mona text-[10px] md:text-[12px] text-white/20">{new Date(thread.created_at).toLocaleDateString()}</span>
                      </div>
                      {thread.body && (
                        <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0] whitespace-pre-wrap break-words mb-2">{thread.body}</p>
                      )}
                      {thread.tags && thread.tags.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1">
                          {thread.tags.slice(0, 4).map(tag => <span key={tag} className="rounded bg-white/[0.05] px-1.5 py-0.5 font-jetbrains text-[9px] text-white/45">#{tag}</span>)}
                        </div>
                      )}
                      <div className="mb-2 flex -space-x-1.5">{[members.find(member => member.user_id === thread.created_by), ...members.filter(member => member.user_id !== thread.created_by).slice(0, 2)].filter(Boolean).map((member: any) => <Avatar key={member.user_id} src={member.user?.avatar_url} fallback={member.user?.full_name?.[0] || '?'} size="sm" className="!h-5 !w-5 border border-[#08090d]" />)}</div>
                      <div className="flex items-center gap-4 font-mona text-[10px] md:text-[12px] text-white/30">
                        <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" /> {thread.reply_count} {thread.reply_count === 1 ? 'reply' : 'replies'}</span>
                        <span>·</span>
                        <span>Last active recently</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>
        )}

        {/* ── LINKS TAB ── */}
        {activeTab === 'links' && (
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 lg:mb-6">
              <div>
                <h3 className="font-lexend font-bold text-[15px] md:text-[22px] text-white tracking-tight">Resource Library</h3>
                <p className="font-mona text-[10px] md:text-[13px] text-[#A0A0A0]">All workspace links</p>
              </div>


              <div className="flex items-center gap-3">
                <div className="relative group min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20 group-focus-within:text-brand-purple transition-colors" />
                  <input
                    type="text"
                    placeholder="Filter links..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-9 bg-white/3 border border-white/8 rounded-lg pl-9 pr-4 font-mona text-[13px] text-white focus:outline-none focus:border-brand-purple/40 focus:bg-white/5 transition-all"
                  />
                </div>

                {!isReadOnly && (
                  <button
                    onClick={() => setIsShareLinkOpen(true)}
                    className="h-9 px-4 flex items-center gap-2 text-[13px] font-lexend font-semibold bg-brand-purple hover:bg-brand-purple/80 text-white rounded-lg transition-all shadow-lg shadow-brand-purple/20"
                  >
                    <Plus className="w-4 h-4" /> Share Link
                  </button>
                )}
              </div>
            </div>

            {currentSharedLinks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                  <Share2 className="w-7 h-7 text-white/30" />
                </div>
                <p className="font-lexend font-medium text-white/60 mb-1">No links shared yet</p>
                <p className="font-mona text-[13px] text-white/30">Share repositories, docs, or meetings here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentSharedLinks.map(link => (
                  <div
                    key={link.id}
                    className="group bg-white/2 border border-white/6 rounded-xl overflow-hidden hover:border-white/15 hover:bg-white/4 transition-all flex flex-col"
                  >
                    <div className="p-4 flex-1">
                      <div className="flex items-center justify-between mb-3">
                        <div className="p-2 rounded-lg bg-white/5 border border-white/5">
                          <LinkIcon type={link.link_type} url={link.url} />
                        </div>
                        <span className="font-jetbrains text-[10px] text-white/20 uppercase tracking-widest">{link.link_type}</span>
                      </div>
                      <h4 className="font-lexend font-semibold text-[13px] md:text-[15px] text-white line-clamp-1 mb-1">{link.title || 'Shared Resource'}</h4>
                      <p className="font-mona text-[10px] md:text-[12px] text-brand-purple truncate mb-3">{link.url}</p>

                      {link.description && (
                        <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0] line-clamp-2 bg-black/20 p-2 rounded-lg border border-white/2 mb-3 italic">
                          "{link.description}"
                        </p>
                      )}
                    </div>
                    <div className="px-4 py-3 bg-white/2 border-t border-white/4 flex items-center justify-between">
                      <span className="font-mona text-[11px] text-white/20">{new Date(link.created_at).toLocaleDateString()}</span>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[12px] font-mona text-white/60 hover:text-white transition-colors flex items-center gap-1"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── POLLS TAB ── */}
        {activeTab === 'polls' && (
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-lexend font-bold text-[18px] md:text-[22px] text-white">Active Polls</h3>
                <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0]">Gather feedback from the team in real-time</p>
              </div>
              <button
                onClick={() => {
                  if (!canManageEventsAndPolls) {
                    toast.error('Only workspace owners and admins can create polls.')
                    return
                  }
                  setIsCreatePollOpen(true)
                }}
                className="flex items-center gap-2 h-9 px-4 bg-amber-500 hover:bg-amber-400 text-black font-lexend font-bold text-[13px] rounded-lg transition-all shadow-lg shadow-amber-500/10"
              >
                <Plus className="w-4 h-4" /> New Poll
              </button>
            </div>

            {currentPolls.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-amber-500/50">
                  <BarChart3 className="w-7 h-7" />
                </div>
                <p className="font-lexend font-medium text-white/60 mb-1">No polls yet</p>
                <p className="font-mona text-[13px] text-white/30">Owners and Admins can create polls to get team feedback.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {currentPolls.map(poll => (
                  <PollCard
                    key={poll.id}
                    id={poll.id}
                    question={poll.question}
                    options={pollOptions[poll.id] || []}
                    responses={pollResponses[poll.id] || []}
                    currentUserId={currentUserId}
                    expiresAt={poll.expires_at}
                    workspaceId={workspace.id}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── EVENTS TAB ── */}
        {activeTab === 'events' && (
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <div className="flex items-center justify-between mb-4 lg:mb-6">
              <div>
                <h3 className="font-lexend font-bold text-[15px] md:text-[22px] text-white tracking-tight">Team Schedule</h3>
                <p className="font-mona text-[10px] md:text-[13px] text-[#A0A0A0]">Meetings & deadlines</p>
              </div>

              <button
                onClick={() => {
                  if (!canManageEventsAndPolls) {
                    toast.error('Only workspace owners and admins can schedule events.')
                    return
                  }
                  setIsCreateEventOpen(true)
                }}
                className="flex items-center gap-2 h-9 px-4 bg-indigo-500 hover:bg-indigo-400 text-white font-lexend font-bold text-[13px] rounded-lg transition-all shadow-lg shadow-indigo-500/10"
              >
                <Plus className="w-4 h-4" /> Add Event
              </button>
            </div>

            {currentEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-indigo-400/50">
                  <CalendarDays className="w-7 h-7" />
                </div>
                <p className="font-lexend font-medium text-white/60 mb-1">No events scheduled</p>
                <p className="font-mona text-[13px] text-white/30">Plan your team syncs and deadlines here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {currentEvents.map(event => (
                  <MeetingEventCard
                    key={event.id}
                    eventId={event.id}
                    title={event.title}
                    description={event.description}
                    startTime={event.starts_at}
                    endTime={event.ends_at}
                    location={event.location}
                    workspaceId={workspace.id}
                    remindersEnabledAt={event.reminders_enabled_at}
                    reminderSentAt={event.reminder_sent_at}
                  />
                ))}
              </div>
            )}
          </div>
        )}
 
      </div>

      {/* ── Lightbox ── */}
      <AnimatePresence>
        {lightboxImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
            onClick={() => setLightboxImg(null)}
          >
            <button className="absolute top-6 right-6 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
            <motion.img
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              src={lightboxImg}
              alt="Enlarged"
              className="max-w-[90vw] max-h-[90vh] object-contain rounded-xl border border-white/4 shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Thread Detail Overlay ── */}
      <AnimatePresence>
        {selectedThreadId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 backdrop-blur-md md:items-center md:p-4"
            onClick={() => setSelectedThreadId(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              className="bg-[#050608] border border-cyan-500/20 w-full max-w-[1480px] h-[94dvh] md:h-[86vh] rounded-lg shadow-[0_32px_64px_-16px_rgba(6,182,212,0.15)] overflow-hidden flex flex-col md:grid md:grid-cols-[32%_46%_22%] relative font-lexend"
              onClick={(e) => e.stopPropagation()}
            >
              {(() => {
                const thread = currentThreads.find(t => t.id === selectedThreadId)
                if (!thread) return null
                const replies = (threadReplies && threadReplies[selectedThreadId]) || []

                return (
                  <>
                    <button
                      onClick={() => setSelectedThreadId(null)}
                      className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.05] text-white/45 transition-all hover:border-white/15 hover:bg-white/[0.08] hover:text-white"
                      aria-label="Close thread"
                    >
                      <X className="h-4 w-4" />
                    </button>

                    {/* Left partition: original thread context */}
                    <section className="flex min-h-0 flex-col overflow-hidden border-b border-cyan-500/10 bg-cyan-500/[0.035] md:border-b-0 md:border-r">
                      <div className="shrink-0 px-5 pb-4 pt-5 md:px-6 md:pt-7">
                        <div className="mb-4 flex items-center gap-2 text-cyan-300 font-jetbrains text-[9px] uppercase tracking-[0.22em] font-bold">
                          <MessageSquare className="w-3 h-3" />
                          Discussion Thread
                        </div>
                        <h3 className="font-lexend font-bold text-[18px] md:text-[22px] text-white leading-tight break-words">{thread.title}</h3>
                      </div>
                      <div className="flex-1 overflow-y-auto px-5 pb-5 md:px-6 custom-scrollbar" data-lenis-prevent>
                        {thread.body && (
                          <div>
                            <p className={`font-mona text-[13px] md:text-[14px] text-white/55 leading-7 whitespace-pre-wrap break-words ${threadBodyExpanded ? '' : 'line-clamp-2 md:line-clamp-none'}`}>{thread.body}</p>
                            <button onClick={() => setThreadBodyExpanded(v => !v)} className="mt-1 text-[10px] font-jetbrains text-cyan-400/70 hover:text-cyan-300 transition-colors md:hidden">{threadBodyExpanded ? '▲ Less' : '▼ More'}</button>
                          </div>
                        )}
                        <div className="mt-5 flex flex-wrap items-center gap-2">
                          <span className={`rounded-md border px-2.5 py-1.5 font-jetbrains text-[9px] uppercase tracking-wider ${thread.workflow_status === 'resolved' ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200' : thread.workflow_status === 'converted_to_task' ? 'border-violet-400/25 bg-violet-400/10 text-violet-200' : 'border-cyan-400/25 bg-cyan-400/10 text-cyan-100'}`}>{thread.workflow_status?.replaceAll('_', ' ') || 'open'}</span>
                          {thread.tags?.map(tag => <span key={tag} className="rounded-md bg-white/[0.06] px-2 py-1.5 font-jetbrains text-[9px] text-white/55">#{tag}</span>)}
                        </div>
                        <div className="mt-5 flex flex-wrap gap-2">
                          {thread.linked_task_id ? <button onClick={() => onTabChange?.('tasks')} className="flex items-center gap-1.5 rounded-lg border border-violet-400/25 bg-violet-400/10 px-3 py-2 text-[11px] font-lexend text-violet-100 hover:bg-violet-400/20"><CheckSquare className="h-3.5 w-3.5" /> View linked task</button> : <button onClick={() => convertThreadToTask(thread.id)} className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-[11px] font-lexend font-bold text-black hover:bg-cyan-300"><Plus className="h-3.5 w-3.5" /> Create task</button>}
                          {thread.workflow_status !== 'resolved' && <button onClick={() => updateThreadWorkflow(thread.id, { workflow_status: 'resolved' })} className="rounded-lg border border-white/10 px-3 py-2 text-[11px] font-lexend text-white/60 hover:bg-white/10">Resolve</button>}
                        </div>
                        {thread.decision_reply_id && (() => {
                          const decision = replies.find(reply => reply.id === thread.decision_reply_id)
                          const isAuthorized = members.some(m => m.user_id === currentUserId && (m.role === 'owner' || m.role === 'admin'))
                          return decision ? (
                            <div className="mt-5 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3">
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-[9px] font-jetbrains uppercase tracking-widest text-amber-200"><Sparkles className="h-3 w-3" /> Accepted decision</div>
                                {isAuthorized && <button onClick={() => updateThreadWorkflow(thread.id, { decision_reply_id: null })} className="text-[9px] font-jetbrains text-red-400/70 hover:text-red-300 transition-colors shrink-0">✕ Remove decision</button>}
                              </div>
                              <p className={`font-mona text-[12px] leading-relaxed text-white/80 whitespace-pre-wrap break-words ${decisionExpanded ? '' : 'line-clamp-2'}`}>{decision.content}</p>
                              <button onClick={() => setDecisionExpanded(v => !v)} className="mt-1 text-[10px] font-jetbrains text-amber-400/70 hover:text-amber-300 transition-colors">{decisionExpanded ? '▲ Less' : '▼ More'}</button>
                            </div>
                          ) : null
                        })()}
                      </div>
                    </section>

                    {/* Middle partition: replies */}
                    <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#080808] to-[#050505]">
                      <div className="shrink-0 border-b border-white/[0.06] px-5 py-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-jetbrains text-[9px] uppercase tracking-[.18em] text-cyan-200/60">Replies</p>
                          <span className="font-mono text-[10px] text-white/35">{replies.length} comments</span>
                        </div>
                      </div>
                      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-5 custom-scrollbar" data-lenis-prevent>
                        {replies.length === 0 ? (
                          <div className="py-20 text-center">
                            <div className="w-12 h-12 rounded-lg bg-white/3 border border-white/6 flex items-center justify-center mx-auto mb-4">
                              <Reply className="w-5 h-5 text-white/20" />
                            </div>
                            <p className="font-mona text-[13px] text-white/25">No replies yet.</p>
                          </div>
                        ) : (
                          replies.map(reply => (
                            <div key={reply.id} className="relative flex gap-4 py-4 pl-3 group before:absolute before:bottom-0 before:left-[24px] before:top-8 before:w-px before:rounded-full before:bg-cyan-300/20 last:before:hidden">
                              <div className="shrink-0 transition-transform group-hover:scale-105">
                                <Avatar
                                  src={reply.sender?.avatar_url}
                                  fallback={reply.sender?.full_name?.[0] || '?'}
                                  size="sm"
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="mb-1.5 flex items-center justify-between gap-3">
                                  <span className="font-lexend font-semibold text-[12px] md:text-[14px] text-white/90">{reply.sender?.full_name}</span>
                                  <span className="shrink-0 font-mona text-[9px] md:text-[10px] text-white/25">{new Date(reply.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                                <div className="py-1 pr-3">
                                  <div className="font-mona text-[12.5px] md:text-[13.5px] text-white/80 whitespace-pre-wrap leading-7 break-words"><ChatTextContent text={reply.content} /></div>
                                  <div className="mt-2 flex flex-wrap gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                                    {!thread.decision_reply_id && <button onClick={() => updateThreadWorkflow(thread.id, { decision_reply_id: reply.id })} className="text-[9px] font-jetbrains text-amber-200/75 hover:text-amber-100">Pin as decision</button>}
                                    {thread.linked_task_id && <button onClick={() => addReplyAsSubtask(thread.id, reply.content)} className="text-[9px] font-jetbrains text-cyan-200/75 hover:text-cyan-100">Add as subtask</button>}
                                    {(reply.sender_id === currentUserId || members.some(member => member.user_id === currentUserId && (member.role === 'owner' || member.role === 'admin'))) && <button onClick={() => deleteThreadReply(thread.id, reply.id)} className="text-[9px] font-jetbrains text-red-300/75 hover:text-red-200">Delete</button>}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="shrink-0 border-t border-white/5 bg-[#080808] px-5 py-4">
                        <div className="bg-white/3 border border-white/8 rounded-lg p-2.5 flex flex-col gap-2 focus-within:border-cyan-500/30 transition-colors">
                          <textarea
                            value={threadMessage}
                            onChange={e => setThreadMessage(e.target.value)}
                            placeholder="Write a reply..."
                            className="w-full bg-transparent border-none outline-none font-mona text-[13px] text-white px-3 py-1.5 resize-none min-h-[64px] max-h-[140px] custom-scrollbar"
                          />
                          <div className="flex justify-end">
                            <button
                              onClick={handleSendThreadReply}
                              disabled={threadIsSending || !threadMessage.trim()}
                              className="h-8 px-4 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-30 disabled:hover:bg-cyan-600 text-[11px] font-lexend font-bold text-white rounded-lg transition-all shadow-lg shadow-cyan-500/10 active:scale-95"
                            >
                              {threadIsSending ? 'Sending...' : 'Reply'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* Right partition: workflow metadata */}
                    <aside className="hidden min-h-0 overflow-y-auto border-l border-white/[0.06] bg-[#080b10] p-5 md:block custom-scrollbar" data-lenis-prevent>
                      <p className="font-jetbrains text-[9px] uppercase tracking-[.18em] text-cyan-200/60">Thread details</p>
                      <h4 className="mt-5 font-lexend text-base text-white">Discussion workflow</h4>
                      <div className="mt-5 space-y-5 text-[12px] font-mona">
                        <div className="flex items-center justify-between gap-4 text-white/45"><span>Status</span><span className="rounded-md bg-cyan-400/10 px-2.5 py-1.5 text-cyan-100">{thread.workflow_status?.replaceAll('_', ' ') || 'Open'}</span></div>
                        <div className="flex items-center justify-between gap-4 text-white/45"><span>Replies</span><span className="text-white/85">{thread.reply_count}</span></div>
                        <div className="border-t border-white/[0.06] pt-5"><p className="mb-3 text-[9px] uppercase tracking-wider text-white/35">Tags</p><div className="flex flex-wrap gap-1.5">{thread.tags?.length ? thread.tags.map(tag => <span key={tag} className="rounded-md bg-white/[0.06] px-2 py-1.5 text-white/60">#{tag}</span>) : <span className="text-white/25">No tags</span>}</div></div>
                        <div className="border-t border-white/[0.06] pt-5"><p className="mb-3 text-[9px] uppercase tracking-wider text-white/35">Participants</p><div className="flex -space-x-2">{[members.find(member => member.user_id === thread.created_by), ...members.filter(member => member.user_id !== thread.created_by).slice(0, 5)].filter(Boolean).map((member: any) => <Avatar key={member.user_id} src={member.user?.avatar_url} fallback={member.user?.full_name?.[0] || '?'} size="sm" className="border-2 border-[#0a0c10]" />)}</div></div>
                      </div>
                    </aside>
                  </>
                )
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── New Thread Modal ── */}
      <Dialog.Root open={isNewThreadOpen} onOpenChange={setIsNewThreadOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-in fade-in" />
          <Dialog.Content className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[480px] bg-[#0A0A0A] border border-white/10 rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-5">
              <div>
                <Dialog.Title className="font-lexend font-bold text-[20px] text-white">New Thread</Dialog.Title>
                <p className="font-mona text-[13px] text-[#A0A0A0]">Start a focused discussion</p>
              </div>
              <Dialog.Close asChild>
                <button className="p-2 text-white/30 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block font-mona text-[12px] text-white/50 mb-1.5 uppercase tracking-wider">Title *</label>
                <input
                  type="text"
                  value={newThreadTitle}
                  onChange={e => setNewThreadTitle(e.target.value)}
                  placeholder="e.g. API Integration Discussion"
                  maxLength={200}
                  className="w-full bg-white/5 border border-white/8 rounded-lg px-4 py-3 font-mona text-white text-[14px] placeholder-white/25 focus:outline-none focus:border-white/20 transition-colors"
                />
              </div>
              <div>
                <label className="block font-mona text-[12px] text-white/50 mb-1.5 uppercase tracking-wider">Description (optional)</label>
                <textarea
                  value={newThreadBody}
                  onChange={e => setNewThreadBody(e.target.value)}
                  placeholder="Add context or questions for the team..."
                  rows={3}
                  maxLength={1000}
                  className="w-full bg-white/5 border border-white/8 rounded-lg px-4 py-3 font-mona text-white text-[14px] placeholder-white/25 focus:outline-none focus:border-white/20 transition-colors resize-none"
                />
              </div>
              <div>
                <label className="block font-mona text-[12px] text-white/50 mb-1.5 uppercase tracking-wider">Tags</label>
                <input value={newThreadTags} onChange={e => setNewThreadTags(e.target.value)} placeholder="architecture, bug, feature" className="w-full bg-white/5 border border-white/8 rounded-lg px-4 py-2.5 font-mona text-white text-[13px] placeholder-white/25 focus:outline-none focus:border-cyan-400/40 transition-colors" />
              </div>
            </div>

            <div className="flex items-center gap-3 mt-6">
              <Dialog.Close asChild>
                <button className="flex-1 py-3 bg-white/5 border border-white/10 text-white/60 hover:text-white font-mona text-[14px] rounded-xl transition-colors">
                  Cancel
                </button>
              </Dialog.Close>
              <button
                onClick={handleCreateThread}
                disabled={!newThreadTitle.trim() || isCreatingThread}
                className="flex-1 py-3 bg-[#7B2FFF] hover:bg-[#6A25E8] disabled:opacity-50 text-white font-lexend font-semibold text-[14px] rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {isCreatingThread ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Creating…
                  </>
                ) : (
                  <>
                    <Hash className="w-4 h-4" /> Create Thread
                  </>
                )}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ── Workspace Settings Modal ── */}
      <Dialog.Root open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-in fade-in" />
          <Dialog.Content className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[480px] bg-[#0A0A0A] border border-white/10 rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-5">
              <div>
                <Dialog.Title className="font-lexend font-bold text-[20px] text-white">Workspace Settings</Dialog.Title>
                <p className="font-mona text-[13px] text-[#A0A0A0]">{workspace.name}</p>
              </div>
              <Dialog.Close asChild>
                <button className="p-2 text-white/30 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-white/3 border border-white/6 rounded-xl space-y-3">
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Workspace ID</span>
                  <span className="font-jetbrains text-[11px] text-white/50 bg-white/5 px-2 py-0.5 rounded">{workspaceId.slice(0, 8)}…</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Status</span>
                  <span className="font-mona text-[13px] text-[#22C55E] capitalize">{workspace.workspace_status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Tech Domain</span>
                  <span className="font-mona text-[13px] text-white">{workspace.tech_domain}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Project Type</span>
                  <span className="font-mona text-[13px] text-white capitalize">{workspace.project_type.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mona text-[13px] text-[#A0A0A0]">Messages</span>
                  <span className="font-mona text-[13px] text-white">{workspace.message_count ?? 0}</span>
                </div>
              </div>

              <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-xl">
                <p className="font-mona text-[13px] text-red-400/80 mb-3">Danger Zone</p>
                <button
                  onClick={() => {
                    setIsSettingsOpen(false)
                    handleArchive()
                  }}
                  disabled={isArchiving}
                  className="w-full py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 font-mona text-[13px] rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Archive className="w-4 h-4" />
                  {isArchiving ? 'Archiving…' : 'Archive This Workspace'}
                </button>
              </div>
            </div>

            <Dialog.Close asChild>
              <button className="mt-4 w-full py-3 bg-white/5 border border-white/10 text-white/60 hover:text-white font-mona text-[14px] rounded-xl transition-colors">
                Close
              </button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ── Share Link Modal ── */}
      <Dialog.Root open={isShareLinkOpen} onOpenChange={setIsShareLinkOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-in fade-in" />
          <Dialog.Content className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[480px] bg-[#0A0A0A] border border-white/10 rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-5">
              <div>
                <Dialog.Title className="font-lexend font-bold text-[20px] text-white">Share Resource</Dialog.Title>
                <p className="font-mona text-[13px] text-[#A0A0A0]">Drop a link for the team</p>
              </div>
              <Dialog.Close asChild>
                <button className="p-2 text-white/30 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block font-mona text-[12px] text-white/50 mb-1.5 uppercase tracking-wider">URL *</label>
                <div className="relative">
                  <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                  <input
                    type="url"
                    value={shareLinkUrl}
                    onChange={e => setShareLinkUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full bg-white/5 border border-white/8 rounded-xl pl-10 pr-4 py-3 font-mona text-white text-[14px] placeholder-white/25 focus:outline-none focus:border-brand-purple/50 transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mona text-[12px] text-white/50 mb-1.5 uppercase tracking-wider">Message (Optional)</label>
                <textarea
                  value={shareLinkDescription}
                  onChange={e => setShareLinkDescription(e.target.value)}
                  placeholder="Tell the team why you're sharing this..."
                  rows={3}
                  className="w-full bg-white/5 border border-white/8 rounded-xl px-4 py-3 font-mona text-white text-[14px] placeholder-white/25 focus:outline-none focus:border-brand-purple/50 transition-colors resize-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 mt-6">
              <Dialog.Close asChild>
                <button className="flex-1 py-3 bg-white/5 border border-white/10 text-white/60 hover:text-white font-mona text-[14px] rounded-xl transition-colors">
                  Cancel
                </button>
              </Dialog.Close>
              <button
                onClick={handleShareLink}
                disabled={!shareLinkUrl.trim() || isSharingLink}
                className="flex-1 py-3 bg-brand-purple hover:bg-brand-purple/80 disabled:opacity-50 text-white font-lexend font-semibold text-[14px] rounded-xl transition-colors flex items-center justify-center gap-2 shadow-lg shadow-brand-purple/20"
              >
                {isSharingLink ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sharing…
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" /> Share Link
                  </>
                )}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {/* ── Poll & Event Modals ── */}
      <CreatePollModal
        isOpen={isCreatePollOpen}
        onClose={() => setIsCreatePollOpen(false)}
        workspaceId={workspaceId}
        teamKey={teamKey}
        currentUserId={currentUserId}
      />
      <CreateEventModal
        isOpen={isCreateEventOpen}
        onClose={() => setIsCreateEventOpen(false)}
        workspaceId={workspaceId}
        teamKey={teamKey}
        currentUserId={currentUserId}
      />
      <ActivityLogModal
        isOpen={isActivityLogOpen}
        onClose={() => setIsActivityLogOpen(false)}
        workspaceId={workspaceId}
        workspaceName={workspace.name}
      />
      <AnimatePresence>
        {messageToDelete && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setMessageToDelete(null)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 20 }} 
              className="bg-[#111] border border-white/10 rounded-2xl p-6 w-full max-w-sm shadow-2xl relative z-10 flex flex-col gap-4"
            >
              <div className="flex items-center gap-3 text-red-500">
                <Trash className="w-6 h-6" />
                <h3 className="font-lexend text-lg font-bold">Delete Message</h3>
              </div>
              <p className="text-white/70 font-mona text-[14px]">
                Are you sure you want to delete this message? This action cannot be undone.
              </p>
              <div className="flex items-center justify-end gap-3 mt-2">
                <button onClick={() => setMessageToDelete(null)} className="px-4 py-2 rounded-xl text-white/70 hover:text-white hover:bg-white/5 transition-colors font-medium text-[14px]">
                  Cancel
                </button>
                <button onClick={() => confirmDeleteMessage(messageToDelete)} className="px-4 py-2 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all font-bold text-[14px] active:scale-95">
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}

