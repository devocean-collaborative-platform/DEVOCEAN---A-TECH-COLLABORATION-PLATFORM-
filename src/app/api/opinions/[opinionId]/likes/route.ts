import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function GET(req: Request, { params }: { params: Promise<{ opinionId: string }> }) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { opinionId } = await params
    
    const { searchParams } = new URL(req.url)
    const cursor = parseInt(searchParams.get('cursor') || '0', 10)
    const limit = parseInt(searchParams.get('limit') || '10', 10)

    const admin = await createAdminClient()
    const { data, error } = await admin
      .from('opinion_likes')
      .select('user:users!user_id(id, full_name, username, avatar_url, tagline)')
      .eq('opinion_id', opinionId)
      .range(cursor, cursor + limit - 1)
      
    if (error) throw error
    
    const hasNextPage = data && data.length === limit
    const nextCursor = hasNextPage ? cursor + limit : undefined
    
    const likers = (data ?? []).map((row: any) => row.user).filter(Boolean)
    
    return NextResponse.json({
      likers,
      nextCursor
    })
  } catch (error) {
    console.error('[OPINION_LIKES_GET]', error)
    return NextResponse.json({ error: 'Unable to load likes' }, { status: 500 })
  }
}
