import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

export async function POST(request: Request) {
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const supabase = await createAdminClient()

  // Get user details
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, full_name, email')
    .eq('clerk_id', clerkId)
    .single()

  if (userError || !user) {
    return Response.json({ error: 'User not found' }, { status: 404 })
  }

  // Update verification status in profile
  await supabase
    .from('client_profiles')
    .update({ verification_status: 'pending' })
    .eq('user_id', user.id)

  // Get all admins
  const { data: admins } = await supabase
    .from('admin_accounts')
    .select('user_id')

  // Send notifications to all admins
  if (admins && admins.length > 0) {
    const notifications = admins.map(admin => ({
      user_id: admin.user_id,
      title: 'Verification Request',
      message: `${user.full_name || 'A client'} has requested verification. Review their profile.`,
      type: 'system',
      is_read: false,
      metadata: {
        link: `/profile/client/${clerkId}`,
        action: 'review_verification'
      }
    }))

    await supabase.from('notifications').insert(notifications)
  }

  return Response.json({ success: true, message: 'Verification request sent' })
}
