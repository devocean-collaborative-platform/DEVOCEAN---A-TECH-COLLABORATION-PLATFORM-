import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

interface RouteContext {
  params: Promise<{ userId: string }>
}

/**
 * GET /api/users/[userId]/save
 * Checks if the current user has saved the target profile.
 */
export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    const { userId: targetUserId } = await params
    const { userId: clerkId } = await auth()
    
    if (!clerkId) return unauthorizedResponse()
    
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createAdminClient()
    const { data, error } = await supabase
      .from('saved_profiles')
      .select('id')
      .eq('user_id', supabaseUserId)
      .eq('saved_id', targetUserId)
      .maybeSingle()

    if (error) throw error

    return Response.json({ isSaved: !!data })
  } catch (err) {
    console.error('[save] GET error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * POST /api/users/[userId]/save
 * Saves a profile to the current user's bookmarks.
 */
export async function POST(request: NextRequest, { params }: RouteContext) {
  let step = 'start'
  try {
    let body: any = {}
    try {
      body = await request.json()
    } catch (e) {
      // Body is optional
    }
    const { reason } = body

    step = 'params'
    const { userId: targetUserId } = await params
    step = 'auth'
    const { userId: clerkId } = await auth()
    
    if (!clerkId) return unauthorizedResponse()
    
    step = 'getSupabaseUserId'
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    if (supabaseUserId === targetUserId) {
        return Response.json({ error: 'Cannot save your own profile' }, { status: 400 })
    }

    step = 'createAdminClient'
    const adminClient = await createAdminClient()
    
    step = 'query_users'
    const { data: currentUser, error: userErr } = await adminClient
      .from('users')
      .select('id, developer_plan, is_suspended, is_banned, user_role')
      .eq('id', supabaseUserId)
      .single()

    if (userErr) throw userErr
    if (!currentUser) return Response.json({ error: 'User not found' }, { status: 404 })
    
    if (!!currentUser.is_suspended || !!currentUser.is_banned) {
      return Response.json({ error: 'Action restricted' }, { status: 403 })
    }

    step = 'check_hasAccess'
    let hasAccess = currentUser.developer_plan === 'developer_pro' || currentUser.user_role === 'client'
    
    if (!hasAccess) {
      step = 'query_workspace'
      const { data: ws, error: wsErr } = await adminClient
        .from('workspace_subscriptions')
        .select('id')
        .eq('owner_user_id', currentUser.id)
        .in('status', ['active', 'trialing'])
        .limit(1)
        .maybeSingle()
        
      if (wsErr) throw wsErr
      if (ws) hasAccess = true
    }

    if (!hasAccess) {
      return Response.json({ 
        error: 'Pro Feature Required', 
        message: 'Saving profiles is a premium feature. Upgrade to build your network.',
        code: 'UPGRADE_REQUIRED'
      }, { status: 403 })
    }

    step = 'insert_saved_profiles'
    const { error } = await adminClient
      .from('saved_profiles')
      .insert({ user_id: supabaseUserId, saved_id: targetUserId, reason: reason || null })

    if (error) {
        if (error.code === '23505') {
            return Response.json({ success: true, message: 'Already saved' })
        }
        throw error
    }

    return Response.json({ success: true })
  } catch (err: any) {
    console.error(`[save] POST error at step ${step}:`, err)
    return Response.json({ error: `Failed at ${step}: ${err?.message || String(err)}` }, { status: 500 })
  }
}

/**
 * DELETE /api/users/[userId]/save
 * Removes a profile from the current user's bookmarks.
 */
export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const { userId: targetUserId } = await params
    const { userId: clerkId } = await auth()
    
    if (!clerkId) return unauthorizedResponse()
    
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createAdminClient()
    const { error } = await supabase
      .from('saved_profiles')
      .delete()
      .eq('user_id', supabaseUserId)
      .eq('saved_id', targetUserId)

    if (error) throw error

    return Response.json({ success: true })
  } catch (err) {
    console.error('[save] DELETE error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
