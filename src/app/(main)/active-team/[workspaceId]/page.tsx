// ─────────────────────────────────────────────────────────────────────────────
// app/(main)/active-team/[workspaceId]/page.tsx
//
// Team workspace interior page — Server Component.
//
// 1. Auth check via Clerk
// 2. Fetch workspace + verify membership
// 3. Fetch all active members with user details
// 4. Fetch latest 50 messages (encrypted ciphertext)
// 5. Fetch pinned threads
// 6. Fetch shared links (latest 20)
// 7. Fetch legal documents
// 8. If not member: redirect to /active-team with 403 error
//
// Passes all fetched data down to <WorkspaceClient /> for client-side
// decryption, realtime subscriptions, and the full chat UI.
// ─────────────────────────────────────────────────────────────────────────────

import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/server'
import { WorkspaceClient } from './WorkspaceClient'
import type { Workspace, WorkspaceMember, MemberWithUser } from '@/types/workspace.types'
import type {
  MessageWithSender,
  DiscussionThread,
  SharedLink,
  LegalDocument,
} from '@/types/message.types'
import type {
  Poll,
  PollOption,
  PollResponse,
  MeetingEvent,
} from '@/types/polls_events.types'
import { processDueEventReminders } from '@/lib/events/processDueEventReminders'

// ─── Params ───────────────────────────────────────────────────────────────────

interface PageProps {
  params: Promise<{ workspaceId: string }>
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function WorkspacePage({ params }: PageProps) {
  const { workspaceId } = await params

  // ── 1. Auth check ─────────────────────────────────────────────────────────
  const currentUser = await requireAuth() // redirects to /sign-in if not authed

  // ── 2. Fetch workspace ────────────────────────────────────────────────────
  const supabase = await createAdminClient()

  const { data: workspace, error: workspaceError } = await supabase
    .from('workspaces')
    .select('*')
    .eq('id', workspaceId)
    .single()

  if (workspaceError || !workspace) {
    redirect('/active-team?error=workspace_not_found')
  }

  if (workspace.workspace_status === 'pending') {
    redirect('/active-team?error=payment_required')
  }

  // ── 3. Verify membership ──────────────────────────────────────────────────
  const { data: membership, error: membershipError } = await supabase
    .from('workspace_members')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('user_id', currentUser.id)
    .eq('status', 'active')
    .single()

  if (membershipError || !membership) {
    // Not a member — 403 redirect
    redirect('/active-team?error=forbidden')
  }

  // Fire due event reminders when any member opens the workspace (1-hour window)
  void processDueEventReminders(workspaceId).catch(() => {})

  // ── 2.5. Calculate unread count for current user ──────────────────────────
  const { count: unreadCount } = await supabase
    .from('messages')
    .select('*', { count: 'exact', head: true })
    .eq('workspace_id', workspaceId)
    .gt('created_at', (membership as any)?.last_read_at || (membership as any)?.joined_at || new Date(0).toISOString())
    .eq('is_deleted', false)

  const { count: unreadPrsCount } = await supabase
    .from('github_pull_requests')
    .select('*', { count: 'exact', head: true })
    .eq('workspace_id', workspaceId)
    .gt('github_updated_at', (membership as any)?.last_read_at || (membership as any)?.joined_at || new Date(0).toISOString())

  const { count: unreadCommitsCount } = await supabase
    .from('github_commits')
    .select('*', { count: 'exact', head: true })
    .eq('workspace_id', workspaceId)
    .gt('created_at', (membership as any)?.last_read_at || (membership as any)?.joined_at || new Date(0).toISOString())

  const githubUnreadCount = (unreadPrsCount || 0) + (unreadCommitsCount || 0)

  // ── 4. Fetch all active members with user details ─────────────────────────
  const { data: membersRaw } = await supabase
    .from('workspace_members')
    .select(`
      *,
      user:users!workspace_members_user_id_fkey (
        id,
        clerk_id,
        full_name,
        avatar_url,
        primary_domain,
        username
      )
    `)
    .eq('workspace_id', workspaceId)
    .eq('status', 'active')
    .order('joined_at', { ascending: true })

  // Normalise — Supabase returns `user` as object (single FK), not array
  const members: MemberWithUser[] = (membersRaw ?? []).map((row: Record<string, unknown>) => {
    const user = row.user as MemberWithUser['user']
    return {
      id: row.id as string,
      workspace_id: row.workspace_id as string,
      user_id: row.user_id as string,
      role: row.role as WorkspaceMember['role'],
      status: row.status as WorkspaceMember['status'],
      removed_by: (row.removed_by as string) ?? null,
      removal_reason: (row.removal_reason as string) ?? null,
      removal_scheduled_at: (row.removal_scheduled_at as string) ?? null,
      project_role: (row.project_role as string) ?? null,
      joined_at: row.joined_at as string,
      user,
    }
  })

  // ── 5. Fetch latest 50 messages (encrypted ciphertext) ────────────────────
  // Order descending so .limit(50) grabs the 50 MOST RECENT messages,
  // then reverse the array to restore chronological (oldest→newest) order for the UI.
  const { data: messagesRawDesc } = await supabase
    .from('messages')
    .select(`
      *,
      sender:users!messages_sender_id_fkey (
        id,
        full_name,
        avatar_url,
        subscription_tier,
        developer_plan
      )
    `)
    .eq('workspace_id', workspaceId)
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })
    .limit(50)

  // Reverse so the UI receives them oldest→newest (chronological)
  const messagesRaw = (messagesRawDesc ?? []).reverse()

  const messages: MessageWithSender[] = (messagesRaw ?? []).map((row: Record<string, unknown>) => {
    const sender = row.sender as MessageWithSender['sender']
    return {
      id: row.id as string,
      workspace_id: row.workspace_id as string,
      sender_id: row.sender_id as string,
      content: row.content as string,
      is_encrypted: (row.is_encrypted as boolean) ?? false,
      reply_to_id: (row.reply_to_id as string) ?? null,
      message_type: (row.message_type as MessageWithSender['message_type']) ?? 'text',
      attachment_url: (row.attachment_url as string) ?? null,
      attachment_name: (row.attachment_name as string) ?? null,
      attachment_size: (row.attachment_size as number) ?? null,
      attachment_mime_type: (row.attachment_mime_type as string) ?? null,
      link_url: (row.link_url as string) ?? null,
      link_type: (row.link_type as MessageWithSender['link_type']) ?? null,
      is_pinned: (row.is_pinned as boolean) ?? false,
      is_deleted: (row.is_deleted as boolean) ?? false,
      created_at: (row.created_at as string) ?? new Date().toISOString(),
      sender,
    }
  })

  // ── 6. Fetch pinned / open discussion threads ─────────────────────────────
  const { data: threadsRaw } = await supabase
    .from('discussion_threads')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(30)

  const threads: DiscussionThread[] = (threadsRaw ?? []).map((row: Record<string, unknown>) => ({
    id: row.id as string,
    workspace_id: row.workspace_id as string,
    title: row.title as string,
    body: (row.body as string) ?? null,
    created_by: row.created_by as string,
    is_resolved: (row.is_resolved as boolean) ?? false,
    reply_count: (row.reply_count as number) ?? 0,
    resolved_at: (row.resolved_at as string) ?? null,
    created_at: (row.created_at as string) ?? new Date().toISOString(),
    workflow_status: (row.workflow_status as DiscussionThread['workflow_status']) ?? 'open',
    tags: (row.tags as string[]) ?? [],
    linked_task_id: (row.linked_task_id as string) ?? null,
    decision_reply_id: (row.decision_reply_id as string) ?? null,
    updated_at: (row.updated_at as string) ?? undefined,
  }))

  // ── 7. Fetch shared links (latest 20) ────────────────────────────────────
  const { data: linksRaw } = await supabase
    .from('shared_links')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(20)

  const sharedLinks: SharedLink[] = (linksRaw ?? []).map((row: Record<string, unknown>) => ({
    id: row.id as string,
    workspace_id: row.workspace_id as string,
    shared_by: row.shared_by as string,
    message_id: (row.message_id as string) ?? null,
    url: row.url as string,
    title: (row.title as string) ?? null,
    link_type: (row.link_type as SharedLink['link_type']) ?? null,
    created_at: (row.created_at as string) ?? new Date().toISOString(),
  }))

  // ── 8. Fetch legal documents ──────────────────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: legalRaw } = await (supabase as any)
    .from('legal_documents')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: true })

  const legalDocuments: LegalDocument[] = (legalRaw ?? []).map((row: Record<string, unknown>) => ({
    id: row.id as string,
    workspace_id: row.workspace_id as string,
    uploaded_by: row.uploaded_by as string,
    document_name: row.document_name as string,
    document_url: row.document_url as string,
    document_type: (row.document_type as LegalDocument['document_type']) ?? 'other',
    description: (row.description as string) ?? null,
    is_final: (row.is_final as boolean) ?? false,
    created_at: (row.created_at as string) ?? new Date().toISOString(),
  }))

  // ── 9. Fetch Polls & Events ────────────────────────────────────────────────
  const { data: pollsRaw } = await supabase
    .from('polls')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })

  const polls: Poll[] = (pollsRaw ?? []).map((row: any) => ({
    id: row.id as string,
    message_id: (row.message_id as string) ?? null,
    workspace_id: row.workspace_id as string,
    question: row.question as string,
    expires_at: (row.expires_at as string) ?? null,
    allow_multiple: (row.allow_multiple as boolean) ?? false,
    created_by: (row.created_by as string) ?? 'unknown',
    created_at: (row.created_at as string) ?? null,
  }))

  const pollIds = polls.map(p => p.id)
  
  const { data: optionsRaw } = await supabase
    .from('poll_options')
    .select('*')
    .in('poll_id', pollIds.length > 0 ? pollIds : ['none'])

  const pollOptions: Record<string, PollOption[]> = {}
  optionsRaw?.forEach((row: any) => {
    if (!pollOptions[row.poll_id]) pollOptions[row.poll_id] = []
    pollOptions[row.poll_id].push(row as PollOption)
  })

  const { data: responsesRaw } = await supabase
    .from('poll_responses')
    .select('*')
    .in('poll_id', pollIds.length > 0 ? pollIds : ['none'])

  const pollResponses: Record<string, PollResponse[]> = {}
  responsesRaw?.forEach((row: any) => {
    if (!pollResponses[row.poll_id]) pollResponses[row.poll_id] = []
    pollResponses[row.poll_id].push(row as PollResponse)
  })

  const { data: eventsRaw } = await supabase
    .from('meeting_events')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('starts_at', { ascending: true })

  const events: MeetingEvent[] = (eventsRaw ?? []).map((row: any) => ({
    id: row.id,
    message_id: row.message_id,
    workspace_id: row.workspace_id,
    title: row.title,
    description: row.description,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    location: row.location,
    created_by: row.created_by,
    created_at: row.created_at || new Date().toISOString(),
    reminders_enabled_at: row.reminders_enabled_at ?? null,
    reminder_sent_at: row.reminder_sent_at ?? null,
  }))

  // ── Fetch reactions for messages ──────────────────────────────────────────
  const messageIds = messages.map(m => m.id)
  const { data: reactionsRaw } = await supabase
    .from('message_reactions')
    .select('*')
    .in('message_id', messageIds.length > 0 ? messageIds : ['none'])

  const initialReactions: Record<string, any[]> = {}
  reactionsRaw?.forEach((row: any) => {
    if (!initialReactions[row.message_id]) initialReactions[row.message_id] = []
    initialReactions[row.message_id].push({
      id: row.id,
      message_id: row.message_id,
      user_id: row.user_id,
      emoji: row.emoji,
      created_at: row.created_at || new Date().toISOString(),
    })
  })

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <WorkspaceClient
      workspace={workspace as Workspace}
      currentUserId={currentUser.id}
      currentUserRole={(membership as any).role as WorkspaceMember['role']}
      members={members}
      initialMessages={messages}
      threads={threads}
      sharedLinks={sharedLinks}
      legalDocuments={legalDocuments}
      initialPolls={polls}
      initialPollOptions={pollOptions}
      initialPollResponses={pollResponses}
      initialEvents={events}
      initialReactions={initialReactions}
      unreadCount={unreadCount || 0}
      githubUnreadCount={githubUnreadCount}
    />
  )
}
