import { notFound, redirect } from 'next/navigation'
import { Metadata } from 'next'
import Link from 'next/link'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { auth } from '@clerk/nextjs/server'
import { cn } from '@/lib/utils/cn'

import ProfileHeader from '@/components/profile/ProfileHeader'
import TechEcosystemSidebar from '@/components/profile/TechEcosystemSidebar'
import UserRatingsSection from '@/components/profile/UserRatingsSection'
import OpinionsPreview from '@/components/profile/OpinionsPreview'
import ReviewsSection from '@/components/profile/ReviewsSection'
import ProjectsSection from '@/components/profile/ProjectsSection'
import QualificationsSection from '@/components/profile/QualificationsSection'
import ExperienceSection from '@/components/profile/ExperienceSection'
import OpenSourceSection from '@/components/profile/OpenSourceSection'
import CollaborationVision from '@/components/profile/CollaborationVision'
import { getServerUserRole } from '@/lib/auth-utils'

interface Props {
  params: Promise<{ userId: string }>
  searchParams: Promise<{ tab?: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { userId } = await params
  const adminClient = (await createAdminClient()) as any

  let uuidForLookup = userId;
  if (userId.startsWith('user_')) {
    const { data: u } = (await adminClient.from('users').select('id').eq('clerk_id', userId).single()) as { data: any, error: any };
    if (u) uuidForLookup = u.id;
  }

  const { data: userRaw } = (await adminClient
    .from('users')
    .select('full_name, tagline, primary_domain, primary_profession')
    .eq('id', uuidForLookup)
    .single()) as { data: any, error: any }

  const user = userRaw as any;

  if (!user) return { title: 'Profile Not Found | DEVOCEAN' }

  return {
    title: `${user.full_name} — ${user.primary_profession || user.primary_domain} | DEVOCEAN`,
    description: user.tagline || `View ${user.full_name}'s professional profile on DEVOCEAN.`,
    openGraph: {
      title: `${user.full_name} on DEVOCEAN`,
      description: user.tagline || '',
      type: 'profile',
    },
  }
}

export default async function ProfilePage({ params, searchParams }: Props) {
  const { userId } = await params
  const { tab: searchTab } = await searchParams
  const currentTab = searchTab || 'overview'
  const supabase = (await createClient()) as any

  // Get current visitor's Supabase ID
  let currentUserId: string | undefined = undefined
  const { userId: clerkId } = await auth()
  const adminClient = (await createAdminClient()) as any

  if (clerkId) {
    const { data: me } = (await adminClient
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()) as { data: any, error: any }
    if (me) currentUserId = me.id
  }

  // --- MAIN PROFILE FETCH ---
  // IMPORTANT: Use adminClient (service role) to bypass RLS for public profile viewing.
  // This ensures that even if RLS is restrictive, basic profile info is always visible
  // to other authenticated users, preventing false 404 errors.
  
  let uuidForLookup = userId;
  if (userId.startsWith('user_')) {
    const { data: u } = (await adminClient.from('users').select('id').eq('clerk_id', userId).single()) as { data: any, error: any };
    if (u) {
      uuidForLookup = u.id;
    } else {
      notFound();
    }
  }

  const { data: profileData } = await adminClient
    .from('users')
    .select(`
      id, clerk_id, full_name, username, tagline, about, avatar_url, banner_url,
      primary_domain, primary_profession, github_url, linkedin_url, 
      portfolio_url, twitter_url, user_role, is_verified, 
      profile_views, search_appearances, last_active_at, created_at,
      subscription_tier, follower_count, active_workspace_count,
      github_stars, github_contributions, github_verified
    `)
    .eq('id', uuidForLookup)
    .single()

  if (!profileData) notFound()
  const profile = profileData as any; // Temporary bridge until REPAIR_ALL.sql is run and types are regenerated
  
  // Clients have a different profile layout
  if (profile.user_role === 'client') {
    redirect(`/profile/client/${userId}`)
  }

  // --- FETCH PERMISSIONS & TIER ---
  // Note: profile.subscription_tier is already synced by DB trigger (trg_sync_subscription_tier).
  // We use it as primary source. We only query admin_accounts to determine is_admin status.
  // Re-using the adminClient instance created above.
  const adminCheck = await adminClient
    .from('admin_accounts')
    .select('id')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle()

  const isAdmin = !!adminCheck.data
  const subscriptionTier = (profile as any).subscription_tier || 'free'

  // Log a profile view (non-blocking, fire and forget)
  // We track via search_index hits / could add a separate view table later
  if (currentUserId && currentUserId !== uuidForLookup) {
    // 2. Increment view count (Simple counter)
    const currentViews = profile.profile_views || 0;
    
    // Background update - don't await to keep profile load fast
    supabase
      .from('users')
      .update({ profile_views: currentViews + 1 } as any)
      .eq('id', uuidForLookup)
      .then();
  } else if (currentUserId === uuidForLookup) {
    // Update last active for self
    supabase
      .from('users')
      .update({ last_active_at: new Date().toISOString() })
      .eq('id', uuidForLookup)
      .then(() => {})
  }

  // --- PARALLEL DATA FETCHES ---
  const [
    { data: techStack },
    { data: skills },
    { data: experience },
    { data: education },
    { data: certificates },
    { data: openSource },
    { data: projects },
    { data: reviews },
    { data: opinions },
    { data: activeWorkspaces },
    { count: totalProjectsCount },
    { count: totalOpinionsCount },
  ] = await Promise.all([
    supabase
      .from('user_tech_stack')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('created_at', { ascending: false }),

    supabase
      .from('user_skills')
      .select('*')
      .eq('user_id', uuidForLookup)
      .limit(20),

    supabase
      .from('user_experience')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('start_date', { ascending: false }),

    supabase
      .from('user_education')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('end_year', { ascending: false }),

    supabase
      .from('user_certificates')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('issued_at', { ascending: false }),

    supabase
      .from('open_source_contributions')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('contributed_at', { ascending: false }),

    supabase
      .from('projects')
      .select(`
        id, title, description, image_url, live_url, github_url,
        tech_domain, project_type, view_count, like_count,
        project_tech_stack ( tech ),
        creator:users!user_id(id, full_name, avatar_url, primary_domain)
      `)
      .eq('user_id', uuidForLookup)
      .order('created_at', { ascending: false })
      .limit(6),

    supabase
      .from('collaboration_reviews')
      .select(`
        *,
        reviewer:users!reviewer_id(id, full_name, avatar_url, primary_domain)
      `)
      .eq('reviewed_id', uuidForLookup)
      .order('created_at', { ascending: false })
      .limit(10),

    supabase
      .from('opinions')
      .select(`
        id, title, body, image_urls, link_urls, link_titles, like_count, comment_count, created_at,
        opinion_hashtags(hashtag)
      `)
      .eq('user_id', uuidForLookup)
      .order('created_at', { ascending: false })
      .limit(3),

    supabase
      .from('workspace_members')
      .select(`
        workspace:workspaces!inner(id, name, tech_domain, workspace_status)
      `)
      .eq('user_id', uuidForLookup)
      .eq('status', 'active')
      .in('workspace.workspace_status' as any, ['active', 'completed']),
      
    supabase
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', uuidForLookup),
      
    supabase
      .from('opinions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', uuidForLookup),
  ])

  const isOwner = currentUserId === uuidForLookup
  const viewerRole = await getServerUserRole()

  const avgRating = reviews && reviews.length > 0 
    ? reviews.reduce((acc: any, r: any) => acc + (r.overall_rating || 0), 0) / reviews.length 
    : 0;

  return (
    <div className="min-h-screen bg-[#060606] pt-24 pb-20 font-lexend">
      <div className="max-w-[1440px] mx-auto">
        <div className="px-0 sm:px-4 py-4 md:px-6 md:py-0">

        {/* ── Profile Header (Full Width) ── */}
        <ProfileHeader
          profile={{
            ...profile,
            is_admin: isAdmin,
            subscription_tier: subscriptionTier,
            overall_rating: profile.review_count > 0 ? avgRating : 0
          } as any}
          isOwner={isOwner}
          currentUserId={currentUserId}
          currentUserRole={(viewerRole as "developer" | "client" | "admin") || undefined}
          activeWorkspaceCount={(profile as any).active_workspace_count ?? activeWorkspaces?.length ?? 0}
          projectCount={totalProjectsCount || 0}
          opinionCount={totalOpinionsCount || 0}
        />

        {/* ── Tabs Navigation ── */}
        <div className="mt-8 mb-4 flex items-center gap-2 px-2 py-2 rounded-2xl bg-[#0a0a0a] border border-white/5 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.8),inset_-1px_-1px_2px_rgba(255,255,255,0.02)] relative overflow-x-auto scroll-hide whitespace-nowrap">
          {/* Subtle top-left light source reflection */}
          <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.03)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
          
          <Link 
            href={`/profile/${userId}?tab=overview`} 
            className={cn(
              "px-6 py-2.5 text-xs font-black uppercase tracking-widest rounded-xl transition-all relative z-10", 
              currentTab === 'overview' 
                ? "bg-gradient-to-br from-[#1a1a1c] to-[#000000] text-white shadow-[inset_1px_1px_2px_rgba(255,255,255,0.1),4px_4px_10px_rgba(0,0,0,0.5)] border border-white/5" 
                : "text-gray-500 hover:text-gray-300 hover:bg-white/5"
            )}
          >
            Overview
          </Link>
          <Link 
            href={`/profile/${userId}?tab=opinions`} 
            className={cn(
              "px-6 py-2.5 text-xs font-black uppercase tracking-widest rounded-xl transition-all relative z-10 flex items-center gap-2", 
              currentTab === 'opinions' 
                ? "bg-gradient-to-br from-[#1a1a1c] to-[#000000] text-white shadow-[inset_1px_1px_2px_rgba(255,255,255,0.1),4px_4px_10px_rgba(0,0,0,0.5)] border border-white/5" 
                : "text-gray-500 hover:text-gray-300 hover:bg-white/5"
            )}
          >
            Opinions <span className={cn("text-[10px] px-1.5 py-0.5 rounded-md", currentTab === 'opinions' ? "bg-purple-500/20 text-purple-400" : "bg-white/5 text-gray-600")}>{opinions?.length || 0}</span>
          </Link>
          <Link 
            href={`/profile/${userId}?tab=projects`} 
            className={cn(
              "px-6 py-2.5 text-xs font-black uppercase tracking-widest rounded-xl transition-all relative z-10 flex items-center gap-2", 
              currentTab === 'projects' 
                ? "bg-gradient-to-br from-[#1a1a1c] to-[#000000] text-white shadow-[inset_1px_1px_2px_rgba(255,255,255,0.1),4px_4px_10px_rgba(0,0,0,0.5)] border border-white/5" 
                : "text-gray-500 hover:text-gray-300 hover:bg-white/5"
            )}
          >
            Projects <span className={cn("text-[10px] px-1.5 py-0.5 rounded-md", currentTab === 'projects' ? "bg-blue-500/20 text-blue-400" : "bg-white/5 text-gray-600")}>{projects?.length || 0}</span>
          </Link>
        </div>

        {/* ── Two Column Layout ── */}
        <div className="mt-8 flex flex-col lg:flex-row gap-8">

          {/* LEFT: Main content */}
          <div className="flex-1 space-y-8 min-w-0">
            {currentTab === 'overview' && (
              <>
                {/* About */}
                {profile.about && (
                  <section className="shiny-3d-card p-8 group relative overflow-hidden">
                    {/* Subtle top-left light source reflection */}
                    <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
                    
                    <div className="relative z-10">
                      <h2 className="text-[16px] font-bold text-white mb-6 flex items-center gap-3 tracking-wide">
                        <div className="w-4 h-4 rounded-full bg-[#a352ff] shadow-[0_0_12px_rgba(163,82,255,0.6)] border border-white/20"></div>
                        About
                      </h2>
                      <p className="text-gray-300/90 leading-[1.7] whitespace-pre-line text-[13px] md:text-[16px] font-medium">{profile.about}</p>
                    </div>
                  </section>
                )}

                <CollaborationVision 
                  projectCount={totalProjectsCount || 0}
                  opinionCount={totalOpinionsCount || 0}
                  reviews={reviews || []}
                  projects={projects || []}
                  activeWorkspacesCount={activeWorkspaces?.length || 0}
                  profileViews={(profile as any).profile_views ? Number((profile as any).profile_views) : 0}
                  searchAppearances={(profile as any).search_appearances ? Number((profile as any).search_appearances) : 0}
                  isVerified={profile.is_verified || false}
                  createdAt={profile.created_at || new Date().toISOString()}
                  githubStars={(profile as any).github_stars}
                  githubContributions={(profile as any).github_contributions}
                  isGithubVerified={(profile as any).github_verified}
                />

                <QualificationsSection education={education as any || []} certificates={certificates as any || []} isOwner={isOwner} />
                <ExperienceSection experience={experience as any || []} isOwner={isOwner} />
                <OpenSourceSection contributions={openSource as any || []} isOwner={isOwner} userId={userId} />

                <ReviewsSection
                  reviews={reviews as any || []}
                  profile={profile as any}
                  currentUserId={currentUserId}
                />
              </>
            )}

            {currentTab === 'opinions' && (
              <OpinionsPreview opinions={opinions as any || []} userId={userId} isOwner={isOwner} />
            )}

            {currentTab === 'projects' && (
              <ProjectsSection
                projects={(projects || []).map((p: any) => ({
                  ...p,
                  likes_count: p.like_count || 0,
                  project_tech_stack: p.project_tech_stack || [],
                }))}
                isOwner={isOwner}
                currentUserId={currentUserId}
              />
            )}
          </div>
          {/* RIGHT: Sidebar */}
          <div className="w-full lg:w-80 shrink-0 space-y-6">
            <TechEcosystemSidebar
              userId={userId}
              isOwner={isOwner}
              techStack={techStack as any || []}
              skills={skills as any || []}
              activeWorkspaces={activeWorkspaces?.map((m: any) => m.workspace).filter(Boolean) as any || []}
            />
          </div>
        </div>
      </div>
    </div>
  </div>
)
}
