import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { auth } from '@clerk/nextjs/server'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/projects/[projectId]
// Returns a single fully-hydrated project including creator join.
// Uses the admin client to bypass RLS — safe: only public profile data.
// Called by the client-side after a Supabase Realtime INSERT event so it can
// display correct creator avatar/name without a second RLS-blocked fetch.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params

    if (!projectId) {
      return NextResponse.json({ error: 'projectId is required' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    const { data: project, error } = await supabase
      .from('projects')
      .select(
        `
        *,
        project_tech_stack ( id, tech, subdomain ),
        project_resources ( id, link_url, message ),
        users:user_id ( id, full_name, username, avatar_url, primary_domain, is_verified, collab_count, tagline )
        `
      )
      .eq('id', projectId)
      .single()

    if (error || !project) {
      return NextResponse.json({ error: error?.message ?? 'Not found' }, { status: 404 })
    }

    return NextResponse.json({ project }, { status: 200 })
  } catch (err) {
    console.error('[api/projects/[projectId] GET] error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}



export async function PATCH(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  try {
    const { projectId } = await params
    const { userId: clerkId } = await auth()
    
    if (!clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = await createAdminClient()

    const { data: user } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Verify ownership
    const { data: project, error: fetchError } = await supabase
      .from('projects')
      .select('user_id')
      .eq('id', projectId)
      .single()

    if (fetchError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    if (project.user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { tech_stack, resources, creator_id, ...projectUpdates } = body

    // Update project details
    const { error: updateError } = await supabase
      .from('projects')
      .update(projectUpdates)
      .eq('id', projectId)

    if (updateError) {
      throw updateError
    }

    // If tech stack provided, sync it
    if (tech_stack && Array.isArray(tech_stack)) {
      // Clear old stack
      await supabase
        .from('project_tech_stack')
        .delete()
        .eq('project_id', projectId)

      // Insert new stack
      if (tech_stack.length > 0) {
        await supabase
          .from('project_tech_stack')
          .insert(tech_stack.map(techObj => ({
            project_id: projectId,
            ...techObj
          })))
      }
    }

    // If resources provided, sync them
    if (resources && Array.isArray(resources)) {
      // Clear old resources
      await (supabase as any)
        .from('project_resources')
        .delete()
        .eq('project_id', projectId)

      const validResources = resources.filter(r => r.link_url)
      if (validResources.length > 0) {
        await (supabase as any)
          .from('project_resources')
          .insert(validResources.map(r => ({
            project_id: projectId,
            link_url: r.link_url,
            message: r.message || null
          })))
      }
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Error updating project:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  try {
    const { projectId } = await params
    const { userId: clerkId } = await auth()
    
    if (!clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = await createAdminClient()

    // Resolve user
    const { data: dbUser } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Fetch project to check ownership and get image_url
    const { data: project, error: fetchError } = await supabase
      .from('projects')
      .select('user_id, image_url')
      .eq('id', projectId)
      .single()

    if (fetchError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // Check if user is Admin for override
    const { data: adminAccount } = await supabase
      .from('admin_accounts')
      .select('id')
      .eq('user_id', dbUser.id)
      .eq('is_active', true)
      .maybeSingle()

    const isAdmin = !!adminAccount
    const isOwner = project.user_id === dbUser.id

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Since DB implies ON DELETE CASCADE for foreign keys like project_likes, deleting the project is safe
    const { error: deleteError } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId)

    if (deleteError) {
      throw deleteError
    }

    // Log administrative action if performed by admin (on someone else's content)
    if (isAdmin && !isOwner) {
      await (supabase as any).from('admin_action_log').insert({
        admin_id: dbUser.id,
        action_type: 'delete_project',
        target_type: 'project',
        target_id: projectId,
        details: {
          deleted_at: new Date().toISOString(),
          original_owner_id: project.user_id,
          reason: 'Administrative moderation'
        }
      })
    }

    // Delete image from Cloudflare R2 / S3
    if (project.image_url) {
      const fileKey = project.image_url.split('/').pop();
      if (fileKey) {
        import('@/utils/s3').then(({ s3, BUCKET_NAME }) => {
          import('@aws-sdk/client-s3').then(({ DeleteObjectCommand }) => {
            // Need to match the path pattern we use for uploading (e.g. imageUploader/userId/file.jpg)
            // If the image_url was just a simple filename from before, we just use fileKey
            // For older UploadThing URLs, they usually have `f/<fileKey>`. If it's an R2 url it has the full path.
            // A simple implementation: extract the path after the domain.
            try {
              const url = new URL(project.image_url)
              const key = url.pathname.startsWith('/') ? url.pathname.substring(1) : url.pathname;
              const command = new DeleteObjectCommand({
                Bucket: BUCKET_NAME,
                Key: key
              });
              s3.send(command).catch(err => {
                console.error('Failed to delete project image from R2:', err);
              });
            } catch(e) {
              // If it's not a valid URL or from old UploadThing, we might not be able to delete it easily without UTApi.
              console.warn('Could not parse image URL for deletion', project.image_url);
            }
          });
        });
      }
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Error deleting project:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

