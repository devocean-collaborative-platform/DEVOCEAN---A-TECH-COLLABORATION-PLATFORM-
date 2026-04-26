import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin()
    const supabase = await getAdminSupabase()

    // Clear the user_review_sessions table
    // This effectively resets the "already shown" state for everyone
    const { error } = await supabase
      .from('user_review_sessions')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000') // Deletes all rows

    if (error) {
      console.error('[admin/engagement/reset] Error:', error)
      return NextResponse.json({ error: 'Failed to reset sessions' }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: 'All engagement sessions have been reset.' })
  } catch (err) {
    return handleAdminError(err)
  }
}

