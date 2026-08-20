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
import ProfileContentSwitcher from '@/components/profile/ProfileContentSwitcher'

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

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const isUuid = uuidRegex.test(uuidForLookup);

  let metaQuery = adminClient
    .from('users')
    .select('full_name, tagline, primary_domain, primary_profession');

  if (isUuid) {
    metaQuery = metaQuery.eq('id', uuidForLookup);
  } else {
    metaQuery = metaQuery.eq('username', uuidForLookup);
  }

  const { data: userRaw } = (await metaQuery.single()) as { data: any, error: any };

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

  // Determine if uuidForLookup is a valid UUID
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const isUuid = uuidRegex.test(uuidForLookup);

  let profileQuery = adminClient
    .from('users')
    .select(`
      id, clerk_id, full_name, username, tagline, about, avatar_url, banner_url,
      primary_domain, primary_profession, location, github_url, linkedin_url,
      portfolio_url, twitter_url, leetcode_url, user_role, is_verified, current_status,
      profile_views, search_appearances, last_active_at, created_at,
      subscription_tier, follower_count, active_workspace_count,
      github_stars, github_contributions, github_verified,
      is_profile_public, show_email_publicly, email,
      is_banned, is_suspended
    `);

  if (isUuid) {
    profileQuery = profileQuery.eq('id', uuidForLookup);
  } else {
    profileQuery = profileQuery.eq('username', uuidForLookup);
  }

  const { data: profile } = await profileQuery.single();

  // If we looked up by username, update uuidForLookup so the rest of the queries work
  if (profile) {
    uuidForLookup = profile.id;
  }

  if (!profile) notFound()
  // --- PRIVACY CHECK ---
  const isOwner = currentUserId === uuidForLookup
  
  // If profile is private and visitor is not the owner, redact everything
  if (!profile.is_profile_public && !isOwner) {
    return (
      <div className="min-h-screen bg-[#060606] flex items-center justify-center pt-24 px-4 font-lexend">
        <div className="max-w-md w-full p-10 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-2xl text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4 border border-red-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0 0v2m0-2h2m-2 0H10m11 3a9 9 0 11-18 0 9 9 0 0118 0zM15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-black text-white uppercase tracking-tight">Private Profile</h1>
          <p className="text-gray-400 text-sm leading-relaxed">
            This developer has set their profile to private. Only they can view this professional dashboard.
          </p>
          <div className="pt-4">
            <Link href="/search" className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-black uppercase tracking-widest hover:bg-white/10 transition-all">
              Return to Search
            </Link>
          </div>
        </div>
      </div>
    )
  }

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
    { data: languages },
    { data: hobbies },
  ] = await Promise.all([
    adminClient
      .from('user_tech_stack')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('created_at', { ascending: false }),

    adminClient
      .from('user_skills')
      .select('*')
      .eq('user_id', uuidForLookup)
      .limit(20),

    adminClient
      .from('user_experience')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('start_date', { ascending: false }),

    adminClient
      .from('user_education')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('end_year', { ascending: false }),

    adminClient
      .from('user_certificates')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('issued_at', { ascending: false }),

    adminClient
      .from('open_source_contributions')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('contributed_at', { ascending: false }),

    adminClient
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

    adminClient
      .from('collaboration_reviews')
      .select(`
        *,
        reviewer:users!reviewer_id(id, full_name, avatar_url, primary_domain)
      `)
      .eq('reviewed_id', uuidForLookup)
      .order('created_at', { ascending: false })
      .limit(10),

    adminClient
      .from('opinions')
      .select(`
        id, title, body, image_urls, link_urls, link_titles, like_count, comment_count, created_at,
        opinion_hashtags(hashtag)
      `)
      .eq('user_id', uuidForLookup)
      .order('created_at', { ascending: false })
      .limit(3),

    adminClient
      .from('workspace_members')
      .select(`
        workspace:workspaces!inner(id, name, tech_domain, workspace_status)
      `)
      .eq('user_id', uuidForLookup)
      .eq('status', 'active')
      .in('workspace.workspace_status' as any, ['active', 'completed']),
      
    adminClient
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', uuidForLookup),
      
    adminClient
      .from('opinions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', uuidForLookup),
      
    adminClient
      .from('user_languages')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('created_at', { ascending: false }),

    adminClient
      .from('user_hobbies')
      .select('*')
      .eq('user_id', uuidForLookup)
      .order('created_at', { ascending: false }),
  ])

  const viewerRole = await getServerUserRole()

  const avgRating = reviews && reviews.length > 0 
    ? reviews.reduce((acc: any, r: any) => acc + (r.overall_rating || 0), 0) / reviews.length 
    : 0;

  const computedReviewCount = Math.max(profile.review_count || 0, reviews?.length || 0);
  const computedOverallRating = computedReviewCount > 0 
    ? (avgRating > 0 ? avgRating : (profile.overall_rating || 0))
    : 0;

  const workspacesList = activeWorkspaces?.map((m: any) => m.workspace).filter(Boolean) as any[] || []
  const totalWorkspacesCount = workspacesList.length
  const activeWorkspacesCount = workspacesList.filter((w: any) => w.workspace_status === 'active').length

  return (
    <div className="min-h-screen bg-[#060606] pt-16 md:pt-24 pb-20 font-lexend">
      <style dangerouslySetInnerHTML={{__html: `
        @media (max-width: 400px) {
          .profile-mobile-content .profile-section-card,
          .profile-mobile-content .shiny-3d-card,
          .profile-mobile-content .reviews-section-container,
          .profile-mobile-content [class*="bg-[#"],
          .profile-mobile-content [class*="bg-white/"] {
            background-color: #1A2028 !important;
            background-image: none !important;
          }
          /* Remove shiny gradients on mobile */
          .profile-mobile-content .bg-\\[linear-gradient\\(135deg\\,rgba\\(255\\,255\\,255\\,0\\.05\\)_0\\%\\,rgba\\(255\\,255\\,255\\,0\\)_40\\%\\)\\] {
            display: none !important;
          }
          .profile-mobile-content .absolute.inset-0.bg-gradient-to-br {
            display: none !important;
          }
        }
      `}} />
      <div className="max-w-[1440px] mx-auto">
        <div className="px-0 md:px-12 lg:px-20 xl:px-32 py-0 sm:py-4 md:py-0">

        {/* ── Profile Header (Full Width) ── */}
        <ProfileHeader
          profile={{
            ...profile,
            is_admin: isAdmin,
            subscription_tier: subscriptionTier,
            overall_rating: computedOverallRating,
            review_count: computedReviewCount,
            email: profile.email,
            show_email_publicly: profile.show_email_publicly
          } as any}
          isOwner={isOwner}
          currentUserId={currentUserId}
          currentUserRole={(viewerRole as "developer" | "client" | "admin") || undefined}
          activeWorkspaceCount={activeWorkspacesCount}
          totalWorkspaceCount={totalWorkspacesCount}
          projectCount={totalProjectsCount || 0}
          opinionCount={totalOpinionsCount || 0}
        />

        {/* ── Content Switcher (Instant Tabs) ── */}
        <div className="mt-4 flex flex-col lg:flex-row gap-8 max-[400px]:px-2 profile-mobile-content">
          {/* LEFT: Main content */}
          <div className="flex-1 min-w-0">
            <ProfileContentSwitcher 
              userId={userId}
              isOwner={isOwner}
              currentUserId={currentUserId}
              profile={profile}
              education={education as any || []}
              certificates={certificates as any || []}
              experience={experience as any || []}
              openSource={openSource as any || []}
              projects={(projects || []).map((p: any) => ({
                ...p,
                likes_count: p.like_count || 0,
                project_tech_stack: p.project_tech_stack || [],
              }))}
              reviews={reviews as any || []}
              opinions={opinions as any || []}
              workspaces={workspacesList}
              hobbies={hobbies as any || []}
              initialTab={currentTab}
            />
          </div>

          {/* RIGHT: Sidebar */}
          <div className="w-full lg:w-[360px] xl:w-[400px] shrink-0 space-y-6 pt-0">
            <TechEcosystemSidebar
              userId={userId}
              isOwner={isOwner}
              techStack={techStack as any || []}
              skills={skills as any || []}
              languages={languages as any || []}
              activeWorkspaces={workspacesList}
            />

            <div className="block lg:hidden mt-6">
              {currentTab === 'overview' && (
                <ReviewsSection
                  reviews={reviews as any || []}
                  profile={profile as any}
                  currentUserId={currentUserId}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  )
}
