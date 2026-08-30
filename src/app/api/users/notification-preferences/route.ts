import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'

// GET /api/users/notification-preferences — fetch current preference
export async function GET() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const supabase = await createAdminClient()
    const { data: user } = await supabase
      .from('users')
      .select('email_notifications')
      .eq('clerk_id', clerkId)
      .single()

    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    return NextResponse.json({ email_notifications: user.email_notifications ?? true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// PATCH /api/users/notification-preferences — toggle email notifications
export async function PATCH(req: Request) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json()
    const { email_notifications } = body

    if (typeof email_notifications !== 'boolean') {
      return NextResponse.json({ error: 'email_notifications must be a boolean' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    const { error } = await supabase
      .from('users')
      .update({ email_notifications })
      .eq('clerk_id', clerkId)

    if (error) throw error

    return NextResponse.json({ success: true, email_notifications })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
