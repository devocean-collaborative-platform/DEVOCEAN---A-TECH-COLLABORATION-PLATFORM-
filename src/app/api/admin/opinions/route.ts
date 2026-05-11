import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'
import { z } from 'zod'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const DeleteOpinionSchema = z.object({
  opinion_id: z.string().uuid(),
  reason: z.string().max(500).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/opinions — List all opinions with user info
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireAdmin()
    const supabase = await getAdminSupabase()

    const url = request.nextUrl
    const category = url.searchParams.get('category')
    const search = url.searchParams.get('search')
    const page = Math.max(1, Number(url.searchParams.get('page') || 1))
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 20)))
    const offset = (page - 1) * limit

    let query = supabase
      .from('opinions')
      .select(`
        *,
        users!opinions_user_id_fkey (
          full_name,
          avatar_url,
          primary_domain
        ),
        opinion_hashtags (*),
        opinion_likes (id)
      `, { count: 'exact' })

    // Filter by category (Temporarily disabled to fix build crash)
    /*
    if (category) {
      query = query.eq('category', category)
    }
    */

    // Search by title or body text
    if (search) {
      query = query.or(`title.ilike.%${search}%,body.ilike.%${search}%`)
    }

    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    const { data: opinions, error, count } = await query

    if (error) {
      console.error('[admin/opinions GET] Query error:', error)
      return NextResponse.json({ error: 'Failed to fetch opinions' }, { status: 500 })
    }

    return NextResponse.json({
      opinions: opinions ?? [],
      total: count ?? 0,
      page,
      limit,
    })

  } catch (err) {
    return handleAdminError(err)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/admin/opinions — Delete any opinion (admin only)
// ─────────────────────────────────────────────────────────────────────────────

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  try {
    const admin = await requireAdmin()
    const supabase = await getAdminSupabase()

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = DeleteOpinionSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      )
    }

    const { opinion_id, reason } = parsed.data

    // Fetch opinion for audit log context and cleanup
    // NOTE: 'category' is omitted to prevent build crash due to missing column
    const { data: opinion, error: fetchError } = await supabase
      .from('opinions')
      .select('id, body, user_id, image_urls')
      .eq('id', opinion_id)
      .single()

    if (fetchError || !opinion) {
      return NextResponse.json({ error: 'Opinion not found' }, { status: 404 })
    }

    // Log to admin_action_log FIRST
    const { error: logError } = await supabase
      .from('admin_action_log')
      .insert({
        admin_id: admin.supabaseUserId,
        action_type: 'delete_opinion',
        target_type: 'opinion',
        target_id: opinion_id,
        details: {
          reason: reason ?? 'No reason provided',
          opinion_preview: opinion.body?.slice(0, 100) ?? '',
          // opinion_category: opinion.category, // Omitted due to missing column
          opinion_owner_id: opinion.user_id,
        },
      })

    if (logError) {
      console.error('[admin/opinions DELETE] Failed to log action:', logError)
    }

    // Delete the opinion
    const { error: deleteError } = await supabase
      .from('opinions')
      .delete()
      .eq('id', opinion_id)

    if (deleteError) {
      console.error('[admin/opinions DELETE] Delete error:', deleteError)
      return NextResponse.json({ error: 'Failed to delete opinion' }, { status: 500 })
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
                console.error('[admin/opinions DELETE] Failed to delete image from R2:', err);
              });
            } catch(e) {
              console.warn('Could not parse image URL for deletion', imageUrl);
            }
          });
        });
      });
    }

    return NextResponse.json({ success: true, opinion_id })

  } catch (err) {
    return handleAdminError(err)
  }
}


