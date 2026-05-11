import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'
import { z } from 'zod'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const DeleteProjectSchema = z.object({
  project_id: z.string().uuid(),
  reason: z.string().max(500).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/projects — List all projects with user info
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireAdmin()
    const supabase = await getAdminSupabase()

    const url = request.nextUrl
    const domain = url.searchParams.get('domain')
    const search = url.searchParams.get('search')
    const page = Math.max(1, Number(url.searchParams.get('page') || 1))
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 20)))
    const offset = (page - 1) * limit

    let query = supabase
      .from('projects')
      .select(`
        *,
        users!projects_user_id_fkey (
          full_name,
          avatar_url,
          primary_domain
        ),
        project_tech_stack (*)
      `, { count: 'exact' })

    // Filter by domain
    if (domain) {
      query = query.eq('tech_domain', domain)
    }

    // Search by title
    if (search) {
      query = query.ilike('title', `%${search}%`)
    }

    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    const { data: projects, error, count } = await query

    if (error) {
      console.error('[admin/projects GET] Query error:', error)
      return NextResponse.json({ error: 'Failed to fetch projects' }, { status: 500 })
    }

    return NextResponse.json({
      projects: projects ?? [],
      total: count ?? 0,
      page,
      limit,
    })

  } catch (err) {
    return handleAdminError(err)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/admin/projects — Delete any project (admin only)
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

    const parsed = DeleteProjectSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      )
    }

    const { project_id, reason } = parsed.data

    // Fetch project title and image_url for the audit log and cleanup
    const { data: project, error: fetchError } = await supabase
      .from('projects')
      .select('id, title, user_id, image_url')
      .eq('id', project_id)
      .single()

    if (fetchError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // Log to admin_action_log FIRST (before deletion)
    const { error: logError } = await supabase
      .from('admin_action_log')
      .insert({
        admin_id: admin.supabaseUserId,
        action_type: 'delete_project',
        target_type: 'project',
        target_id: project_id,
        details: {
          reason: reason ?? 'No reason provided',
          project_title: project.title,
          project_owner_id: project.user_id,
        },
      })

    if (logError) {
      console.error('[admin/projects DELETE] Failed to log action:', logError)
      // Continue with deletion — logging failure is non-fatal
    }

    // Delete the project
    const { error: deleteError } = await supabase
      .from('projects')
      .delete()
      .eq('id', project_id)

    if (deleteError) {
      console.error('[admin/projects DELETE] Delete error:', deleteError)
      return NextResponse.json({ error: 'Failed to delete project' }, { status: 500 })
    }

    // Delete image from Cloudflare R2 / S3
    if (project.image_url) {
      import('@/utils/s3').then(({ s3, BUCKET_NAME }) => {
        import('@aws-sdk/client-s3').then(({ DeleteObjectCommand }) => {
          try {
            const url = new URL(project.image_url)
            const key = url.pathname.startsWith('/') ? url.pathname.substring(1) : url.pathname;
            const command = new DeleteObjectCommand({
              Bucket: BUCKET_NAME,
              Key: key
            });
            s3.send(command).catch(err => {
              console.error('[admin/projects DELETE] Failed to delete image from R2:', err);
            });
          } catch(e) {
            console.warn('Could not parse image URL for deletion', project.image_url);
          }
        });
      });
    }

    return NextResponse.json({ success: true, project_id })

  } catch (err) {
    return handleAdminError(err)
  }
}

