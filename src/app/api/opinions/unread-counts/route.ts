import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { lastSeenByCategory } = body // { "Tech": "2024-05-01T...Z", ... }

    if (!lastSeenByCategory || typeof lastSeenByCategory !== 'object') {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
    }

    const supabase = await createClient()
    const unreadCounts: Record<string, number> = {}

    // To prevent hitting the DB too hard, we can do parallel count queries.
    // In Supabase we can use exact count
    const promises = Object.entries(lastSeenByCategory).map(async ([category, timestamp]) => {
      // If timestamp is null/empty, we might want to just return 0 or maybe return the total count. Let's say we return count in last 30 days if no timestamp.
      let query = supabase
        .from('opinions')
        .select('*', { count: 'exact', head: true })
        .eq('category', category)
      
      if (timestamp) {
        query = query.gt('created_at', timestamp as string)
      } else {
        // If they never visited, maybe just show new ones from last 7 days? Or 0.
        // Let's just show opinions from the last 7 days if they've never seen it
        const sevenDaysAgo = new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
        query = query.gt('created_at', sevenDaysAgo.toISOString())
      }

      const { count, error } = await query
      if (!error && count !== null) {
        unreadCounts[category] = count
      }
    })

    await Promise.all(promises)

    return NextResponse.json({ counts: unreadCounts })
  } catch (error) {
    console.error('[unread-counts] Error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

