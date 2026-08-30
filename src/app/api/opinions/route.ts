import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getCachedData, invalidateCacheByPrefix } from '@/lib/redis'
import { checkOnboarding } from '@/lib/auth'
import { checkRateLimit, writeRatelimit } from '@/lib/rate-limit'

// Cache TTL for opinions feed: 30 seconds for popular sorts, 10 for search
const OPINIONS_CACHE_TTL = 30

export async function GET(req: Request) {
  try {
    const { userId } = await auth()
    const { searchParams } = new URL(req.url)
    const limit = parseInt(searchParams.get('limit') || '10', 10)
    const pageParam = parseInt(searchParams.get('pageParam') || '0', 10)
    const sort = searchParams.get('sort') || 'latest'
    const category = searchParams.get('category') // NEW: category parameter
    const search = searchParams.get('search')

    const supabase = await createAdminClient()
    
    // Calculate range
    const from = pageParam * limit
    const to = from + limit - 1

    const selectString = sort === 'saved' 
      ? `
        *,
        user:users!user_id(id, full_name, username, avatar_url, primary_domain, tagline, subscription_tier, is_verified, clerk_id, admin_accounts!admin_accounts_user_id_fkey(is_active), user_tech_stack(tech)),
        opinion_hashtags(hashtag),
        opinion_saves!inner(user_id),
        signal_helpers(count)
      `
      : `
        *,
        user:users!user_id(id, full_name, username, avatar_url, primary_domain, tagline, subscription_tier, is_verified, clerk_id, admin_accounts!admin_accounts_user_id_fkey(is_active), user_tech_stack(tech)),
        opinion_hashtags(hashtag),
        signal_helpers(count)
      `

    let query = supabase
      .from('opinions')
      .select(selectString)

    if (category && category !== 'All') {
      // Allow category filter to also filter by signal_type if they match
      if (['blocker', 'experiment', 'co-builder', 'progress', 'build-log'].includes(category)) {
        query = query.eq('signal_type', category)
      } else {
        query = query.eq('category', category)
      }
    }

    if (search && search.trim().length > 0) {
      const term = `%${search.trim()}%`
      
      // 1. Find matching users
      const { data: users } = await supabase
        .from('users')
        .select('id')
        .or(`full_name.ilike.${term},username.ilike.${term}`)
      const userIds = users?.map((u: any) => u.id) || []

      // 2. Find matching hashtags
      const { data: tags } = await supabase
        .from('opinion_hashtags')
        .select('opinion_id')
        .ilike('hashtag', term)
      const tagOpinionIds = tags?.map((t: any) => t.opinion_id) || []

      // 3. Build OR filter
      const orFilters = [
        `title.ilike.${term}`,
        `body.ilike.${term}`
      ]
      
      if (userIds.length > 0) {
        orFilters.push(`user_id.in.(${userIds.join(',')})`)
      }
      
      if (tagOpinionIds.length > 0) {
        orFilters.push(`id.in.(${tagOpinionIds.join(',')})`)
      }

      query = query.or(orFilters.join(','))
    }

    query = query.range(from, to)

    if (sort === 'saved' && userId) {
      const { data: dbUser } = await supabase.from('users').select('id').eq('clerk_id', userId).single()
      if (dbUser) {
        // Correct way to filter in Supabase: the !inner in select already does the filtering
        // by applying the eq to the joined table
        query = query.eq('opinion_saves.user_id', dbUser.id)
      }
    }

    if (sort === 'liked') {
      query = query.order('like_count', { ascending: false }).order('created_at', { ascending: false })
    } else if (sort === 'discussed') {
      query = query.order('comment_count', { ascending: false }).order('created_at', { ascending: false })
    } else {
      // Default to latest
      query = query.order('created_at', { ascending: false })
    }

    // ── Redis cache for the base feed (skip for saved/search – personalised) ──
    const isCacheable = sort !== 'saved' && !search
    const cacheKey = `opinions:feed:${sort}:${category ?? 'all'}:${pageParam}:${limit}`

    let opinionsData: any[]
    if (isCacheable) {
      opinionsData = await getCachedData(
        cacheKey,
        async () => {
          const { data, error } = await query
          if (error) throw error
          return data ?? []
        },
        OPINIONS_CACHE_TTL
      )
    } else {
      const { data, error: opinionsError } = await query
      if (opinionsError) throw opinionsError
      opinionsData = data ?? []
    }

    // Map the hashtags directly into a flat array of strings
    const feedItems = (opinionsData ?? []).map((op: any) => {
      // Extract count from signal_helpers array
      const helpCount = op.signal_helpers?.[0]?.count ?? 0;
      
      return {
        ...op,
        help_count: helpCount,
        signal_helpers: undefined, // remove raw from response
        hashtags: op.opinion_hashtags ? op.opinion_hashtags.map((h: any) => h.hashtag) : [],
        user: op.user ? {
          ...op.user,
          is_admin: Array.isArray(op.user.admin_accounts) 
            ? op.user.admin_accounts.some((a: any) => a.is_active)
            : !!op.user.admin_accounts?.is_active
        } : null
      }
    })

    // If logged in, fetch which ones the user liked
    if (userId && feedItems.length > 0) {
      const opinionIds = feedItems.map((op: any) => op.id)
      
      const { data: dbUser } = await supabase.from('users').select('id').eq('clerk_id', userId).single()
      
      if (dbUser) {
         const [likesRes, savesRes, helpersRes] = await Promise.all([
           supabase
            .from('opinion_likes')
            .select('opinion_id')
            .eq('user_id', dbUser.id)
            .in('opinion_id', opinionIds),
           supabase
            .from('opinion_saves')
            .select('opinion_id')
            .eq('user_id', dbUser.id)
            .in('opinion_id', opinionIds),
           supabase
            .from('signal_helpers')
            .select('opinion_id')
            .eq('user_id', dbUser.id)
            .in('opinion_id', opinionIds)
         ])
         
         const likedSet = new Set((likesRes.data ?? []).map((l: any) => l.opinion_id))
         const savedSet = new Set((savesRes.data ?? []).map((s: any) => s.opinion_id))
         const helperSet = new Set((helpersRes.data ?? []).map((h: any) => h.opinion_id))

         feedItems.forEach((op: any) => {
           op.user_liked = likedSet.has(op.id)
           op.user_saved = savedSet.has(op.id)
           op.user_offered_help = helperSet.has(op.id)
           op.is_owner = op.user_id === dbUser.id
         })
      }
    } else {
      feedItems.forEach((op: any) => {
        op.is_owner = false
        op.user_offered_help = false
      })
    }

    // Determine if there is a next page
    // (If we fetched `limit` items, there might be another page)
    const nextCursor = feedItems.length === limit ? pageParam + 1 : null

    return NextResponse.json({
      items: feedItems,
      nextCursor
    })

  } catch (error: any) {
    console.error('Opinions GET Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const rateLimitResp = await checkRateLimit(writeRatelimit, userId)
    if (rateLimitResp) return rateLimitResp

    const onboardingResp = await checkOnboarding(userId)
    if (onboardingResp) return onboardingResp

    const bodyData = await req.json()
    const { 
      title, 
      body, 
      category, 
      hashtags = [], 
      link_urls = [], 
      image_urls = [],
      signal_type = 'general',
      build_log_id = null,
      tech_requirements = null 
    } = bodyData

    if (!body || body.length < 20 || body.length > 3000) {
       return NextResponse.json({ error: 'Body must be exactly between 20 and 3000 characters' }, { status: 400 })
    }

    // Use Admin Client for Mutations to skip RLS
    const supabase = await createAdminClient()
    const { data: dbUser } = await supabase
      .from('users')
      .select('id, is_suspended, is_banned')
      .eq('clerk_id', userId)
      .single()
      
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    if (!!dbUser.is_suspended || !!dbUser.is_banned) {
      return NextResponse.json({ 
        error: 'Action restricted. Your account is currently suspended or banned.',
        code: 'USER_RESTRICTED'
      }, { status: 403 })
    }

    // Insert opinion
    const { data: opinion, error: opError } = await supabase.from('opinions').insert({
      user_id: dbUser.id,
      title: title || null,
      body,
      category: category || null,
      link_urls: link_urls.length ? link_urls : null,
      image_urls: image_urls.length ? image_urls : null,
      signal_type: signal_type || 'general',
      build_log_id: build_log_id || null,
      tech_requirements: tech_requirements || null
    }).select().single()

    if (opError) throw opError

    // Insert hashtags if any
    if (hashtags.length > 0) {
       const tagInserts = hashtags.map((tag: string) => ({
         opinion_id: opinion.id,
         hashtag: tag.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50)
       })).filter((t: any) => t.hashtag.length >= 2)

       if (tagInserts.length > 0) {
         await supabase.from('opinion_hashtags').insert(tagInserts)
       }
    }

    // Invalidate opinions feed cache
    await invalidateCacheByPrefix('opinions:feed:')

    // --- EMAIL NOTIFICATIONS (Followers) ---
    try {
      // 1. Fetch followers with email notifications enabled
      const { data: followers } = await supabase
        .from('follows')
        .select(`
          follower:users!follower_id(id, email, full_name, email_notifications)
        `)
        .eq('following_id', dbUser.id)

      if (followers && followers.length > 0) {
        const { getNewBuildPostEmailHtml, sendEmail } = await import('@/lib/email/resend')
        const { shouldSendEmailNotification } = await import('@/lib/email/rate-limit')
        
        // Fetch author's name
        const { data: author } = await supabase.from('users').select('full_name').eq('id', dbUser.id).single()
        const authorName = author?.full_name || 'A developer you follow'

        for (const f of followers) {
          const followerUser = f.follower as any;
          if (followerUser && followerUser.email && followerUser.email_notifications !== false) {
            // Apply rate limit: max 1 "new_post" email per hour per follower
            const canSend = await shouldSendEmailNotification(followerUser.id, 'new_post', 60)
            if (canSend) {
              const postUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://devocean.com') + '/opinions/' + opinion.id
              const html = getNewBuildPostEmailHtml(authorName, title || 'New Build Post', postUrl)
              
              // Await the email so Vercel does not kill the lambda
              await sendEmail({
                to: followerUser.email,
                subject: authorName + ' just posted a new update',
                html
              })
            }
          }
        }
      }
    } catch (emailErr) {
      console.error('Failed to send follower emails:', emailErr)
    }

    return NextResponse.json(opinion)
    
  } catch (error: any) {
    console.error('Opinions POST Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(req.url)
    const opinionId = searchParams.get('id')

    if (!opinionId) return NextResponse.json({ error: 'Opinion ID required' }, { status: 400 })

    const supabase = await createAdminClient()
    
    // Resolve user
    const { data: dbUser } = await supabase.from('users').select('id').eq('clerk_id', clerkId).single()
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    // Fetch opinion to check ownership and get image_urls
    const { data: opinion } = await supabase.from('opinions').select('user_id, image_urls').eq('id', opinionId).single()
    if (!opinion) return NextResponse.json({ error: 'Opinion not found' }, { status: 404 })

    // Check if user is Admin for override
    const { data: adminAccount } = await supabase
      .from('admin_accounts')
      .select('id')
      .eq('user_id', dbUser.id)
      .eq('is_active', true)
      .maybeSingle()

    const isAdmin = !!adminAccount
    const isOwner = opinion.user_id === dbUser.id

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Delete
    const { error: deleteError } = await supabase.from('opinions').delete().eq('id', opinionId)
    if (deleteError) throw deleteError

    // Log administrative action if performed by admin (on someone else's content)
    if (isAdmin && !isOwner) {
      await (supabase as any).from('admin_action_log').insert({
        admin_id: dbUser.id,
        action_type: 'delete_opinion',
        target_type: 'opinion',
        target_id: opinionId,
        details: {
          deleted_at: new Date().toISOString(),
          original_owner_id: opinion.user_id,
          reason: 'Administrative moderation'
        }
      })
    }

    // Delete images from Cloudflare R2 / S3
    if (opinion.image_urls && Array.isArray(opinion.image_urls) && opinion.image_urls.length > 0) {
      import('@/utils/s3').then(({ s3, BUCKET_NAME }) => {
        import('@aws-sdk/client-s3').then(({ DeleteObjectCommand }) => {
          opinion.image_urls.forEach((imageUrl: string) => {
            try {
              const url = new URL(imageUrl)
              const key = url.pathname.startsWith('/') ? url.pathname.substring(1) : url.pathname;
              const command = new DeleteObjectCommand({
                Bucket: BUCKET_NAME,
                Key: key
              });
              s3.send(command).catch(err => {
                console.error('Failed to delete opinion image from R2:', err);
              });
            } catch (innerErr) {
              console.error('Inner error while deleting opinion image from R2:', innerErr);
            }
          });
        });
      });
    }

    // Invalidate opinions feed cache
    await invalidateCacheByPrefix('opinions:feed:')

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Opinions DELETE Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }


}
