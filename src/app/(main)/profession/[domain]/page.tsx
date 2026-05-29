import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import { getDomainBySlug } from '@/constants/domains'
import { createAdminClient } from '@/lib/supabase/server'
import { auth } from '@clerk/nextjs/server'
import ProfessionClient from './ProfessionClient'
import { unstable_cache } from 'next/cache'

interface Props {
  params: Promise<{ domain: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params
  const domain = getDomainBySlug(resolvedParams.domain)

  if (!domain) {
    return {
      title: 'Domain Not Found | DEVOCEAN'
    }
  }

  return {
    title: `${domain.name} Projects & Professionals | DEVOCEAN`,
    description: `Discover top projects, connect with experts, and collaborate in the ${domain.name} domain on DEVOCEAN.`,
  }
}

// Cached data fetching function to prevent database overload
const getCachedDomainData = unstable_cache(
  async (domainId: string) => {
    const adminClient = await createAdminClient()

    const projectsPromise = adminClient
      .from('projects')
      .select(`
        id, title, description, image_url, live_url, github_url,
        tech_domain, project_type, view_count, like_count, created_at,
        project_tech_stack ( tech ),
        creator:users!user_id (
          id,
          full_name,
          avatar_url,
          primary_domain,
          is_verified,
          collab_count,
          tagline
        )
      `)
      .eq('tech_domain', domainId)
      .order('created_at', { ascending: false })
      .limit(12)

    const usersRawPromise = adminClient
      .from('users')
      .select('id, full_name, avatar_url, tagline, primary_domain, is_active, subscription_tier, is_verified, overall_rating')
      .eq('primary_domain', domainId)
      .limit(40)

    const projectsCountPromise = adminClient
      .from('projects')
      .select('*', { count: 'exact', head: true })
      .eq('tech_domain', domainId)

    const usersCountPromise = adminClient
      .from('users')
      .select('*', { count: 'exact', head: true })
      .eq('primary_domain', domainId)

    const [
      { data: projectsData },
      { data: usersRaw },
      { count: projectsCount },
      { count: usersCount }
    ] = await Promise.all([
      projectsPromise,
      usersRawPromise,
      projectsCountPromise,
      usersCountPromise
    ])

    // Priority sort: Pro = 1, Free = 2 → within tier, sort by overall_rating DESC
    const usersData = ((usersRaw as any[]) ?? []).sort((a, b) => {
      const aPriority = a.subscription_tier === 'pro' ? 1 : 2
      const bPriority = b.subscription_tier === 'pro' ? 1 : 2
      if (aPriority !== bPriority) return aPriority - bPriority
      return ((b.overall_rating ?? 0) as number) - ((a.overall_rating ?? 0) as number)
    }).slice(0, 20)

    return {
      projectsData: projectsData || [],
      usersData,
      projectsCount: projectsCount || 0,
      usersCount: usersCount || 0
    }
  },
  ['domain-data-cache'], // unique key segment
  { revalidate: 60, tags: ['profession-domain'] } // cache for 60 seconds
)

export default async function ProfessionDomainPage({ params }: Props) {
  const resolvedParams = await params
  const domain = getDomainBySlug(resolvedParams.domain)

  if (!domain) {
    notFound()
    return
  }

  // 1. Fetch heavily cached public data (instant from memory)
  const { projectsData, usersData, projectsCount, usersCount } = await getCachedDomainData(domain.id)

  // 2. Fetch dynamic user auth (the only database hit per request if logged in)
  let currentUserId: string | undefined = undefined
  let userRole: string | undefined = undefined
  const { userId: clerkId } = await auth()
  
  if (clerkId) {
    const adminClient = await createAdminClient()
    const { data: userRaw } = await adminClient
      .from('users')
      .select('id, user_role')
      .eq('clerk_id', clerkId)
      .single()
      
    if (userRaw) {
      currentUserId = (userRaw as any).id
      userRole = (userRaw as any).user_role
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <ProfessionClient 
        domain={domain}
        initialProjects={projectsData.map((p: any) => ({ ...p, likes_count: p.like_count || 0 }))}
        users={(usersData as any) || []}
        stats={{
          projectsCount,
          usersCount
        }}
        currentUserId={currentUserId}
        userRole={userRole}
      />
    </div>
  )
}
