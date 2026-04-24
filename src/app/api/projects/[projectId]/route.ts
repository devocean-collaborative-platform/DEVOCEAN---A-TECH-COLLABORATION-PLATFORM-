import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { auth } from '@clerk/nextjs/server'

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

    // Delete image from UploadThing
    if (project.image_url) {
      const fileKey = project.image_url.split('/').pop();
      if (fileKey) {
        // Fire and forget so we don't block the response
        import('@/lib/uploadthing-server').then(({ utapi }) => {
          utapi.deleteFiles(fileKey).catch(err => {
            console.error('Failed to delete project image from UploadThing:', err);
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

