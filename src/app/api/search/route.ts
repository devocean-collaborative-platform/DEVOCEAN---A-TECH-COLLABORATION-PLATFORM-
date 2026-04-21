import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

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
  /** Pro users appear above free users in search results */
  subscription_tier: string
  /** search_priority: 1 = Pro, 2 = Free. Used for sort. */
  search_priority: number
  overall_rating: number
}

interface ProjectResult {
  type: 'project'
  id: string
  title: string
  description: string
  tech_domain: string
  image_url: string | null
  user_id: string
  user_name: string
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
            .select('id, full_name, username, avatar_url, primary_domain, tagline, is_verified, is_suspended, is_banned, subscription_tier, overall_rating')
            .in('id', userIds.slice(0, limit))
            .eq('is_active', true)

          if (error) {
            console.error('[search] users fetch error:', error)
            return []
          }

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const mapped = ((data ?? []) as any[]).map((u) => {
            const tier = (u.subscription_tier as string | null) ?? 'free'
            // Pro and enterprise float to the top; everything else is lower priority
            const searchPriority = (tier === 'pro' || tier === 'enterprise') ? 1 : 2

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
              subscription_tier: tier,
              search_priority:   searchPriority,
              overall_rating:    (u.overall_rating as number | null) ?? 0,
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
              image_url,
              user_id,
              users:user_id ( username, subscription_tier )
            `)
            .in('id', projectIds.slice(0, limit))

          if (error) {
            console.error('[search] projects fetch error:', error)
            return []
          }

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const mapped = (data ?? []).map((p: any) => {
            const user = Array.isArray(p.users) ? p.users[0] : p.users
            const tier = user?.subscription_tier ?? 'free'
            const searchPriority = (tier === 'pro' || tier === 'enterprise') ? 1 : 2

            return {
              type:        'project' as const,
              id:          p.id,
              title:       p.title,
              description: p.description,
              tech_domain: p.tech_domain,
              image_url:   p.image_url,
              user_id:     p.user_id,
              user_name:   user?.username ?? 'Unknown',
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
