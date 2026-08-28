'use client'

// ─────────────────────────────────────────────────────────────────────────────
// src/lib/socket/useWorkspaceSocket.ts
//
// Drop-in replacement for useWorkspaceRealtime.ts (Supabase Realtime version).
//
// API surface is IDENTICAL to the old hook — no UI component changes needed:
//   const { isConnected, sendTypingIndicator, broadcastMessage } = useWorkspaceSocket(...)
//
// What changes:
// - Supabase channel → Socket.IO room (join:workspace)
// - Supabase broadcast events → Socket.IO events (same event names)
// - Supabase postgres_changes → Supabase client for DB changes (kept for polls,
//   reactions, members, legal docs — these don't need realtime relay speed)
//
// What is NOT changed:
// - processMessage logic (decrypt, resolve sender, store update) — identical
// - useTeamStore interactions — identical
// - Encryption — zero changes (decryptMessage from existing crypto.ts)
// - Pending decryption queue — identical
// - Presence tracking logic — now via Socket.IO (server handles Redis)
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState, useCallback } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@clerk/nextjs'
import { useTeamStore } from '@/store/useTeamStore'
import { decryptMessage } from '@/lib/encryption/crypto'
import { useSocketContext } from '@/providers/SocketProvider'
import type { WorkspaceMember, MemberWithUser } from '@/types/workspace.types'
import type { LegalDocument } from '@/types/message.types'
import type { Database } from '@/lib/supabase/types'

// ── Types (identical to Supabase version) ─────────────────────────────────────
type MessageRow = Database['public']['Tables']['messages']['Row']
type WorkspaceMemberRow = Database['public']['Tables']['workspace_members']['Row']
type PollRow = Database['public']['Tables']['polls']['Row']
type OptionRow = Database['public']['Tables']['poll_options']['Row']
type EventRow = Database['public']['Tables']['meeting_events']['Row']
type ReactionRow = { id: string; message_id: string; user_id: string; emoji: string; workspace_id?: string; created_at: string }
type LegalDocumentRow = { id: string; workspace_id: string; title: string; content: string; uploaded_by: string; document_name?: string; document_url?: string; document_type?: string; description?: string | null; is_final?: boolean; uploaded_at?: string; created_at?: string }
type PollResponseRow = { id: string; poll_id: string; option_id: string; user_id: string; created_at?: string | null }

// ── Mappers (identical to Supabase version) ───────────────────────────────────
function toWorkspaceMember(row: Record<string, unknown>): MemberWithUser {
  return {
    id: row.id as string,
    workspace_id: row.workspace_id as string,
    user_id: row.user_id as string,
    role: (row.role as WorkspaceMember['role']) ?? 'member',
    status: (row.status as WorkspaceMember['status']) ?? 'active',
    removed_by: (row.removed_by as string | null) ?? null,
    removal_reason: (row.removal_reason as string | null) ?? null,
    removal_scheduled_at: (row.removal_scheduled_at as string | null) ?? null,
    project_role: (row.project_role as string | null) ?? null,
    joined_at: (row.joined_at as string) ?? new Date().toISOString(),
    user: row.user as MemberWithUser['user'],
  }
}

function toLegalDocument(row: LegalDocumentRow): LegalDocument {
  return {
    id: row.id,
    workspace_id: row.workspace_id,
    uploaded_by: row.uploaded_by,
    document_name: row.document_name ?? '',
    document_url: row.document_url ?? '',
    document_type: (row.document_type as LegalDocument['document_type']) ?? 'other',
    description: row.description ?? null,
    is_final: row.is_final ?? false,
    created_at: row.uploaded_at ?? new Date().toISOString(),
  }
}

const DISCONNECT_GRACE_MS = 4000

export interface UseWorkspaceSocketOptions {
  workspaceId: string | null | undefined
  currentUserId: string | null | undefined
  teamKey: CryptoKey | null
  onMemberJoined?: (member: WorkspaceMember) => void
  onMemberLeft?: (member: WorkspaceMember) => void
  onDocumentFinalized?: (doc: LegalDocument) => void
}

export function useWorkspaceSocket({
  workspaceId,
  currentUserId,
  teamKey,
  onMemberJoined,
  onMemberLeft,
  onDocumentFinalized,
}: UseWorkspaceSocketOptions) {
  const { getToken } = useAuth()
  const { socket, isConnected: socketConnected } = useSocketContext()

  // Supabase client is still used for postgres_changes (polls, reactions, members, docs)
  const supabaseChannelRef = useRef<RealtimeChannel | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const teamKeyRef           = useRef(teamKey)
  const onJoinedRef          = useRef(onMemberJoined)
  const onLeftRef            = useRef(onMemberLeft)
  const onFinalizedRef       = useRef(onDocumentFinalized)
  const pendingDecryptionQueue = useRef<Array<{ row: MessageRow; messageId: string }>>([])
  const workspaceMessageIds  = useRef<Set<string>>(new Set())
  const fetchedMembersRef    = useRef<string | null>(null)
  const fetchedDocsRef       = useRef<string | null>(null)

  useEffect(() => {
    teamKeyRef.current     = teamKey
    onJoinedRef.current    = onMemberJoined
    onLeftRef.current      = onMemberLeft
    onFinalizedRef.current = onDocumentFinalized
  })

  // ── Flush pending decryption queue when teamKey arrives ───────────────────
  useEffect(() => {
    if (teamKey && workspaceId && pendingDecryptionQueue.current.length > 0) {
      const queue = [...pendingDecryptionQueue.current]
      pendingDecryptionQueue.current = []
      const { updateMessage } = useTeamStore.getState()
      void (async () => {
        for (const { row, messageId } of queue) {
          const plaintext = await decryptMessage(row.content, teamKey)
          updateMessage(workspaceId, messageId, { decryptedContent: plaintext })
        }
      })()
    }
  }, [teamKey, workspaceId])

  // ── Process incoming chat message (identical to Supabase version) ─────────
  const processMessage = useCallback(async (row: MessageRow): Promise<void> => {
    try {
      const { appendMessage, updateMessage } = useTeamStore.getState()
      if (workspaceMessageIds.current.has(row.id)) return
      workspaceMessageIds.current.add(row.id)

      const resolveSender = async (senderId: string, wsId: string) => {
        const storeMembers = useTeamStore.getState().members[wsId] ?? []
        const found = storeMembers.find(m => m.user?.id === senderId)
        if (found?.user) {
          const memberUser = found.user as typeof found.user & { subscription_tier?: string; developer_plan?: string; is_verified?: boolean; is_admin?: boolean }
          return { id: memberUser.id, full_name: memberUser.full_name, avatar_url: memberUser.avatar_url ?? null, subscription_tier: memberUser.subscription_tier, developer_plan: memberUser.developer_plan, is_verified: memberUser.is_verified, is_admin: memberUser.is_admin }
        }
        try {
          const supabase = createClient()
          // Socket.IO authenticates with Clerk IDs, while messages store the
          // application's UUID. Querying `id` with a Clerk ID causes Supabase
          // to reject the request as an invalid UUID.
          const { data } = await supabase.from('users').select('id, full_name, avatar_url, subscription_tier, developer_plan, is_verified').eq('clerk_id', senderId).maybeSingle()
          const u = data as { id: string; full_name: string; avatar_url: string | null; subscription_tier?: string; developer_plan?: string; is_verified?: boolean; is_admin?: boolean } | null
          if (u) return { id: u.id, full_name: u.full_name, avatar_url: u.avatar_url ?? null, subscription_tier: u.subscription_tier, developer_plan: u.developer_plan, is_verified: u.is_verified, is_admin: u.is_admin }
        } catch { /* swallow */ }
        return { id: senderId, full_name: 'Unknown', avatar_url: null }
      }

      const buildMsg = (plaintext: string | null, sender: { id: string; full_name: string; avatar_url: string | null }) => ({
        ...row,
        is_encrypted: row.is_encrypted ?? false,
        is_deleted: row.is_deleted ?? false,
        decryptedContent: plaintext,
        sender,
        created_at: row.created_at ?? new Date().toISOString(),
      }) as unknown as Parameters<typeof appendMessage>[1]

      if (row.is_system_message || !row.is_encrypted) {
        const sender = await resolveSender(row.sender_id, row.workspace_id)
        appendMessage(row.workspace_id, buildMsg(row.content, sender))
        return
      }

      const key = teamKeyRef.current
      const placeholderSender = { id: row.sender_id, full_name: 'Loading...', avatar_url: null }
      appendMessage(row.workspace_id, buildMsg(null, placeholderSender))

      if (!key) {
        pendingDecryptionQueue.current.push({ row, messageId: row.id })
      } else {
        const plaintext = await decryptMessage(row.content, key)
        updateMessage(row.workspace_id, row.id, { decryptedContent: plaintext })
      }

      const sender = await resolveSender(row.sender_id, row.workspace_id)
      updateMessage(row.workspace_id, row.id, { sender })
    } catch (err) {
      console.error('[useWorkspaceSocket] Failed to process message:', err)
    }
  }, [])

  // ── Connection status with grace timer ────────────────────────────────────
  const setConnected = useCallback((connected: boolean) => {
    if (connected) {
      if (disconnectTimerRef.current) {
        clearTimeout(disconnectTimerRef.current)
        disconnectTimerRef.current = null
      }
      setIsConnected(true)
    } else {
      if (!disconnectTimerRef.current) {
        disconnectTimerRef.current = setTimeout(() => {
          disconnectTimerRef.current = null
          setIsConnected(false)
        }, DISCONNECT_GRACE_MS)
      }
    }
  }, [])

  // ── Socket.IO workspace room + event listeners ─────────────────────────────
  useEffect(() => {
    if (!workspaceId || !socket) return

    workspaceMessageIds.current = new Set()
    pendingDecryptionQueue.current = []

    // A transport reconnect creates a new Socket.IO session. Rejoin on every
    // connect so messages and presence recover without a page refresh.
    const joinWorkspace = () => socket.emit('join:workspace', { workspaceId })

    const onJoined = (payload: { workspaceId: string }) => {
      if (payload.workspaceId === workspaceId) setConnected(true)
    }

    // ── Chat events ──────────────────────────────────────────────────────────
    const onMessage = (row: MessageRow) => {
      if (row.sender_id !== currentUserId) void processMessage(row)
    }

    const onMessageEdited = (data: { id: string; content: string; is_edited: boolean }) => {
      if (!data?.id) return

      void (async () => {
        const key = teamKeyRef.current
        const decryptedContent = key
          ? await decryptMessage(data.content, key)
          : null

        useTeamStore.getState().updateMessage(workspaceId, data.id, {
          content: data.content,
          decryptedContent,
          is_edited: data.is_edited,
        })
      })()
    }

    const onMessageDeleted = (data: { messageId: string }) => {
      if (data?.messageId) useTeamStore.getState().deleteMessage(workspaceId, data.messageId)
    }

    const onReaction = (data: { action: 'added' | 'removed'; message_id: string; reaction?: ReactionRow; id?: string }) => {
      if (!data) return
      if (data.action === 'removed' && data.id) {
        useTeamStore.getState().removeReactionById(data.id)
      } else if (data.action === 'added' && data.reaction) {
        const r = data.reaction
        useTeamStore.getState().addReaction(r.message_id, {
          id: r.id, message_id: r.message_id, user_id: r.user_id, emoji: r.emoji,
          created_at: r.created_at ?? new Date().toISOString(),
        })
      }
    }

    const onTyping = (payload: { user_id: string; name: string; avatar_url: string | null; is_typing: boolean }) => {
      if (!payload || payload.user_id === currentUserId) return
      if (payload.is_typing === false) {
        useTeamStore.getState().removeTypingUser(workspaceId, payload.user_id)
      } else {
        useTeamStore.getState().addTypingUser(workspaceId, { user_id: payload.user_id, name: payload.name, avatar_url: payload.avatar_url ?? null })
      }
    }

    const onPresence = (payload: { onlineUsers: string[] }) => {
      if (payload?.onlineUsers) useTeamStore.getState().setOnlineUsers(workspaceId, payload.onlineUsers)
    }

    const onPollVote = (data: { poll_id: string; responses: unknown }) => {
      if (data?.poll_id && data?.responses) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        useTeamStore.getState().setPollResponses(data.poll_id, data.responses as any)
      }
    }

    socket.on('workspace:joined',          onJoined)
    socket.on('workspace:message',         onMessage)
    socket.on('workspace:message_edited',  onMessageEdited)
    socket.on('workspace:message_deleted', onMessageDeleted)
    socket.on('workspace:reaction',        onReaction)
    socket.on('workspace:typing',          onTyping)
    socket.on('workspace:presence',        onPresence)
    socket.on('workspace:poll_vote',       onPollVote)
    socket.on('connect',                    joinWorkspace)

    if (socket.connected) joinWorkspace()

    return () => {
      socket.off('workspace:joined',          onJoined)
      socket.off('workspace:message',         onMessage)
      socket.off('workspace:message_edited',  onMessageEdited)
      socket.off('workspace:message_deleted', onMessageDeleted)
      socket.off('workspace:reaction',        onReaction)
      socket.off('workspace:typing',          onTyping)
      socket.off('workspace:presence',        onPresence)
      socket.off('workspace:poll_vote',       onPollVote)
      socket.off('connect',                    joinWorkspace)
      setConnected(false)
    }
  }, [workspaceId, socket, currentUserId, processMessage, setConnected])

  // ── Supabase postgres_changes — DB sync for polls/members/docs/reactions ──
  // These events are low-frequency and don't need Socket.IO relay speed.
  // Supabase is kept for these to avoid reimplementing DB-push logic.
  useEffect(() => {
    if (!workspaceId) return
    const supabase = createClient()

    // Fetch initial members
    if (fetchedMembersRef.current !== workspaceId) {
      fetchedMembersRef.current = workspaceId
      supabase
        .from('workspace_members')
        .select(`*, user:users!workspace_members_user_id_fkey (id, clerk_id, full_name, avatar_url, primary_domain, username, subscription_tier, developer_plan, is_verified)`)
        .eq('workspace_id', workspaceId).eq('status', 'active')
        .then(({ data }) => {
          if (data && data.length > 0) useTeamStore.getState().setMembers(workspaceId, data.map(r => toWorkspaceMember(r as unknown as Record<string, unknown>)))
        })
    }

    // Fetch initial legal docs
    if (fetchedDocsRef.current !== workspaceId) {
      fetchedDocsRef.current = workspaceId
      ;(supabase as unknown as { from: (t: string) => { select: (s: string) => { eq: (k: string, v: string) => { order: (k: string, o: { ascending: boolean }) => Promise<{ data: LegalDocumentRow[] | null; error: unknown }> } } } })
        .from('legal_documents').select('*').eq('workspace_id', workspaceId).order('uploaded_at', { ascending: true })
        .then(({ data }) => {
          if (data) useTeamStore.getState().setLegalDocs(workspaceId, data.map(toLegalDocument))
        })
    }

    // JWT refresh for Supabase realtime (polls, members, docs)
    let jwtTimer: ReturnType<typeof setInterval> | null = null
    let isActive = true

    const setupSupabaseAuth = async () => {
      try {
        const token = await getToken({ template: 'supabase', skipCache: true })
        if (token && isActive) await supabase.realtime.setAuth(token)
      } catch { /* silent */ }
    }

    void setupSupabaseAuth()
    jwtTimer = setInterval(() => { void setupSupabaseAuth() }, 55_000)

    // Supabase channel for low-frequency DB events only
    const channel = supabase.channel(`workspace-db:${workspaceId}`)
      .on<WorkspaceMemberRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` }, async (p) => {
          const { data: userData } = await supabase.from('users').select('id, clerk_id, full_name, avatar_url, primary_domain, username').eq('id', p.new.user_id).single()
        const member = toWorkspaceMember({ ...p.new as unknown as Record<string, unknown>, user: userData })
        useTeamStore.getState().addMember(workspaceId, member)
        onJoinedRef.current?.(member)
      })
      .on<WorkspaceMemberRow>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` }, (p) => {
        const memberId = p.new.id
        const existingMembers = useTeamStore.getState().members[workspaceId] || []
        const existing = existingMembers.find(m => m.id === memberId) as MemberWithUser | undefined
        if (p.new.status === 'removed' || p.new.status === 'left') {
          useTeamStore.getState().removeMember(workspaceId, memberId)
          onLeftRef.current?.(toWorkspaceMember({ ...p.new as unknown as Record<string, unknown>, user: existing?.user }))
        } else {
          useTeamStore.getState().updateMember(workspaceId, memberId, { role: p.new.role as WorkspaceMember['role'], status: p.new.status as WorkspaceMember['status'], project_role: (p.new as unknown as Record<string, unknown>).project_role as string | null, user: existing?.user } as Partial<MemberWithUser>)
        }
      })
      .on<LegalDocumentRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'legal_documents', filter: `workspace_id=eq.${workspaceId}` }, (p) => {
        const rawDoc = p.new
        const workspaceMembers = useTeamStore.getState().members[workspaceId] || []
        const uploader = workspaceMembers.find(m => m.user?.id === rawDoc.uploaded_by)?.user
        const doc = toLegalDocument(rawDoc)
        useTeamStore.getState().addLegalDoc(workspaceId, { ...doc, uploaded_by: uploader ? { id: uploader.id, full_name: uploader.full_name, avatar_url: uploader.avatar_url } : rawDoc.uploaded_by } as unknown as LegalDocument)
      })
      .on<LegalDocumentRow>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'legal_documents', filter: `workspace_id=eq.${workspaceId}` }, (p) => {
        const doc = toLegalDocument(p.new)
        useTeamStore.setState(state => ({
          legalDocs: { ...state.legalDocs, [workspaceId]: (state.legalDocs[workspaceId] ?? []).map(d => d.id === doc.id ? doc : d) },
        }))
        if (!(p.old as LegalDocumentRow).is_final && doc.is_final) onFinalizedRef.current?.(doc)
      })
      .on<PollRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'polls', filter: `workspace_id=eq.${workspaceId}` }, async (p) => {
        let question = p.new.question
        if (teamKeyRef.current) question = (await decryptMessage(question, teamKeyRef.current)) || question
        useTeamStore.getState().addPoll(workspaceId, { ...p.new, question })
      })
      .on<OptionRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'poll_options' }, async (p) => {
        const store = useTeamStore.getState()
        const activePolls = store.polls[workspaceId] || []
        if (!activePolls.some((poll: { id: string }) => poll.id === p.new.poll_id)) return
        let text = p.new.option_text
        if (teamKeyRef.current) text = (await decryptMessage(text, teamKeyRef.current)) || text
        const currentOptions = store.pollOptions[p.new.poll_id] || []
        store.setPollOptions(p.new.poll_id, [...currentOptions, { ...p.new, option_text: text }])
      })
      .on<PollResponseRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'poll_responses' }, (p) => {
        const r = p.new
        if (!r.poll_id) return
        const activePolls = useTeamStore.getState().polls[workspaceId] || []
        if (!activePolls.some((poll: { id: string }) => poll.id === r.poll_id)) return
        useTeamStore.getState().addPollResponse(r.poll_id, { id: r.id, poll_id: r.poll_id, option_id: r.option_id, user_id: r.user_id, created_at: r.created_at ?? new Date().toISOString() })
      })
      .on<PollResponseRow>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'poll_responses' }, (p) => {
        const r = p.old as PollResponseRow | undefined
        if (!r?.poll_id || !r?.id) return
        const state = useTeamStore.getState()
        const current = state.pollResponses[r.poll_id] || []
        state.setPollResponses(r.poll_id, current.filter((resp: { id: string }) => resp.id !== r.id))
      })
      .on<EventRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'meeting_events', filter: `workspace_id=eq.${workspaceId}` }, async (p) => {
        let title = p.new.title
        let desc = p.new.description
        if (teamKeyRef.current) {
          title = (await decryptMessage(title, teamKeyRef.current)) || title
          if (desc) desc = (await decryptMessage(desc, teamKeyRef.current)) || desc
        }
        useTeamStore.getState().addEvent(workspaceId, { ...p.new, title, description: desc, created_at: p.new.created_at || new Date().toISOString() })
      })
      .subscribe()

    supabaseChannelRef.current = channel

    return () => {
      isActive = false
      if (jwtTimer) clearInterval(jwtTimer)
      if (supabaseChannelRef.current) {
        void supabase.removeChannel(supabaseChannelRef.current).catch(() => {})
        supabaseChannelRef.current = null
      }
    }
  }, [workspaceId, getToken])

  // ── Send typing indicator ──────────────────────────────────────────────────
  const sendTypingIndicator = useCallback(
    (payload: { name: string; avatar_url?: string | null; is_typing?: boolean }) => {
      if (!socket || !isConnected || !workspaceId) return
      socket.emit('workspace:typing', {
        workspace_id: workspaceId,
        name: payload.name,
        avatar_url: payload.avatar_url ?? null,
        is_typing: payload.is_typing ?? true,
      })
    },
    [socket, isConnected, workspaceId],
  )

  // ── Broadcast message ──────────────────────────────────────────────────────
  const broadcastMessage = useCallback(
    async (msg: MessageRow | Record<string, unknown>): Promise<boolean> => {
      if (!socket || !isConnected || !workspaceId) return false
      try {
        const eventName = (msg as Record<string, unknown>)._event_name as string || 'workspace:message'
        socket.emit(eventName, msg)
        return true
      } catch {
        return false
      }
    },
    [socket, isConnected, workspaceId],
  )

  // Use socketConnected as the source of truth for connection display
  return { isConnected: socketConnected && isConnected, sendTypingIndicator, broadcastMessage }
}
