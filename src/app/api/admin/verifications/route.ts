import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'
import { z } from 'zod'
import { revalidatePath } from 'next/cache'

const VerificationActionSchema = z.object({
  user_id: z.string().uuid(),
  action: z.enum(['verify', 'reject']),
  reason: z.string().max(500).optional(),
})

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireAdmin()
    const supabase = await getAdminSupabase()

    const { data: verifications, error } = await supabase
      .from('users')
      .select(`
        id,
        full_name,
        email,
        avatar_url,
        user_role,
        created_at,
        client_profiles!inner(
          verification_status,
          company_name,
          company_website,
          industry
        )
      `)
      .eq('user_role', 'client')
      .eq('client_profiles.verification_status', 'pending')

    if (error) {
      console.error('[admin/verifications GET] error:', error)
      return NextResponse.json({ error: 'Failed to fetch pending verifications' }, { status: 500 })
    }

    const mapped = (verifications || []).map(u => ({
      ...u,
      profile: Array.isArray(u.client_profiles) ? u.client_profiles[0] : u.client_profiles
    }))

    return NextResponse.json({ verifications: mapped })
  } catch (err) {
    return handleAdminError(err)
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const admin = await requireAdmin()
    const supabase = await getAdminSupabase()
    
    let body: any
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    const parsed = VerificationActionSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 })
    }

    const { user_id, action, reason } = parsed.data
    const newStatus = action === 'verify' ? 'verified' : 'rejected'

    // 1. Update client_profiles
    const { error: updateError } = await supabase
      .from('client_profiles')
      .update({ verification_status: newStatus })
      .eq('user_id', user_id)

    if (updateError) throw updateError

    // 2. If verified, also update main users table is_verified flag
    if (action === 'verify') {
      await supabase
        .from('users')
        .update({ is_verified: true })
        .eq('id', user_id)
    }

    // 3. Log action
    await supabase.from('admin_action_log').insert({
      admin_id: admin.supabaseUserId,
      action_type: action === 'verify' ? 'verify_client' : 'reject_client',
      target_type: 'user',
      target_id: user_id,
      details: { 
        reason: reason || 'No reason provided', 
        action,
        status: newStatus
      }
    })

    // 4. Send notification (optional, assuming system handles this via triggers or we can add it later)
    // For now, revalidate
    revalidatePath('/admin/verifications')
    revalidatePath(`/profile/client/${user_id}`)

    return NextResponse.json({ success: true, status: newStatus })
  } catch (err) {
    return handleAdminError(err)
  }
}
