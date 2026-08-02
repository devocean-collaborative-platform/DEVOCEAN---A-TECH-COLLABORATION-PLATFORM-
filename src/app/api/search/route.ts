import { createClient } from '@/lib/supabase/server'
import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import type { NextRequest } from 'next/server'
import { checkRateLimit, searchRatelimit } from '@/lib/rate-limit'

// ─────────────────────────────────────────────────────────────────────────────
// Validation schema for GET /api/search query params
// ─────────────────────────────────────────────────────────────────────────────

const SearchQuerySchema = z.object({
  /** Full-text search query — min 2 chars to prevent noisy results */
  q: z
    .string()
    .min(2, 'Query must be at least 2 characters')
    .max(200, 'Query must be at most 200 characters')
    .transform((v) => v.trim()),

  /** Entity type filter. Defaults to 'all'. */
  type: z
    .enum(['all', 'users', 'projects'])
    .default('all'),

  /** Optional tech_domain filter applied to both entity types */
  domain: z.string().max(80).optional(),

  /** Max results PER entity type (not total). Hard-capped at 25. */
  limit: z
    .string()
    .optional()
    .transform((v) => Math.min(25, Math.max(1, Number(v ?? '10'))))
    .pipe(z.number().int().min(1).max(25)),
})

// ─────────────────────────────────────────────────────────────────────────────
// Response shapes (mirrored from useSearch.ts hook)
// ─────────────────────────────────────────────────────────────────────────────

interface UserResult {
  type: 'user'
  id: string
  full_name: string
  username: string
  avatar_url: string | null
  primary_domain: string | null
  tagline: string | null
  is_verified: boolean
  is_suspended: boolean
  is_banned: boolean
  is_active: boolean
  collab_count: number
  /** Pro users appear above free users in search results */
  subscription_tier: string
  /** search_priority: 1 = Pro, 2 = Free. Used for sort. */
  search_priority: number
  overall_rating: number
  github_verified?: boolean
  github_stars?: number
}

interface ProjectResult {
  type: 'project'
  id: string
  title: string
  description: string
  tech_domain: string
  project_type: string
  image_url: string | null
  live_url: string | null
  github_url: string | null
  view_count: number
  likes_count: number
  created_at: string
  project_tech_stack: { tech: string }[]
  user_id: string
  creator: {
    id: string
    full_name: string
    avatar_url: string | null
    primary_domain: string
    is_verified: boolean
    collab_count: number
  }
  subscription_tier: string
  search_priority: number
}

type SearchResult = UserResult | ProjectResult

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/search
//
// Uses PostgreSQL full-text search via `plainto_tsquery('english', q)` against
// the `search_index` table (TSVECTOR column `search_text`, GIN-indexed).
//
// PRIORITY SEARCH RULES:
//  1. Pro users (subscription_tier = 'pro') appear FIRST
//  2. Among Pro: sorted by overall_rating DESC
//  3. Free users appear below ALL Pro users
//  4. Among Free: sorted by overall_rating DESC
//  5. Admin users: treated same as Pro (priority = 1)
//
// Strategy:
//  1. FTS on search_index → get matching entity_ids
//  2. Batch-fetch users with subscription_tier + overall_rating
//  3. Server-side sort: priority ASC, overall_rating DESC
//  4. Return sorted results
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    // ── Rate limit: 60 searches / 60s per user (or IP if anonymous) ───────────
    const { userId: currentClerkId } = await auth()
    const rateLimitKey = currentClerkId ?? (request.headers.get('x-forwarded-for') ?? 'anonymous')
    const rateLimitResp = await checkRateLimit(searchRatelimit, rateLimitKey)
    if (rateLimitResp) return rateLimitResp

    // ── Validate query params ─────────────────────────────────────────────
    const rawParams = {
      q:      searchParams.get('q') ?? '',
      type:   searchParams.get('type') ?? 'all',
      domain: searchParams.get('domain') ?? undefined,
      limit:  searchParams.get('limit') ?? '10',
    }

    const parsed = SearchQuerySchema.safeParse(rawParams)
    if (!parsed.success) {
      return Response.json(
        { error: 'Invalid search params', issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const { q, type, domain, limit } = parsed.data

    const supabase = await createClient()

    let currentRole: string | null = null
    let currentInternalId: string | null = null

    if (currentClerkId) {
      const { data: currentUser } = await supabase
        .from('users')
        .select('id, user_role')
        .eq('clerk_id', currentClerkId)
        .maybeSingle()
      if (currentUser) {
        currentRole = currentUser.user_role
        currentInternalId = currentUser.id
      }
    }

    const wantsUsers    = type === 'all' || type === 'users'
    const wantsProjects = type === 'all' || type === 'projects'

    // ── Step 1: FTS on search_index → resolve entity IDs ─────────────────

    const userIdsP: Promise<string[]> = wantsUsers
      ? (async () => {
          let q2 = supabase
            .from('search_index')
            .select('entity_id')
            .eq('entity_type', 'user')
            .textSearch('search_text', q, { type: 'plain', config: 'english' })
            .limit(limit * 2)

          if (domain) q2 = q2.eq('tech_domain', domain)

          const { data, error } = await q2
          if (error) {
            console.error('[search] user FTS error:', error)
            return []
          }
          return data?.map((r) => r.entity_id) ?? []
        })()
      : Promise.resolve([])

    const projectIdsP: Promise<string[]> = wantsProjects
      ? (async () => {
          let q2 = supabase
            .from('search_index')
            .select('entity_id')
            .eq('entity_type', 'project')
            .textSearch('search_text', q, { type: 'plain', config: 'english' })
            .limit(limit * 2)

          if (domain) q2 = q2.eq('tech_domain', domain)

          const { data, error } = await q2
          if (error) {
            console.error('[search] project FTS error:', error)
            return []
          }
          return data?.map((r) => r.entity_id) ?? []
        })()
      : Promise.resolve([])

    const [userIds, projectIds] = await Promise.all([userIdsP, projectIdsP])

    // ── Step 2: Batch-fetch matched entity rows ────────────────────────────

    const usersP: Promise<UserResult[]> = userIds.length > 0
      ? (async () => {
          const { data, error } = await supabase
            .from('users')
            .select(`
              id, full_name, username, avatar_url, primary_domain, tagline, 
              is_verified, is_suspended, is_banned, is_active, collab_count, 
              subscription_tier, overall_rating, search_appearances, 
              github_verified, github_stars, user_role, is_profile_public,
              client_profiles(profile_visibility)
            `)
            .in('id', userIds.slice(0, limit))
            .eq('is_active', true)

          if (error) {
            console.error('[search] users fetch error:', error)
            return []
          }

          // Filter by visibility
          const filtered = (data ?? []).filter((u: any) => {
            // Owners can always see themselves
            if (currentInternalId && u.id === currentInternalId) return true
            
            // Check if profile is public
            if (u.is_profile_public === false) return false
            
            // If it's a client, check visibility
            if (u.user_role === 'client') {
              // Handle single object or array (supabase returns single for 1:1 usually but sometimes array)
              const profile = Array.isArray(u.client_profiles) ? u.client_profiles[0] : u.client_profiles
              const visibility = profile?.profile_visibility || 'developers_only'
              
              if (visibility === 'private') return false
              if (visibility === 'developers_only' && currentRole !== 'developer' && currentRole !== 'admin') return false
            }
            
            return true
          })

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const mapped = (filtered as any[]).map((u) => {
            const tier = (u.subscription_tier as string | null) ?? 'free'
            // Ranking Logic:
            // Priority 1: Paid (Pro/Enterprise)
            // Priority 2: Verified (GitHub or DEVOCEAN Manual)
            // Priority 3: Standard Free
            let searchPriority = 3
            if (tier === 'pro' || tier === 'enterprise') {
              searchPriority = 1
            } else if (u.is_verified || u.github_verified) {
              searchPriority = 2
            }

            return {
              type:              'user' as const,
              id:                u.id,
              full_name:         u.full_name,
              username:          u.username,
              avatar_url:        u.avatar_url,
              primary_domain:    u.primary_domain,
              tagline:           u.tagline,
              is_verified:       u.is_verified ?? false,
              is_suspended:      u.is_suspended ?? false,
              is_banned:         u.is_banned ?? false,
              is_active:         u.is_active ?? true,
              collab_count:      u.collab_count ?? 0,
              subscription_tier: tier,
              search_priority:   searchPriority,
              overall_rating:    (u.overall_rating as number | null) ?? 0,
              github_verified:   u.github_verified ?? false,
              github_stars:      u.github_stars ?? 0,
            }
          })

          // ── Priority sort (applied server-side before response) ────────
          // Rule 1-4: Pro first, then within each tier sort by rating DESC
          mapped.sort((a, b) => {
            if (a.search_priority !== b.search_priority) {
              return a.search_priority - b.search_priority
            }
            return b.overall_rating - a.overall_rating
          })

          // ── Async Background Increment for search_appearances ────────────
          // We don't await this so it doesn't block the search response.
          Promise.all(
            (data ?? []).map((u: any) => {
              const currentCount = u.search_appearances ? Number(u.search_appearances) : 0;
              return supabase
                .from('users')
                .update({ search_appearances: currentCount + 1 } as any)
                .eq('id', u.id);
            })
          ).catch((err) => console.error('[search] increment error:', err));

          return mapped
        })()
      : Promise.resolve([])

    const projectsP: Promise<ProjectResult[]> = projectIds.length > 0
      ? (async () => {
          const { data, error } = await supabase
            .from('projects')
            .select(`
              id,
              title,
              description,
              tech_domain,
              project_type,
              image_url,
              live_url,
              github_url,
              view_count,
              like_count,
              created_at,
              project_tech_stack ( tech ),
              user_id,
              creator:users!user_id ( id, full_name, avatar_url, primary_domain, is_verified, collab_count, subscription_tier )
            `)
            .in('id', projectIds.slice(0, limit))

          if (error) {
            console.error('[search] projects fetch error:', error)
            return []
          }

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const mapped = (data ?? []).map((p: any) => {
            const creator = Array.isArray(p.creator) ? p.creator[0] : p.creator
            const tier = creator?.subscription_tier ?? 'free'
            const searchPriority = (tier === 'pro' || tier === 'enterprise') ? 1 : 2

            return {
              type:        'project' as const,
              id:          p.id,
              title:       p.title,
              description: p.description,
              tech_domain: p.tech_domain,
              project_type: p.project_type,
              image_url:   p.image_url,
              live_url:    p.live_url,
              github_url:  p.github_url,
              view_count:  p.view_count || 0,
              likes_count: p.like_count || 0,
              created_at:  p.created_at,
              project_tech_stack: p.project_tech_stack || [],
              user_id:     p.user_id,
              creator: {
                id:             creator?.id || p.user_id,
                full_name:      creator?.full_name || 'Unknown',
                avatar_url:     creator?.avatar_url || null,
                primary_domain: creator?.primary_domain || p.tech_domain,
                is_verified:    creator?.is_verified ?? false,
                collab_count:   creator?.collab_count ?? 0
              },
              subscription_tier: tier,
              search_priority: searchPriority,
            }
          })

          // ── Priority sort for projects ──────────────────────────────────
          // Boost paid users to top of project results
          mapped.sort((a, b) => a.search_priority - b.search_priority)

          return mapped
        })()
      : Promise.resolve([])

    const [users, projects] = await Promise.all([usersP, projectsP])

    // ── Step 3: Build response ─────────────────────────────────────────────
    const results: SearchResult[] = [
      ...users as SearchResult[],
      ...projects as SearchResult[],
    ]

    return Response.json(
      {
        data: {
          results,
          users,
          projects,
          totalCount: results.length,
          query: q,
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=30',
        },
      }
    )
  } catch (err) {
    console.error('[search] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

