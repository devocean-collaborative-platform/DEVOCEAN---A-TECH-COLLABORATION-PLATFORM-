import { NextRequest, NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const query = searchParams.get('q')

    if (!query || query.trim().length < 2) {
      return NextResponse.json({ users: [], opinions: [] })
    }

    const supabase = await createAdminClient()
    const searchTerm = `%${query.trim()}%`

    // Search Users by full_name, username, profession, location, or about
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, full_name, username, avatar_url, primary_profession, location, subscription_tier, is_verified, github_verified')
      .or(`full_name.ilike.${searchTerm},username.ilike.${searchTerm},primary_profession.ilike.${searchTerm},location.ilike.${searchTerm},about.ilike.${searchTerm}`)
      .limit(10)

    if (usersError) {
      console.error('[search-users API] usersError', usersError)
    }

    // Search Opinions by title or body
    const { data: opinions, error: opinionsError } = await supabase
      .from('opinions')
      .select(`
        id,
        title,
        body,
        user_id,
        user:users!user_id (
          full_name,
          username,
          subscription_tier
        )
      `)
      .or(`title.ilike.${searchTerm},body.ilike.${searchTerm}`)
      .limit(10)

    if (opinionsError) {
      console.error('[search-opinions API] opinionsError', opinionsError)
    }

    // Sort Users: Pro/Enterprise first
    const sortedUsers = (users || []).map((u: any) => ({
      ...u,
      search_priority: (u.subscription_tier === 'pro' || u.subscription_tier === 'enterprise') ? 1 : (u.is_verified || u.github_verified) ? 2 : 3
    })).sort((a, b) => a.search_priority - b.search_priority).slice(0, 5)

    // Sort Opinions: Pro/Enterprise first
    const sortedOpinions = (opinions || []).map(o => {
      const user = Array.isArray(o.user) ? o.user[0] : o.user as any
      const tier = user?.subscription_tier ?? 'free'
      return {
        id: o.id,
        title: o.title,
        body: o.body,
        user_id: o.user_id,
        user_name: user?.full_name || user?.username || 'Unknown',
        subscription_tier: tier,
        search_priority: (tier === 'pro' || tier === 'enterprise') ? 1 : 2
      }
    })
    .sort((a, b) => a.search_priority - b.search_priority)
    .slice(0, 5)

    return NextResponse.json({
      users: sortedUsers,
      opinions: sortedOpinions
    })
  } catch (err: any) {
    console.error('[search-users-opinions API] Error', err)
    return NextResponse.json({ error: 'Internal Error' }, { status: 500 })
  }
}

