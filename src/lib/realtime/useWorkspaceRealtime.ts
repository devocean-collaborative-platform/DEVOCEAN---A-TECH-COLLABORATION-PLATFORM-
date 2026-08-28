'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@clerk/nextjs'
import { useTeamStore } from '@/store/useTeamStore'
import { decryptMessage } from '@/lib/encryption/crypto'
import type { WorkspaceMember, MemberWithUser } from '@/types/workspace.types'
import type { LegalDocument } from '@/types/message.types'
import type { Database } from '@/lib/supabase/types'

// ── Types for rows ────────────────────────────────────────────────────────
type MessageRow = Database['public']['Tables']['messages']['Row']
type WorkspaceMemberRow = Database['public']['Tables']['workspace_members']['Row']
type PollRow = Database['public']['Tables']['polls']['Row']
type OptionRow = Database['public']['Tables']['poll_options']['Row']
type EventRow = Database['public']['Tables']['meeting_events']['Row']
// Inline types for tables not (yet) in generated schema
type ReactionRow = { id: string; message_id: string; user_id: string; emoji: string; workspace_id?: string; created_at: string }
type LegalDocumentRow = { id: string; workspace_id: string; title: string; content: string; uploaded_by: string; document_name?: string; document_url?: string; document_type?: string; description?: string | null; is_final?: boolean; uploaded_at?: string; created_at?: string }
type PollResponseRow = { id: string; poll_id: string; option_id: string; user_id: string; created_at?: string | null }
type TypingPayload = { user_id: string; name: string; avatar_url: string | null; is_typing: boolean }

// ── Mappers ───────────────────────────────────────────────────────────────
function toWorkspaceMember(row: any): MemberWithUser {
  return {
    id: row.id,
    workspace_id: row.workspace_id,
    user_id: row.user_id,
    role: (row.role as WorkspaceMember['role']) ?? 'member',
    status: (row.status as WorkspaceMember['status']) ?? 'active',
    removed_by: row.removed_by ?? null,
    removal_reason: row.removal_reason ?? null,
    removal_scheduled_at: row.removal_scheduled_at ?? null,
    project_role: row.project_role ?? null,
    joined_at: row.joined_at ?? new Date().toISOString(),
    user: row.user,
  }
}

function toLegalDocument(row: any): LegalDocument {
  return {
    id: row.id,
    workspace_id: row.workspace_id,
    uploaded_by: row.uploaded_by,
    document_name: row.document_name,
    document_url: row.document_url,
    document_type: (row.document_type as LegalDocument['document_type']) ?? 'other',
    description: row.description ?? null,
    is_final: row.is_final ?? false,
    created_at: row.uploaded_at ?? new Date().toISOString(),
  }
}

function toDecryptedMessage(row: MessageRow, plaintext: string | null) {
  return {
    ...row,
    is_encrypted: row.is_encrypted ?? false,
    is_deleted: row.is_deleted ?? false,
    decryptedContent: plaintext,
    sender: { id: row.sender_id, full_name: 'Loading...', avatar_url: null },
    created_at: row.created_at ?? new Date().toISOString(),
  } as any
}

const DISCONNECT_GRACE_MS = 4000

export interface UseWorkspaceRealtimeOptions {
  workspaceId: string | null | undefined
  currentUserId: string | null | undefined
  teamKey: CryptoKey | null
  onMemberJoined?: (member: WorkspaceMember) => void
  onMemberLeft?: (member: WorkspaceMember) => void
  onDocumentFinalized?: (doc: LegalDocument) => void
}

export function useWorkspaceRealtime({
  workspaceId,
  currentUserId,
  teamKey,
  onMemberJoined,
  onMemberLeft,
  onDocumentFinalized,
}: UseWorkspaceRealtimeOptions) {
  const { getToken } = useAuth()
  const channelRef = useRef<RealtimeChannel | null>(null)
  
  const [isConnected, setIsConnected] = useState(false)
  const disconnectTimerRef = useRef<NodeJS.Timeout | null>(null)

  // ── Refs for stable callbacks and props ─────────────────────────────────
  const teamKeyRef = useRef(teamKey)
  const onJoinedRef = useRef(onMemberJoined)
  const onLeftRef = useRef(onMemberLeft)
  const onFinalizedRef = useRef(onDocumentFinalized)

  useEffect(() => {
    teamKeyRef.current = teamKey
    onJoinedRef.current = onMemberJoined
    onLeftRef.current = onMemberLeft
    onFinalizedRef.current = onDocumentFinalized
  })

  // Pending queues and deduplication
  const pendingDecryptionQueue = useRef<Array<{ row: MessageRow; messageId: string }>>([])
  const workspaceMessageIds = useRef<Set<string>>(new Set())
  const fetchedMembersRef = useRef<string | null>(null)
  const fetchedDocsRef = useRef<string | null>(null)

  // ── Flush queue when teamKey arrives ────────────────────────────────────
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

  // ── Process Incoming Chat Message ───────────────────────────────────────
  const processMessage = useCallback(
    async (row: MessageRow): Promise<void> => {
      try {
        const { appendMessage, updateMessage } = useTeamStore.getState()
        if (workspaceMessageIds.current.has(row.id)) return
        workspaceMessageIds.current.add(row.id)

        // ── Resolve sender from store members ─────────────────────────────
        const resolveSender = async (senderId: string, wsId: string) => {
          const storeMembers = useTeamStore.getState().members[wsId] ?? []
          const found = storeMembers.find(m => m.user?.id === senderId)
          if (found?.user) {
          const memberUser = found.user as typeof found.user & { subscription_tier?: string; developer_plan?: string; is_verified?: boolean; is_admin?: boolean }
          return { id: memberUser.id, full_name: memberUser.full_name, avatar_url: memberUser.avatar_url ?? null, subscription_tier: memberUser.subscription_tier, developer_plan: memberUser.developer_plan, is_verified: memberUser.is_verified, is_admin: memberUser.is_admin }
          }
          // Fallback: fetch from DB
          try {
            const supabase = createClient()
            const { data } = await supabase.from('users').select('id, full_name, avatar_url, subscription_tier, developer_plan, is_verified').eq('id', senderId).single()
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
        } as any)

        if (row.is_system_message || !row.is_encrypted) {
          const sender = await resolveSender(row.sender_id, row.workspace_id)
          appendMessage(row.workspace_id, buildMsg(row.content, sender))
          return
        }

        const key = teamKeyRef.current
        // Append with placeholder first so message appears immediately, then patch
        const placeholderSender = { id: row.sender_id, full_name: 'Loading...', avatar_url: null }
        appendMessage(row.workspace_id, buildMsg(null, placeholderSender))

        if (!key) {
          pendingDecryptionQueue.current.push({ row, messageId: row.id })
        } else {
          const plaintext = await decryptMessage(row.content, key)
          updateMessage(row.workspace_id, row.id, { decryptedContent: plaintext })
        }

        // Resolve the real sender and patch it in
        const sender = await resolveSender(row.sender_id, row.workspace_id)
        updateMessage(row.workspace_id, row.id, { sender })
      } catch (err) {
        console.error('[useWorkspaceRealtime] Failed to process message:', err)
      }
    },
    []
  )


  // ── Connection Status Handler ───────────────────────────────────────────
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

  // ── Main Subscription Effect ────────────────────────────────────────────
  useEffect(() => {
    if (!workspaceId) return

    let isActive = true
    let jwtTimer: NodeJS.Timeout | null = null
    const supabase = createClient()
    const channelName = `workspace:${workspaceId}`

    workspaceMessageIds.current = new Set()
    pendingDecryptionQueue.current = []

    // Fetch initial data (Members & Legal Docs) if not already fetched
    if (fetchedMembersRef.current !== workspaceId) {
      fetchedMembersRef.current = workspaceId
      supabase
        .from('workspace_members')
        .select(`*, user:users!workspace_members_user_id_fkey (id, full_name, avatar_url, primary_domain, username, subscription_tier, developer_plan, is_verified)`)
        .eq('workspace_id', workspaceId)
        .eq('status', 'active')
        .then(({ data, error }) => {
          if (error) {
            console.error('[useWorkspaceRealtime] Fetch members error:', error)
            return
          }
          if (data && data.length > 0) {
            useTeamStore.getState().setMembers(workspaceId, data.map(toWorkspaceMember))
          }
          // If data is empty, do NOT call setMembers — let initialMembers from the
          // server-side page.tsx remain as the source of truth in the sidebar.
        })
    }

    if (fetchedDocsRef.current !== workspaceId) {
      fetchedDocsRef.current = workspaceId
      ;(supabase as any)
        .from('legal_documents')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('uploaded_at', { ascending: true })
        .then(({ data, error }: any) => {
          if (error) console.error('[useWorkspaceRealtime] Fetch docs error:', error)
          else if (data) useTeamStore.getState().setLegalDocs(workspaceId, data.map(toLegalDocument))
        })
    }

    const setupChannel = async () => {
      if (!isActive) return

      // Authenticate socket using fresh token (skipCache: true fixes 60s drop bug)
      try {
        const token = await getToken({ template: 'supabase', skipCache: true })
        if (token && isActive) await supabase.realtime.setAuth(token)
      } catch (e) {
        console.warn('[useWorkspaceRealtime] Initial JWT fetch failed:', e)
      }

      if (!isActive) return

      if (channelRef.current) {
        await supabase.removeChannel(channelRef.current).catch(() => {})
        channelRef.current = null
      }

      // ── MULTIPLEXED CHANNEL ─────────────────────────────────────────────
      const channel = supabase.channel(channelName, {
        config: {
          broadcast: { self: false },
          presence: { key: currentUserId || 'anonymous' },
        },
      })

      // ── CHAT EVENTS ─────────────────────────────────────────────────────
      .on('broadcast', { event: 'new_message' }, (payload: any) => {
        if (payload.payload?.sender_id !== currentUserId) void processMessage(payload.payload)
      })
      .on('broadcast', { event: 'message_edited' }, (payload: any) => {
        const data = payload.payload;
        if (data && data.id) {
           useTeamStore.getState().updateMessage(workspaceId, data.id, {
             content: data.content,
             decryptedContent: data.decryptedContent,
             is_edited: true
           });
        }
      })
      .on('broadcast', { event: 'message_deleted' }, (payload: any) => {
        if (payload.payload?.messageId) {
          useTeamStore.getState().deleteMessage(workspaceId, payload.payload.messageId)
        }
      })
      .on('broadcast', { event: 'reaction_toggled' }, (payload: any) => {
        const data = payload.payload
        if (!data) return
        if (data.action === 'removed') {
          useTeamStore.getState().removeReactionById(data.id)
        } else if (data.action === 'added' && data.reaction) {
          const r = data.reaction
          useTeamStore.getState().addReaction(r.message_id, {
            id: r.id,
            message_id: r.message_id,
            user_id: r.user_id,
            emoji: r.emoji,
            created_at: r.created_at ?? new Date().toISOString()
          })
        }
      })
      .on<MessageRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `workspace_id=eq.${workspaceId}` }, (p) => { void processMessage(p.new) })
      .on<MessageRow>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `workspace_id=eq.${workspaceId}` }, async (p) => {
        let plaintext = null;
        if (p.new.content && p.new.is_encrypted) {
           const key = teamKeyRef.current;
           if (key) {
               try { plaintext = await decryptMessage(p.new.content, key); } catch (e) { console.warn('Failed to decrypt updated message', e) }
           }
        } else if (p.new.content && !p.new.is_encrypted) {
           plaintext = p.new.content;
        }

        // Sync all mutable fields: soft-deletes, pins, and edits from other users
        useTeamStore.getState().updateMessage(workspaceId, p.new.id, {
          is_deleted: p.new.is_deleted ?? false,
          is_pinned: p.new.is_pinned ?? false,
          pinned_by: (p.new as any).pinned_by ?? null,
          is_edited: (p.new as any).is_edited ?? false,
          updated_at: (p.new as any).updated_at ?? undefined,
          // Only update content if the message was edited by another user
          // (own edits are applied optimistically in TeamChat.handleSaveEdit)
          ...(p.new.content ? { content: p.new.content } : {}),
          ...(plaintext !== null ? { decryptedContent: plaintext } : {}),
        })
      })
      .on<MessageRow>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, (p) => {
        // p.old is populated only when REPLICA IDENTITY=FULL is set on the table.
        // Fall back to workspace-scoped scan so deletes always propagate.
        const deletedId = p.old?.id
        if (deletedId) useTeamStore.getState().deleteMessage(workspaceId, deletedId)
      })
      // ── REACTIONS ─────────────────────────────────────────────────────────
      // When DB confirms the INSERT, replace the temp-id optimistic reaction
      // so we don't end up with a duplicate on the reactor's own screen.
      .on<ReactionRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'message_reactions' }, (p) => {
        const r = p.new
        const store = useTeamStore.getState()
        const existing = (store.reactions[r.message_id] || [])
          .find(rx => rx.user_id === r.user_id && rx.emoji === r.emoji)
        if (existing) {
          // Replace the optimistic temp reaction with the real DB id
          if (existing.id !== r.id) {
            store.removeReaction(r.message_id, existing.id)
            store.addReaction(r.message_id, { id: r.id, message_id: r.message_id, user_id: r.user_id, emoji: r.emoji, created_at: r.created_at ?? new Date().toISOString() })
          }
          // If IDs already match (e.g. reaction was added by someone else with no optimistic copy) do nothing
        } else {
          store.addReaction(r.message_id, { id: r.id, message_id: r.message_id, user_id: r.user_id, emoji: r.emoji, created_at: r.created_at ?? new Date().toISOString() })
        }
      })
      .on<ReactionRow>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'message_reactions' }, (p) => {
        // p.old is populated only when REPLICA IDENTITY=FULL. Usually it only has the primary key (id).
        if (p.old?.id) {
          useTeamStore.getState().removeReactionById(p.old.id)
        }
      })
      .on<Database['public']['Tables']['shared_links']['Row']>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'shared_links', filter: `workspace_id=eq.${workspaceId}` }, (p) => {
        const l = p.new
        useTeamStore.getState().addSharedLink(workspaceId, { id: l.id, workspace_id: l.workspace_id, shared_by: l.shared_by, message_id: l.message_id ?? null, url: l.url, title: l.title ?? null, link_type: (l.link_type as any) ?? null, created_at: l.created_at ?? new Date().toISOString() })
      })
      .on<Database['public']['Tables']['discussion_threads']['Row']>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'discussion_threads', filter: `workspace_id=eq.${workspaceId}` }, (p) => {
        const t = p.new
        useTeamStore.getState().updateThread(workspaceId, t.id, { title: t.title, is_resolved: t.is_resolved ?? undefined, reply_count: t.reply_count ?? undefined, resolved_at: t.resolved_at, workflow_status: (t as any).workflow_status ?? 'open', tags: (t as any).tags ?? [], linked_task_id: (t as any).linked_task_id ?? null, decision_reply_id: (t as any).decision_reply_id ?? null, updated_at: (t as any).updated_at })
      })
      .on<Database['public']['Tables']['discussion_threads']['Row']>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'discussion_threads', filter: `workspace_id=eq.${workspaceId}` }, (p) => {
        useTeamStore.getState().addThread(workspaceId, p.new as any)
      })

      // ── TYPING & PRESENCE ───────────────────────────────────────────────
      .on<TypingPayload>('broadcast', { event: 'typing' }, (p: any) => {
        if (!p.payload || p.payload.user_id === currentUserId) return
        if (p.payload.is_typing === false) {
          useTeamStore.getState().removeTypingUser(workspaceId, p.payload.user_id)
        } else {
          useTeamStore.getState().addTypingUser(workspaceId, { user_id: p.payload.user_id, name: p.payload.name, avatar_url: p.payload.avatar_url ?? null })
        }
      })
      .on('presence', { event: 'sync' }, () => {
        if (channel) useTeamStore.getState().setOnlineUsers(workspaceId, Object.keys(channel.presenceState()))
      })

      // ── MEMBERS EVENTS ──────────────────────────────────────────────────
      .on<WorkspaceMemberRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` }, async (p) => {
        const { data: userData } = await supabase.from('users').select('id, full_name, avatar_url, primary_domain, username').eq('id', p.new.user_id).single()
        const member = toWorkspaceMember({ ...p.new, user: userData })
        useTeamStore.getState().addMember(workspaceId, member)
        onJoinedRef.current?.(member)
      })
      .on<WorkspaceMemberRow>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` }, (p) => {
        const memberId = p.new.id
        const existingMembers = useTeamStore.getState().members[workspaceId] || []
        const existing = existingMembers.find(m => m.id === memberId) as MemberWithUser | undefined
        if (p.new.status === 'removed' || p.new.status === 'left') {
          useTeamStore.getState().removeMember(workspaceId, memberId)
          onLeftRef.current?.(toWorkspaceMember({ ...p.new, user: existing?.user }))
        } else {
          useTeamStore.getState().updateMember(workspaceId, memberId, { role: p.new.role as any, status: p.new.status as any, project_role: (p.new as any).project_role, user: existing?.user } as any)
        }
      })

      // ── LEGAL DOCS EVENTS ───────────────────────────────────────────────
      .on<LegalDocumentRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'legal_documents', filter: `workspace_id=eq.${workspaceId}` }, (p) => {
        const rawDoc = p.new
        const workspaceMembers = useTeamStore.getState().members[workspaceId] || []
        const uploader = workspaceMembers.find(m => m.user?.id === rawDoc.uploaded_by)?.user
        const doc = toLegalDocument(rawDoc)
        const hydratedDoc = {
          ...doc,
          uploaded_by: uploader ? { id: uploader.id, full_name: uploader.full_name, avatar_url: uploader.avatar_url } : rawDoc.uploaded_by
        }
        useTeamStore.getState().addLegalDoc(workspaceId, hydratedDoc as any)
      })
      .on<LegalDocumentRow>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'legal_documents', filter: `workspace_id=eq.${workspaceId}` }, (p) => {
        const doc = toLegalDocument(p.new)
        useTeamStore.setState((state) => ({
          legalDocs: { ...state.legalDocs, [workspaceId]: (state.legalDocs[workspaceId] ?? []).map((d) => d.id === doc.id ? doc : d) },
        }))
        if (!(p.old as any).is_final && doc.is_final) onFinalizedRef.current?.(doc)
      })

      // ── POLLS & EVENTS ──────────────────────────────────────────────────
      .on<PollRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'polls', filter: `workspace_id=eq.${workspaceId}` }, async (p) => {
        let question = p.new.question
        if (teamKeyRef.current) question = (await decryptMessage(question, teamKeyRef.current)) || question
        useTeamStore.getState().addPoll(workspaceId, { ...p.new, question })
      })
      .on<OptionRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'poll_options' }, async (p) => {
        const store = useTeamStore.getState()
        const activePolls = store.polls[workspaceId] || []
        if (!activePolls.some((poll: any) => poll.id === p.new.poll_id)) return
        let text = p.new.option_text
        if (teamKeyRef.current) text = (await decryptMessage(text, teamKeyRef.current)) || text
        const currentOptions = store.pollOptions[p.new.poll_id] || []
        store.setPollOptions(p.new.poll_id, [...currentOptions, { ...p.new, option_text: text }])
      })
      .on('broadcast', { event: 'poll_vote_update' }, (p: any) => {
        const data = p.payload
        if (data?.poll_id && data?.responses) useTeamStore.getState().setPollResponses(data.poll_id, data.responses)
      })
      // ── POLL VOTES (postgres_changes) ────────────────────────────────────
      // This is the primary path: fires for ALL users when any vote is cast,
      // regardless of whether the broadcast event was received.
      .on<PollResponseRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'poll_responses' }, (p) => {
        const r = p.new
        if (!r.poll_id) return
        // Guard: only update polls that belong to this workspace
        const activePolls = useTeamStore.getState().polls[workspaceId] || []
        if (!activePolls.some((poll: any) => poll.id === r.poll_id)) return
        useTeamStore.getState().addPollResponse(r.poll_id, {
          id: r.id,
          poll_id: r.poll_id,
          option_id: r.option_id,
          user_id: r.user_id,
          created_at: r.created_at ?? new Date().toISOString(),
        })
      })
      .on<PollResponseRow>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'poll_responses' }, (p) => {
        const r = p.old as PollResponseRow | undefined
        if (!r?.poll_id || !r?.id) return
        const state = useTeamStore.getState()
        const current = state.pollResponses[r.poll_id] || []
        state.setPollResponses(r.poll_id, current.filter(resp => resp.id !== r.id))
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

      // ── SUBSCRIPTION HANDLER ────────────────────────────────────────────
      .subscribe((status, err) => {
        if (!isActive) return
        if (status === 'SUBSCRIBED') {
          setConnected(true)
          console.log(`[useWorkspaceRealtime] ✅ Multiplexed channel connected to ${workspaceId}`)
          if (currentUserId && channel) channel.track({ online_at: new Date().toISOString() })
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnected(false)
          console.warn(`[useWorkspaceRealtime] ⚠️ ${status} — Auto-reconnecting...`, err || '')
        } else if (status === 'CLOSED') {
          setConnected(false)
        }
      })

      channelRef.current = channel

      // ── JWT Refresh Loop (Crucial fix for 60s drop) ─────────────────────
      jwtTimer = setInterval(async () => {
        if (!isActive) return
        try {
          // skipCache: true forces Clerk to give us a fresh token, preventing 
          // the old token from expiring mid-flight on the Supabase socket.
          const newToken = await getToken({ template: 'supabase', skipCache: true })
          if (newToken) await supabase.realtime.setAuth(newToken)
        } catch (e) {
          console.error('[useWorkspaceRealtime] JWT refresh failed:', e)
        }
      }, 55_000)
    }

    void setupChannel()

    return () => {
      isActive = false
      if (jwtTimer) clearInterval(jwtTimer)
      setConnected(false)
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current).catch(() => {})
        channelRef.current = null
      }
    }
  }, [workspaceId, currentUserId, getToken, setConnected, processMessage])

  // Helper actions for the UI components to use
  const sendTypingIndicator = useCallback((payload: { name: string, avatar_url?: string | null, is_typing?: boolean }) => {
    if (!channelRef.current || !isConnected) return
    void channelRef.current.send({
      type: 'broadcast',
      event: 'typing',
      payload: { user_id: currentUserId, name: payload.name, avatar_url: payload.avatar_url, is_typing: payload.is_typing ?? true }
    })
  }, [isConnected, currentUserId])

  const broadcastMessage = useCallback(async (msg: MessageRow | any) => {
    if (!channelRef.current || !isConnected) return false
    try {
      const eventName = msg._event_name || 'new_message';
      const resp = await channelRef.current.send({
        type: 'broadcast',
        event: eventName,
        payload: msg
      })
      return resp === 'ok'
    } catch {
      return false
    }
  }, [isConnected])

  return { isConnected, sendTypingIndicator, broadcastMessage }
}
