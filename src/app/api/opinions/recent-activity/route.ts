import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function GET(req: Request) {
  try {
    const supabase = await createAdminClient()

    // 1. Fetch recent developers
    // We fetch the latest 50 opinions to extract unique recent developers
    const { data: opinionsData, error: opinionsError } = await supabase
      .from('opinions')
      .select('user_id, created_at, user:users!user_id(id, full_name, avatar_url, tagline, primary_domain)')
      .order('created_at', { ascending: false })
      .limit(50)

    if (opinionsError) throw opinionsError

    const recentDevelopers: any[] = []
    const seenUserIds = new Set<string>()

    if (opinionsData) {
      for (const op of opinionsData) {
        if (op.user && !seenUserIds.has(op.user_id)) {
          seenUserIds.add(op.user_id)
          // We assume user is returned as an object (single result due to !inner or fkey)
          // Handle potential array wrapping depending on Supabase relations, though typically it's an object if 1:1
          const userObj = Array.isArray(op.user) ? op.user[0] : op.user
          
          if (userObj) {
             recentDevelopers.push({
               id: userObj.id,
               full_name: userObj.full_name,
               avatar_url: userObj.avatar_url,
               tagline: userObj.tagline || userObj.primary_domain || 'Developer'
             })
          }
        }
        if (recentDevelopers.length >= 5) break;
      }
    }

    // 2. Fetch trending hashtags
    // Take hashtags from the 10 most recent posts and find the ones used most frequently.
    const { data: recentPosts, error: recentPostsError } = await supabase
      .from('opinions')
      .select('id, opinion_hashtags(hashtag)')
      .order('created_at', { ascending: false })
      .limit(10)

    if (recentPostsError) {
        console.error("Recent posts fetch error", recentPostsError);
    }

    const trendingHashtags: string[] = []
    if (recentPosts) {
      const counts: Record<string, number> = {}
      
      // Iterate through the 10 most recent posts
      recentPosts.forEach((post: any) => {
        if (post.opinion_hashtags) {
          post.opinion_hashtags.forEach((h: any) => {
            counts[h.hashtag] = (counts[h.hashtag] || 0) + 1
          })
        }
      })
      
      // Sort by frequency (descending)
      const sortedHashtags = Object.entries(counts)
        .sort((a, b) => b[1] - a[1]) // sort by frequency
        .map(entry => entry[0])

      trendingHashtags.push(...sortedHashtags.slice(0, 7))
    }

    return NextResponse.json({
      recentDevelopers,
      trendingHashtags
    })

  } catch (error: any) {
    console.error('Recent Activity GET Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
