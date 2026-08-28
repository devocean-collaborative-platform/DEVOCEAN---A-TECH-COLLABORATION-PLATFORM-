import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function GET(_req: Request, { params }: { params: Promise<{ opinionId: string }> }) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { opinionId } = await params
    const admin = await createAdminClient()
    const { data, error } = await admin
      .from('opinion_likes')
      .select('user:users!user_id(id, full_name, username, avatar_url, tagline)')
      .eq('opinion_id', opinionId)
    if (error) throw error
    return NextResponse.json((data ?? []).map((row: any) => row.user).filter(Boolean))
  } catch (error) {
    console.error('[OPINION_LIKES_GET]', error)
    return NextResponse.json({ error: 'Unable to load likes' }, { status: 500 })
  }
}
