import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse, checkAccountStatus } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// Validation Schema
// ─────────────────────────────────────────────────────────────────────────────

const CreateWorkspaceSchema = z.object({
  name: z.string().min(3).max(80),
  description: z.string().max(300).optional(),
  tech_domain: z.string().min(1, 'Tech domain is required'),
  project_type: z.enum([
    'personal',
    'open_source',
    'startup_equity',
    'freelance',
    'hackathon',
    'learning',
    'client',
    'client_project',
    'college',
    'startup',
  ]),
  compensation_terms: z.string().max(300).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/workspaces
//
// Returns ALL workspaces visible to the authenticated user:
//   1. Workspaces they are an active member of
//   2. Workspaces where they have a RECEIVED pending collaboration request
//   3. Workspaces where they SENT a pending collaboration request (sender view)
//
// Uses adminClient for pending-workspace queries to bypass workspace RLS.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET() {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Resolve Supabase user ─────────────────────────────────────────────
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      // New user — Clerk webhook hasn't synced yet. Return empty gracefully.
      return Response.json({ workspaces: [] }, { status: 200 })
    }

    const supabase = await createClient()
    const adminClient = await createAdminClient()

    // ──────────────────────────────────────────────────────────────────────
    // SOURCE 1: workspaces where user is an active member
    // ──────────────────────────────────────────────────────────────────────
    const { data: memberRows, error: memberError } = await adminClient
      .from('workspace_members')
      .select(
        `
        id,
        role,
        status,
        joined_at,
        last_read_at,
        workspaces (
          id, name, description, tech_domain, project_type,
          compensation_terms, workspace_status, message_count,
          thread_count, link_count, last_message_at, created_at,
          owner_last_active, created_by, terms_locked
        )
        `
      )
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .order('joined_at', { ascending: false }) as any

    if (memberError) {
      console.error('[workspaces] GET memberRows error:', memberError)
      return Response.json({ error: memberError.message }, { status: 500 })
    }

    // ──────────────────────────────────────────────────────────────────────
    // SOURCE 2: workspaces where user has a RECEIVED pending request
    // Uses adminClient — supabase client can't see workspaces it's not a member of
    // ──────────────────────────────────────────────────────────────────────
    const { data: receivedPendingRows } = await adminClient
      .from('collaboration_requests')
      .select(
        `
        id, workspace_id, sender_id, role_needed, sender_role,
        message, project_description, rejection_reason, status,
        workspaces (
          id, name, description, tech_domain, project_type,
          compensation_terms, workspace_status, message_count,
          thread_count, link_count, last_message_at, created_at,
          owner_last_active, created_by, terms_locked
        )
        `
      )
      .eq('receiver_id', supabaseUserId)
      .eq('status', 'pending')

    // ──────────────────────────────────────────────────────────────────────
    // SOURCE 3: workspaces where user SENT a pending request (outgoing)
    // CRITICAL FIX: also uses adminClient + fetches workspace details
    // Previously this query used supabase client without workspace join,
    // so the sender NEVER saw their pending workspace on Active Team.
    // ──────────────────────────────────────────────────────────────────────
    const { data: sentPendingRows } = await adminClient
      .from('collaboration_requests')
      .select(
        `
        id, workspace_id, receiver_id, role_needed, sender_role,
        message, project_description, status,
        workspaces (
          id, name, description, tech_domain, project_type,
          compensation_terms, workspace_status, message_count,
          thread_count, link_count, last_message_at, created_at,
          owner_last_active, created_by, terms_locked
        )
        `
      )
      .eq('sender_id', supabaseUserId)
      .eq('status', 'pending')

    // ──────────────────────────────────────────────────────────────────────
    // Collect all unique workspace IDs across all three sources
    // ──────────────────────────────────────────────────────────────────────
    const memberWorkspaceIds = (memberRows as any[] ?? [])
      .map((m) => m.workspaces?.id as string | undefined)
      .filter(Boolean) as string[]

    const receivedPendingWsIds = (receivedPendingRows as any[] ?? [])
      .map((r) => r.workspaces?.id as string | undefined)
      .filter(Boolean) as string[]

    const sentPendingWsIds = (sentPendingRows as any[] ?? [])
      .map((r) => r.workspaces?.id as string | undefined)
      .filter(Boolean) as string[]

    const allWorkspaceIds = Array.from(
      new Set([...memberWorkspaceIds, ...receivedPendingWsIds, ...sentPendingWsIds])
    )

    // ──────────────────────────────────────────────────────────────────────
    // Fetch members for ALL workspaces (adminClient bypasses RLS for pending)
    // ──────────────────────────────────────────────────────────────────────
    let allMemberRows: any[] = []
    if (allWorkspaceIds.length > 0) {
      const { data } = await adminClient
        .from('workspace_members')
        .select(
          `
          id, workspace_id, user_id, role, status, joined_at, project_role,
          user:user_id ( id, full_name, avatar_url, username, overall_rating, collab_count )
          `
        )
        .in('workspace_id', allWorkspaceIds)
        .eq('status', 'active')
      allMemberRows = data ?? []
    }

    // Build lookup: workspaceId → members[]
    const membersByWorkspace: Record<string, any[]> = {}
    const memberCountMap: Record<string, number> = {}
    for (const row of allMemberRows) {
      const wid = row.workspace_id as string
      if (!membersByWorkspace[wid]) membersByWorkspace[wid] = []
      membersByWorkspace[wid].push(row)
      memberCountMap[wid] = (memberCountMap[wid] ?? 0) + 1
    }

    // ──────────────────────────────────────────────────────────────────────
    // Fetch ALL pending requests for these workspaces (Filter for Ownership in loop)
    // ──────────────────────────────────────────────────────────────────────
    let workspacePendingRequests: any[] = []
    if (allWorkspaceIds.length > 0) {
      const { data } = await adminClient
        .from('collaboration_requests')
        .select(
          `
          id, workspace_id, sender_id, receiver_id, role_needed, sender_role,
          message, project_description, status, created_at,
          receiver:receiver_id ( id, full_name, avatar_url, username )
          `
        )
        .in('workspace_id', allWorkspaceIds)
        .eq('status', 'pending')
      workspacePendingRequests = data ?? []
    }

    // Build lookup: workspaceId → pending_requests[]
    const requestsByWorkspace: Record<string, any[]> = {}
    for (const req of workspacePendingRequests) {
      const wid = req.workspace_id as string
      if (!requestsByWorkspace[wid]) requestsByWorkspace[wid] = []
      requestsByWorkspace[wid].push(req)
    }
    const pendingByWorkspace: Record<string, any> = {}

    for (const req of receivedPendingRows ?? []) {
      const { workspaces: _ws, ...reqData } = req as any
      pendingByWorkspace[req.workspace_id] = { ...reqData, isSender: false }
    }

    for (const req of sentPendingRows ?? []) {
      const { workspaces: _ws, ...reqData } = req as any
      if (!pendingByWorkspace[req.workspace_id]) {
        pendingByWorkspace[req.workspace_id] = { ...reqData, isSender: true }
      }
    }

    // ──────────────────────────────────────────────────────────────────────
    // FIX #1 (N+1 Elimination): Pre-fetch ALL unread messages for member
    // workspaces in a SINGLE query, then compute per-workspace counts
    // client-side. Replaces 2×N serial DB queries with 1 batched fetch.
    //
    // Total message_count reuses the denormalized column already present
    // on the workspace row — no extra query needed.
    // ──────────────────────────────────────────────────────────────────────
    const unreadCountMap: Record<string, number> = {}

    if (memberWorkspaceIds.length > 0) {
      // Build per-workspace last_read_at from memberRows
      const lastReadByWorkspace: Record<string, string> = {}
      for (const m of memberRows ?? []) {
        const wsId = (m.workspaces as any)?.id as string | undefined
        if (wsId) {
          lastReadByWorkspace[wsId] =
            m.last_read_at || m.joined_at || new Date(0).toISOString()
        }
      }

      // One batched query — all unread candidates across every member workspace
      const { data: unreadMessages } = await adminClient
        .from('messages')
        .select('workspace_id, created_at')
        .in('workspace_id', memberWorkspaceIds)
        .neq('sender_id', supabaseUserId)
        .eq('is_deleted', false)

      // Count unread per workspace client-side using per-member lastRead cursor
      for (const msg of unreadMessages ?? []) {
        const wsId = msg.workspace_id as string
        const lastRead = lastReadByWorkspace[wsId] ?? new Date(0).toISOString()
        if (new Date(msg.created_at as string) > new Date(lastRead)) {
          unreadCountMap[wsId] = (unreadCountMap[wsId] ?? 0) + 1
        }
      }
    }

    // ──────────────────────────────────────────────────────────────────────
    // Shape the response — merge all three sources with deduplication
    // ──────────────────────────────────────────────────────────────────────
    const configuredWorkspaces: any[] = []
    const addedIds = new Set<string>()

    const pushWorkspace = (ws: any, overrides: Record<string, unknown>) => {
      const wsId = ws.id as string
      if (addedIds.has(wsId)) return
      addedIds.add(wsId)
      configuredWorkspaces.push({
        ...ws,
        member_count: memberCountMap[wsId] ?? 0,
        members: membersByWorkspace[wsId] ?? [],
        pending_request: pendingByWorkspace[wsId] ?? null,
        pending_requests: (overrides.my_role === 'owner' || ws.created_by === supabaseUserId) 
          ? (requestsByWorkspace[wsId] ?? []) 
          : [],
        ...overrides,
      })
    }

    // 1. Active member workspaces
    // unread_count read from pre-built map (O(1)); message_count from
    // the workspace row's denormalized column (no extra query).
    for (const m of memberRows ?? []) {
      if (!m.workspaces) continue
      const wsId = (m.workspaces as any).id as string
      pushWorkspace(m.workspaces, {
        my_role: m.role,
        my_status: m.status,
        joined_at: m.joined_at,
        unread_count: unreadCountMap[wsId] ?? 0,
        message_count: (m.workspaces as any).message_count ?? 0,
      })
    }

    // 2. Received pending request workspaces
    for (const req of receivedPendingRows ?? []) {
      if (!req.workspaces) continue
      pushWorkspace(req.workspaces, {
        my_role: req.role_needed,
        my_status: 'pending',
        joined_at: null,
      })
    }

    // 3. Sent pending request workspaces
    for (const req of sentPendingRows ?? []) {
      if (!req.workspaces) continue
      pushWorkspace(req.workspaces, {
        my_role: (req as any).sender_role,
        my_status: 'active', // Senders are active members of their sent requests
        joined_at: null,
      })
    }

    // Sort: most recently active first
    const workspaces = configuredWorkspaces.sort((a, b) => {
      const aTime = (a.last_message_at as string | null) ?? (a.created_at as string)
      const bTime = (b.last_message_at as string | null) ?? (b.created_at as string)
      return new Date(bTime).getTime() - new Date(aTime).getTime()
    })

    return Response.json({ workspaces }, { status: 200 })
  } catch (err: any) {
    console.error('[workspaces] Unexpected GET error:', err)
    return Response.json(
      { error: 'Internal server error', details: err?.message },
      { status: 500 }
    )
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/workspaces
//
// Creates a new workspace and automatically adds the creator as 'owner'.
//
// Body: CreateWorkspaceSchema
// Returns: { workspace }
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // Enforce account security verification for ban/suspension
    const accountStatusResponse = await checkAccountStatus(clerkId)
    if (accountStatusResponse) return accountStatusResponse

    // ── Rate limit ────────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = CreateWorkspaceSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    // ── Resolve Supabase user ─────────────────────────────────────────────
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const adminClient = await createAdminClient()
    const { name, description, tech_domain, project_type, compensation_terms } = parsed.data

    // ── INSERT workspace ──────────────────────────────────────────────────
    const { data: workspace, error: wsError } = await adminClient
      .from('workspaces')
      .insert({
        name,
        description: description ?? null,
        tech_domain,
        project_type,
        compensation_terms: compensation_terms ?? null,
        created_by: supabaseUserId,
        workspace_status: 'pending',
      })
      .select('*')
      .single()

    if (wsError || !workspace) {
      console.error('[workspaces] INSERT workspace error:', wsError)
      return Response.json({ error: wsError?.message ?? 'Failed to create workspace' }, { status: 500 })
    }

    // ── Add creator as 'owner' member ─────────────────────────────────────
    const { error: memberError } = await adminClient
      .from('workspace_members')
      .insert({
        workspace_id: workspace.id,
        user_id: supabaseUserId,
        role: 'owner',
        status: 'active',
      })

    if (memberError) {
      console.error('[workspaces] INSERT owner member error:', memberError)
      // Rollback the workspace to avoid orphaned workspaces
      await adminClient.from('workspaces').delete().eq('id', workspace.id)
      return Response.json({ error: 'Failed to initialise workspace membership' }, { status: 500 })
    }

    return Response.json({ workspace }, { status: 201 })
  } catch (err) {
    console.error('[workspaces] Unexpected POST error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

