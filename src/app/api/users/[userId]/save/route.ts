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
  try {
    const { userId: targetUserId } = await params
    const { userId: clerkId } = await auth()
    
    if (!clerkId) return unauthorizedResponse()
    
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    if (supabaseUserId === targetUserId) {
        return Response.json({ error: 'Cannot save your own profile' }, { status: 400 })
    }

    // ── Resolve user & check tier ──────────────────────────────────────────
    const adminClient = await createAdminClient()
    const { data: currentUser } = await adminClient
      .from('users')
      .select('subscription_tier, is_suspended, is_banned')
      .eq('id', supabaseUserId)
      .single()

    if (!currentUser) return Response.json({ error: 'User not found' }, { status: 404 })
    
    if (!!currentUser.is_suspended || !!currentUser.is_banned) {
      return Response.json({ error: 'Action restricted' }, { status: 403 })
    }

    if (currentUser.subscription_tier === 'free') {
      return Response.json({ 
        error: 'Pro Feature Required', 
        message: 'Saving profiles is a DEVOCEAN Pro feature. Upgrade to build your network.',
        code: 'UPGRADE_REQUIRED'
      }, { status: 403 })
    }

    const { error } = await adminClient
      .from('saved_profiles')
      .insert({ user_id: supabaseUserId, saved_id: targetUserId })

    if (error) {
        if (error.code === '23505') {
            return Response.json({ success: true, message: 'Already saved' })
        }
        throw error
    }

    return Response.json({ success: true })
  } catch (err) {
    console.error('[save] POST error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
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
