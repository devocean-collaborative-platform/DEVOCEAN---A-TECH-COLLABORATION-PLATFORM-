import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface AdminUser {
  clerkUserId: string
  supabaseUserId: string
  adminAccount: {
    id: string
    user_id: string
    admin_level: string
    permissions: Record<string, boolean>
    is_active: boolean
  }
}

export class AdminAccessError extends Error {
  status: number
  constructor(message: string, status: number = 403) {
    super(message)
    this.name = 'AdminAccessError'
    this.status = status
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// requireAdmin()
// Call at the start of every admin route. Returns the admin user context
// or throws an AdminAccessError.
// ─────────────────────────────────────────────────────────────────────────────

export async function requireAdmin(): Promise<AdminUser> {
  // Step 1: Clerk auth
  const { userId } = await auth()
  if (!userId) {
    throw new AdminAccessError('Unauthorized', 401)
  }

  const supabase = await createAdminClient()

  // Step 2: Resolve Supabase UUID
  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', userId)
    .single()

  if (userError || !userRow) {
    throw new AdminAccessError('User not found', 404)
  }

  // Step 3: Check admin_accounts
  const { data: adminAccount, error: adminError } = await supabase
    .from('admin_accounts')
    .select('id, user_id, admin_level, permissions, is_active')
    .eq('user_id', userRow.id)
    .eq('is_active', true)
    .maybeSingle()

  if (adminError || !adminAccount) {
    throw new AdminAccessError('Admin access required', 403)
  }

  // Step 4: Traceability — Update last_active_at (best effort, no await to keep API fast)
  supabase
    .from('admin_accounts')
    .update({ last_login_at: new Date().toISOString() })
    .eq('id', adminAccount.id)
    .then(({ error }) => {
      if (error) console.error('[Admin] Failed to update heartbeat:', error)
    })

  return {
    clerkUserId: userId,
    supabaseUserId: userRow.id,
    adminAccount: adminAccount as AdminUser['adminAccount'],
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// handleAdminError()
// Utility to catch AdminAccessError and return proper NextResponse.
// ─────────────────────────────────────────────────────────────────────────────

export function handleAdminError(err: unknown): NextResponse {
  if (err instanceof AdminAccessError) {
    return NextResponse.json({ error: err.message }, { status: err.status })
  }
  console.error('[Admin] Unexpected error:', err)
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
}

// ─────────────────────────────────────────────────────────────────────────────
// getAdminSupabase()
// Returns the service-role Supabase client for admin operations.
// ─────────────────────────────────────────────────────────────────────────────

export async function getAdminSupabase() {
  return await createAdminClient()
}

