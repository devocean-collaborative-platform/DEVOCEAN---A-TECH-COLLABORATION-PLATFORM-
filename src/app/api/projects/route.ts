import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Validation Schema
// ─────────────────────────────────────────────────────────────────────────────

// Helper: normalises a URL string by prepending https:// if no protocol is given.
// Accepts empty strings (treated as optional/absent).
const urlField = z
  .string()
  .optional()
  .transform((v) => {
    if (!v || v.trim() === '') return ''
    const trimmed = v.trim()
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      return `https://${trimmed}`
    }
    return trimmed
  })
  .refine((val) => {
    if (val === '') return true
    try {
      new URL(val)
      return true
    } catch {
      return false
    }
  }, { message: "Must be a valid URL" })

const TechProjectSchema = z.object({
  title:           z.string().min(3).max(80),
  description:     z.string().min(10).max(1000),
  detailed_desc:   z.string().max(3000).optional(),
  tech_domain:     z.string().min(1, 'Tech domain is required'),
  tech_profession: z.string().optional(),
  project_type:    z
    .enum(['personal', 'client', 'open_source', 'hackathon', 'college', 'startup'])
    .default('personal'),
  image_url:         urlField,
  github_url:        urlField,
  live_url:          urlField,
  documentation_url: urlField,
  what_i_learned:  z.string().max(1000).optional(),
  challenge_note:  z.string().max(1000).optional(),
  is_open_source:  z.boolean().default(false),
  tech_stack: z
    .array(
      z.object({
        tech:      z.string().min(1),
        subdomain: z.string().optional(),
      })
    )
    .min(1, 'At least one technology is required')
    .max(8, 'Maximum 8 technologies allowed'),
  resources: z
    .array(
      z.object({
        link_url: urlField,
        message: z.string().max(300).optional(),
      })
    )
    .optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const ALLOWED_SORT = ['latest', 'popular', 'views'] as const
type SortOption = typeof ALLOWED_SORT[number]

const SORT_COLUMN: Record<SortOption, { column: string; ascending: boolean }> = {
  latest:  { column: 'created_at', ascending: false },
  popular: { column: 'like_count',  ascending: false },
  views:   { column: 'view_count',  ascending: false },
}

const MAX_LIMIT = 50
const DEFAULT_LIMIT = 20

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/projects
// Query params: domain, sub, q, sort, page, limit
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    // Parse & sanitize params
    const domain = searchParams.get('domain')?.trim() || null
    const sub    = searchParams.get('sub')?.trim() || null   // subdomain filter (tech_stack)
    const q      = searchParams.get('q')?.trim() || null     // full-text search query
    const sort   = (searchParams.get('sort') as SortOption) || 'latest'
    const page   = Math.max(1, Number(searchParams.get('page') ?? 1))
    const limit  = Math.min(MAX_LIMIT, Math.max(1, Number(searchParams.get('limit') ?? DEFAULT_LIMIT)))
    const offset = (page - 1) * limit

    const validSort = ALLOWED_SORT.includes(sort) ? sort : 'latest'
    const { column, ascending } = SORT_COLUMN[validSort]

    const supabase = await createClient()

    // ── Full-text search path ──────────────────────────────────────────────
    // When `q` is provided, find matching entity_ids from search_index first,
    // then filter the projects query by those ids.
    let searchIds: string[] | null = null

    if (q) {
      const { data: searchRows, error: searchError } = await supabase
        .from('search_index')
        .select('entity_id')
        .eq('entity_type', 'project')
        .textSearch('search_text', q, { type: 'websearch', config: 'english' })
        .limit(200) // cap search result set before joining

      if (searchError) {
        console.error('[projects] search_index error:', searchError)
        return Response.json({ error: 'Search failed', details: searchError.message }, { status: 500 })
      }

      searchIds = searchRows?.map((r) => r.entity_id) ?? []

      // If the search returns nothing — return empty immediately (no DB round-trip)
      if (searchIds.length === 0) {
        return Response.json(
          { projects: [], pagination: { page, limit, total: 0, hasMore: false } },
          { status: 200 }
        )
      }
    }

    // ── Sub-domain filter via project_tech_stack ───────────────────────────
    // When `sub` is provided, find project_ids that have a matching subdomain.
    let subProjectIds: string[] | null = null

    if (sub) {
      const { data: techRows, error: techError } = await supabase
        .from('project_tech_stack')
        .select('project_id')
        .eq('subdomain', sub)

      if (techError) {
        console.error('[projects] tech_stack subdomain filter error:', techError)
        return Response.json({ error: 'Filter failed', details: techError.message }, { status: 500 })
      }

      subProjectIds = [...new Set(techRows?.map((r) => r.project_id) ?? [])]

      // If no projects match subdomain — return empty early
      if (subProjectIds.length === 0) {
        return Response.json(
          { projects: [], pagination: { page, limit, total: 0, hasMore: false } },
          { status: 200 }
        )
      }
    }

    // ── Main paginated query ───────────────────────────────────────────────
    let query = supabase
      .from('projects')
      .select(
        `
        *,
        project_tech_stack ( id, tech, subdomain ),
        project_resources ( id, link_url, message ),
        creator:user_id ( id, full_name, username, avatar_url, primary_domain )
        `,
        { count: 'exact' }
      )
      .order(column, { ascending })
      .range(offset, offset + limit - 1)

    // Apply filters
    if (domain)       query = query.eq('tech_domain', domain)
    if (searchIds)    query = query.in('id', searchIds)
    if (subProjectIds) query = query.in('id', subProjectIds)

    const { data, error, count } = await query

    if (error) {
      console.error('[projects] GET error:', error)
      return Response.json({ error: error.message }, { status: 500 })
    }

    const total   = count ?? 0
    const hasMore = offset + limit < total

    return Response.json(
      {
        projects: data ?? [],
        pagination: { page, limit, total, hasMore },
      },
      { status: 200 }
    )
  } catch (err) {
    console.error('[projects] Unexpected GET error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/projects — create a new project (auth required)
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Rate limit ────────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = TechProjectSchema.safeParse(body)
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors
      const errorMsg = Object.entries(fieldErrors)
        .map(([field, errs]) => `${field}: ${errs?.join(', ')}`)
        .join(' | ')

      return Response.json(
        { error: `Validation failed - ${errorMsg}`, issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    // ── Resolve user ──────────────────────────────────────────────────────
    // Resolve user & check status
    const supabase = await createAdminClient()
    const { data: dbUser } = await supabase
      .from('users')
      .select('id, is_suspended, is_banned')
      .eq('clerk_id', clerkId)
      .single()

    if (!dbUser) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    if (!!dbUser.is_suspended || !!dbUser.is_banned) {
      return Response.json({ 
        error: 'Action restricted. Your account is currently suspended or banned.',
        code: 'USER_RESTRICTED'
      }, { status: 403 })
    }

    const supabaseUserId = dbUser.id

    // ── Limit check ───────────────────────────────────────────────────────
    const { data: userProfile } = await supabase
      .from('users')
      .select('subscription_tier')
      .eq('id', supabaseUserId)
      .single()

    if (userProfile?.subscription_tier === 'free') {
      const { count } = await supabase
        .from('projects')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', supabaseUserId)
      
      if (count !== null && count >= 3) {
        return Response.json({
          error: 'Project limit reached',
          message: 'You have reached the free tier limit of 3 projects. Upgrade to Pro to showcase more of your work!',
          code: 'LIMIT_EXCEEDED'
        }, { status: 429 })
      }
    }

    // Use admin client for writes — Clerk handles auth, Supabase has no session,
    // so the anon client would be blocked by RLS on INSERT.
    const { tech_stack, resources, ...projectFields } = parsed.data

    // Sanitize optional empty-string URL fields → null
    const sanitizedFields = {
      ...projectFields,
      image_url:  projectFields.image_url  || null,
      github_url: projectFields.github_url || null,
      live_url:   projectFields.live_url   || null,
      documentation_url: projectFields.documentation_url || null,
    }

    // ── Insert project ────────────────────────────────────────────────────
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .insert({ ...sanitizedFields, user_id: supabaseUserId })
      .select('*')
      .single()

    if (projectError) {
      console.error('[projects] INSERT error:', projectError)
      return Response.json({ error: projectError.message }, { status: 500 })
    }

    // ── Insert tech_stack entries ─────────────────────────────────────────
    const { error: techError } = await supabase
      .from('project_tech_stack')
      .insert(
        tech_stack.map((t) => ({
          project_id: project.id,
          tech:       t.tech,
          subdomain:  t.subdomain ?? null,
        }))
      )

    if (techError) {
      // Non-fatal: project was created. Log and continue.
      console.warn('[projects] tech_stack INSERT warn:', techError)
    }

    // ── Insert resources entries ─────────────────────────────────────────
    if (resources && resources.length > 0) {
      const validResources = resources.filter(r => r.link_url)
      if (validResources.length > 0) {
        const { error: resError } = await (supabase as any)
          .from('project_resources')
          .insert(
            validResources.map((r) => ({
              project_id: project.id,
              link_url:   r.link_url,
              message:    r.message || null,
            }))
          )
        if (resError) {
          console.warn('[projects] project_resources INSERT warn:', resError)
        }
      }
    }

    // ── Fetch full project with relations for response ─────────────────────
    const { data: fullProject } = await supabase
      .from('projects')
      .select(
        `
        *,
        project_tech_stack ( id, tech, subdomain ),
        project_resources ( id, link_url, message ),
        users:user_id ( id, full_name, username, avatar_url, primary_domain )
        `
      )
      .eq('id', project.id)
      .single()

    return Response.json({ project: fullProject ?? project }, { status: 201 })
  } catch (err) {
    console.error('[projects] Unexpected POST error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

