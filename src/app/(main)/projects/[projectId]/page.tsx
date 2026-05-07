import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { auth } from '@clerk/nextjs/server'
import ProjectDetailClient from '@/app/(main)/projects/[projectId]/ProjectDetailClient'

interface Props {
  params: Promise<{ projectId: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params
  const supabase = await createClient()

  const { data: project } = await supabase
    .from('projects')
    .select('title, description')
    .eq('id', resolvedParams.projectId)
    .single()

  if (!project) {
    return {
      title: 'Project Not Found | DEVOCEAN'
    }
  }

  return {
    title: `${project.title} | DEVOCEAN`,
    description: project.description,
  }
}

export default async function ProjectPage({ params }: Props) {
  const resolvedParams = await params
  const supabase = await createClient()
  const adminClient = await createAdminClient()

  // Authenticate current user to pass down
  let currentUserId: string | undefined = undefined
  const { userId: clerkId } = await auth()
  
  if (clerkId) {
    const { data: user } = await adminClient
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()
      
    if (user) {
      currentUserId = user.id
    }
  }

  // Fetch the project and nested relationships
  // NOTE: The FK from projects → users is `user_id` (not `creator_id`)
  const { data: project, error } = await adminClient
    .from('projects')
    .select(`
      *,
      creator:users!user_id (
        id,
        full_name,
        avatar_url,
        primary_domain,
        tagline
      ),
      project_tech_stack (
        tech
      ),
      project_resources (
        id,
        link_url,
        message
      )
    `)
    .eq('id', resolvedParams.projectId)
    .single()

  if (error || !project) {
    notFound()
    return
  }

  // Increment view count (fire and forget — don't block render)
  adminClient
    .from('projects')
    .update({ view_count: (project.view_count || 0) + 1 })
    .eq('id', resolvedParams.projectId)
    .then(() => {})

  // Fetch other projects from the same creator
  const { data: otherProjects } = await adminClient
    .from('projects')
    .select(`
      *,
      creator:users!user_id (
        id,
        full_name,
        avatar_url,
        primary_domain
      ),
      project_tech_stack (
        tech
      )
    `)
    .eq('user_id', project.user_id)
    .neq('id', project.id)
    .order('created_at', { ascending: false })
    .limit(3)

  return (
    <div className="min-h-screen bg-background pb-20">
      <ProjectDetailClient 
        project={project as any} 
        otherProjects={(otherProjects || []).map((p: any) => ({
          ...p,
          likes_count: p.like_count ?? 0,
        })) as any}
        currentUserId={currentUserId} 
      />
    </div>
  )
}
