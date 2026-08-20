import React from "react";
import Link from "next/link";
import { 
  BadgeCheck, MapPin, ExternalLink, Linkedin, Twitter, Github, 
  Info, Star, Briefcase, Clock, CheckCircle2, 
  AlertCircle, ChevronRight, User, Building2 
} from "lucide-react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getServerUserRole, getServerUserId } from "@/lib/auth-utils";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { ClientRealtimeStats } from "@/components/profile/ClientRealtimeStats";
import ReviewsSection from "@/components/profile/ReviewsSection";
// In a real application, fetch this data from Supabase using the userId
// Example: const { data: profile } = await supabase.from('client_profiles').select('*').eq('user_id', params.userId).single();

interface ClientProfileData {
  id: string;
  display_name: string;
  position: string;
  company_name: string;
  company_website?: string;
  industry: string;
  company_size: string;
  location: string;
  timezone: string;
  bio: string;
  company_description: string;
  is_verified: boolean;
  verified_at?: string;
  is_hiring: boolean;
  avatar_url?: string;
  banner_url?: string;
  total_posts: number;
  total_approved: number;
  total_completed: number;
  avg_developer_rating: number;
  email?: string;
  budget_range?: string;
  social_links?: {
    linkedin?: string;
    twitter?: string;
    github?: string;
  };
}

export default async function ClientProfilePage({ params: paramsPromise }: { params: Promise<{ userId: string }> }) {
  const params = await paramsPromise;
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect("/sign-in");

  const role = await getServerUserRole();
  const adminClient = await createAdminClient();
  const supabase = await createClient();

  // Resolve IDs: We need both Clerk ID and UUID.
  const myId = await getServerUserId();
  const myRole = role; // Already fetched at line 48

  let uuidForLookup = params.userId;
  let clerkIdForLookup = "";

  // 1. Determine if params.userId is a Clerk ID or UUID
  if (params.userId.startsWith('user_')) {
    clerkIdForLookup = params.userId;
    const { data: u } = await adminClient.from('users').select('id').eq('clerk_id', params.userId).maybeSingle();
    if (u) {
      uuidForLookup = u.id;
    } else {
      redirect("/client-portal");
    }
  } else if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.userId)) {
    uuidForLookup = params.userId;
    const { data: u } = await adminClient.from('users').select('clerk_id').eq('id', params.userId).maybeSingle();
    if (u) {
      clerkIdForLookup = u.clerk_id;
    } else {
      redirect("/client-portal");
    }
  }

  // Enforce privacy: Clients cannot view other clients' profiles (unless it's their own)
  if (myRole === "client" && uuidForLookup !== myId) {
    redirect("/client-portal");
  }

  // Fetch client profile and associated user data (using UUID)
  const { data: profileResponse, error: profileError } = await adminClient
    .from('client_profiles')
    .select(`
      *,
      users:user_id (
        full_name,
        avatar_url,
        about,
        email,
        is_profile_public
      )
    `)
    .eq('user_id', uuidForLookup)
    .single();

  const { data: settingsData } = await adminClient
    .from('platform_settings')
    .select('show_email')
    .eq('user_id', uuidForLookup)
    .maybeSingle();

  let profileData = profileResponse;

  if (profileError || !profileData) {
    // Fallback: check if the user is a client but has no profile row yet
    const { data: userData } = await adminClient
      .from('users')
      .select('id, user_role, full_name, avatar_url, is_profile_public, email')
      .eq('id', uuidForLookup)
      .single();
    
    if (!userData || userData.user_role !== 'client') {
      // If not a client, maybe they are a developer? Redirect to dev profile
      // But only if we are not already in a redirect loop
      redirect(`/profile/${uuidForLookup}`);
    }

    // If it's a client but NO profile row, and I am the owner, allow seeing a skeleton
    const isOwner = uuidForLookup === myId;
    if (!isOwner) {
      redirect("/client-portal");
    }

    // Construct a skeleton profile so the page doesn't crash or redirect
    profileData = {
      id: 'temporary',
      user_id: userData.id,
      display_name: userData.full_name || 'Client User',
      tagline: null,
      position_in_company: 'Founder / Business Owner',
      company_name: 'Individual / Startup',
      company_website: null,
      industry: 'Technology',
      company_size: '1-10',
      location: 'Remote',
      timezone: 'UTC',
      about: null, // Personal bio from users table
      company_description: 'No company description provided.',
      is_verified: false,
      verification_status: null,
      verification_type: 'manual',
      verified_at: null,
      is_hiring: false,
      profile_visibility: 'public',
      avatar_url: userData.avatar_url,
      banner_url: null,
      total_posts: 0,
      total_approved: 0,
      total_completed: 0,
      avg_developer_rating: 0,
      linkedin_url: null,
      twitter_url: null,
      github_url: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      users: {
        full_name: userData.full_name,
        avatar_url: userData.avatar_url,
        about: 'No bio provided.',
        is_profile_public: userData.is_profile_public,
        email: userData.email
      }
    } as any;
  }

  // 3. Visibility enforcement
  const isOwner = uuidForLookup === myId;
  if (!isOwner && profileData) {
    const isPublic = ((profileData as any).users as any)?.is_profile_public;
    // If private or explicitly set to not public, nobody but owner can see
    if (profileData.profile_visibility === 'private' || isPublic === false) {
      redirect("/client-portal");
    }
    // If developers_only, only developers and admins can see
    if (profileData.profile_visibility === 'developers_only' && role !== 'developer' && role !== 'admin') {
      redirect("/client-portal");
    }
  }

  // Fetch real-time stats
  // Resolve membership IDs for the target user to include them in the count
  const { data: userMemberships } = await adminClient
    .from('workspace_members')
    .select('workspace_id')
    .eq('user_id', uuidForLookup);
  const userWsIds = (userMemberships || []).map((m: any) => m.workspace_id);

  const [
    { count: totalPostsCount },
    { count: approvedPostsCount },
    { count: completedWorkspacesCount }
  ] = await Promise.all([
    adminClient.from('hiring_posts').select('*', { count: 'exact', head: true }).eq('client_id', uuidForLookup),
    adminClient.from('hiring_posts').select('*', { count: 'exact', head: true }).eq('client_id', uuidForLookup).not('approved_developer_id', 'is', null),
    (() => {
      const base = adminClient.from('workspaces').select('*', { count: 'exact', head: true }).in('workspace_status', ['completed', 'Completed', 'complete']);
      return userWsIds.length > 0
        ? base.or(`id.in.(${userWsIds.join(',')}),created_by.eq.${uuidForLookup}`)
        : base.eq('created_by', uuidForLookup);
    })()
  ]);
  
  if (!profileData) {
    redirect("/client-portal");
  }

  // Fetch real reviews for the client
  const { data: rawReviews } = await adminClient
    .from('collaboration_reviews')
    .select('*')
    .eq('reviewed_id', uuidForLookup)
    .order('created_at', { ascending: false });

  // Resolve reviewer details manually (Intelligent Strategy to avoid Postgres type errors)
  const reviewerIds = [...new Set((rawReviews || []).map(r => r.reviewer_id))];
  const uuidReviewers = reviewerIds.filter(id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));
  const clerkReviewers = reviewerIds.filter(id => id.startsWith('user_'));

  let reviewerUsers: any[] = [];
  
  if (uuidReviewers.length > 0) {
    const { data: byUuid } = await adminClient.from('users').select('id, clerk_id, full_name, avatar_url, username, primary_domain').in('id', uuidReviewers);
    if (byUuid) reviewerUsers = [...reviewerUsers, ...byUuid];
  }
  if (clerkReviewers.length > 0) {
    const { data: byClerk } = await adminClient.from('users').select('id, clerk_id, full_name, avatar_url, username, primary_domain').in('clerk_id', clerkReviewers);
    if (byClerk) reviewerUsers = [...reviewerUsers, ...byClerk];
  }

  const reviewsData = (rawReviews || []).map(r => ({
    ...r,
    reviewer: reviewerUsers.find(u => u.id === r.reviewer_id || u.clerk_id === r.reviewer_id)
  }));

  // Calculate real-time stats from fetched data
  const totalReviews = reviewsData?.length || 0;
  const avgRating = totalReviews > 0 
    ? (reviewsData?.reduce((acc, r) => acc + (r.overall_rating || 0), 0) || 0) / totalReviews 
    : 0;

  const currencySymbol = profileData.billing_currency === 'INR' ? '₹' 
                       : profileData.billing_currency === 'EUR' ? '€' 
                       : profileData.billing_currency === 'GBP' ? '£' 
                       : '$';

  const budgetStr = profileData.budget_min && profileData.budget_max 
    ? `${currencySymbol}${profileData.budget_min} - ${currencySymbol}${profileData.budget_max}`
    : undefined;

  const showEmail = settingsData?.show_email === true;

  // Map the DB data to our UI structure
  const profile: ClientProfileData = {
    id: (profileData as any).id,
    display_name: (profileData as any).display_name,
    position: (profileData as any).position_in_company || "Company Representative",
    company_name: (profileData as any).company_name || "Confidential Company",
    company_website: (profileData as any).company_website || undefined,
    industry: (profileData as any).industry || "Technology",
    company_size: (profileData as any).company_size || "1-10",
    location: (profileData as any).location || "Remote",
    timezone: (profileData as any).timezone || "UTC",
    bio: ((profileData as any).users as any)?.about || (profileData as any).about || "No bio provided.",
    company_description: (profileData as any).company_description || (profileData as any).about || "No company description provided.",
    is_verified: (profileData as any).is_verified,
    verified_at: (profileData as any).verified_at || undefined,
    is_hiring: (profileData as any).is_hiring,
    avatar_url: (profileData as any).avatar_url || ((profileData as any).users as any)?.avatar_url || undefined,
    banner_url: (profileData as any).banner_url || undefined,
    total_posts: totalPostsCount || 0,
    total_approved: approvedPostsCount || 0,
    total_completed: completedWorkspacesCount || 0,
    avg_developer_rating: avgRating || Number((profileData as any).avg_developer_rating) || 0,
    email: showEmail ? ((profileData as any).users as any)?.email : undefined,
    budget_range: budgetStr,
    social_links: {
      linkedin: profileData.linkedin_url || undefined,
      twitter: profileData.twitter_url || undefined,
      github: profileData.github_url || undefined,
    }
  };

  // Fetch active hiring posts (using UUID)
  let postsQuery = adminClient
    .from('hiring_posts')
    .select('*')
    .eq('client_id', uuidForLookup)
    .order('created_at', { ascending: false })
    .limit(3);

  if (!isOwner) {
    postsQuery = postsQuery.in('status', ['open', 'approved', 'expired']);
  }

  const { data: activePostsData } = await postsQuery;

  const activeHiringPosts = (activePostsData || []).map(post => ({
    id: post.id,
    title: post.title,
    summary: post.short_summary,
    skills: post.required_skills || [],
    budget: post.budget_max ? `${post.budget_currency} ${post.budget_min}-${post.budget_max}` : (post.budget_type || "Negotiable"),
    posted_at: new Date(post.created_at).toLocaleDateString()
  }));

  // Ultimate Fetch: Get workspaces where user is Owner, Admin, OR Creator
  const isValidUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuidForLookup);
  let wsIdsFromMembership: string[] = [];
  if (isValidUuid) {
    const { data: allMemberships } = await adminClient
      .from('workspace_members')
      .select('workspace_id')
      .eq('user_id', uuidForLookup);
    wsIdsFromMembership = (allMemberships || []).map((m: any) => m.workspace_id);
  }

  let completedWorkspacesQuery = adminClient
    .from('workspaces')
    .select(`
      id, 
      name, 
      updated_at, 
      workspace_status,
      created_by,
      members:workspace_members(
        user_id,
        user:users!workspace_members_user_id_fkey(full_name, avatar_url)
      )
    `)
    .in('workspace_status', ['completed', 'Completed', 'complete'])
    .order('updated_at', { ascending: false })
    .limit(10);

  if (wsIdsFromMembership.length > 0) {
    completedWorkspacesQuery = completedWorkspacesQuery.or(`id.in.(${wsIdsFromMembership.join(',')}),created_by.eq.${uuidForLookup}`);
  } else {
    completedWorkspacesQuery = completedWorkspacesQuery.eq('created_by', uuidForLookup);
  }

  const { data: completedWorkspacesData } = await completedWorkspacesQuery;

  const completedProjects = (completedWorkspacesData || []).map((w: any) => {
    // Find a member who is likely the developer (not the current user)
    const developerMember = w.members?.find((m: any) => m.user_id !== uuidForLookup) || w.members?.[0];
    
    return {
      id: w.id,
      title: w.name,
      developer_name: developerMember?.user?.full_name || "Developer",
      developer_avatar: developerMember?.user?.avatar_url,
      completed_at: w.updated_at ? new Date(w.updated_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'Recently',
      rating: 5,
      team: w.members?.map((m: any) => ({
        id: m.user_id,
        name: m.user?.full_name,
        avatar: m.user?.avatar_url
      })) || []
    };
  });

  // Map reviews for display
  const developerReviews = (reviewsData || []).map(r => {
    const reviewer = r.reviewer as any;
    return {
      id: r.id,
      overall_rating: r.overall_rating || 0,
      comment: r.comment || "No comment provided.",
      created_at: r.created_at,
      reviewer_id: r.reviewer_id,
      reviewer: {
        id: reviewer?.id || r.reviewer_id,
        full_name: reviewer?.full_name || reviewer?.username || 'Anonymous Developer',
        avatar_url: reviewer?.avatar_url || null,
        primary_domain: reviewer?.primary_domain || null
      },
      communication: r.communication || 0,
      reliability: r.reliability || 0,
      technical_skill: r.technical_skill || 0,
      teamwork: r.teamwork || 0,
      transparency: r.transparency || 0
    };
  });


  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-24">
      <style dangerouslySetInnerHTML={{__html: `
        /* For ALL devices on Client Profile: tiny round corners */
        .profile-mobile-content .profile-section-card,
        .profile-mobile-content .shiny-3d-card,
        .profile-mobile-content .reviews-section-container,
        .profile-mobile-content .hiring-post-card {
          border-radius: 4px !important;
        }

        /* Mobile specific backgrounds */
        @media (max-width: 400px) {
          .profile-mobile-content .profile-section-card,
          .profile-mobile-content .shiny-3d-card,
          .profile-mobile-content .reviews-section-container,
          .profile-mobile-content .hiring-post-card,
          .profile-mobile-content [class*="bg-[#"],
          .profile-mobile-content [class*="bg-white/"] {
            background-color: #1A2028 !important;
            background-image: none !important;
          }
          .profile-mobile-content .absolute.inset-0.bg-gradient-to-br {
            display: none !important;
          }
        }
      `}} />
      {/* ═══ SECTION 1: HEADER INFO ═══ */}
      <div className="w-full relative">
        {/* Banner */}
        <div 
          className="w-full h-[200px] sm:h-[280px] md:h-[350px] lg:h-[450px] relative overflow-hidden transition-all duration-500 group/banner"
          style={{
            backgroundImage: `url('${profile.banner_url || '/default-banner.png'}')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center 40%',
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-100" />
          <div className="absolute inset-0 bg-black/20 group-hover/banner:bg-black/0 transition-colors duration-700" />
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="flex flex-col md:flex-row md:items-end justify-between -mt-24 md:-mt-32 mb-8 gap-4 md:gap-0">
            
            {/* Left/Center: Avatar & Info */}
            <div className="flex flex-col md:flex-row gap-4 md:gap-6 items-center md:items-end text-center md:text-left">
              {/* Avatar */}
              <div className="relative">
                <div className="w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-black overflow-hidden bg-surface-dark flex-shrink-0 relative">
                  {profile.avatar_url ? (
                    <img 
                      src={profile.avatar_url} 
                      alt={profile.display_name} 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-brand-purple/20 text-brand-purple font-lexend text-3xl font-bold">
                      {profile.display_name.charAt(0)}
                    </div>
                  )}
                </div>
                {profile.is_hiring && (
                  <div className="absolute bottom-0 left-0 bg-brand-green text-black font-lexend font-bold text-[9px] uppercase px-1.5 py-0.5 rounded shadow-lg translate-y-1/2 -translate-x-1/4">
                    HIRING
                  </div>
                )}
              </div>

              {/* Info Details */}
              <div className="pb-1">
                <div className="flex items-center justify-center md:justify-start gap-2 mb-1">
                  <h1 className="font-lexend font-bold text-2xl md:text-[28px] text-white">
                    {profile.display_name}
                  </h1>
                  {profile.is_verified && (
                    <BadgeCheck className="w-6 h-6 text-brand-electricBlue fill-brand-electricBlue/20" />
                  )}
                </div>
                
                <div className="font-mona text-[14px] text-[#A0A0A0] mb-1">
                  {profile.position} at{' '}
                  <span className="font-lexend font-medium text-brand-cyan">
                    {profile.company_website ? (
                      <a href={profile.company_website} target="_blank" rel="noreferrer" className="hover:underline">
                        {profile.company_name}
                      </a>
                    ) : profile.company_name}
                  </span>
                  <span className="inline-block ml-2 px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 text-white/70">
                    {profile.industry}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 font-mona text-[13px] text-[#555555]">
                  <div className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /><span>{profile.location}</span></div>
                  <span className="hidden sm:inline">•</span>
                  <div className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /><span>{profile.timezone}</span></div>
                  
                  {profile.budget_range && (
                    <>
                      <span className="hidden sm:inline">•</span>
                      <div className="flex items-center gap-1 text-brand-purple">
                        <span>Typical Budget: {profile.budget_range}</span>
                      </div>
                    </>
                  )}
                  
                  {profile.email && (
                    <>
                      <span className="hidden sm:inline">•</span>
                      <div className="flex items-center gap-1 text-brand-electricBlue">
                        <a href={`mailto:${profile.email}`}>{profile.email}</a>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Actions & Links */}
            <div className="flex flex-col items-center md:items-end gap-3 pb-2">
              <div className="flex gap-3">
                {profile.social_links?.linkedin && (
                  <a href={profile.social_links.linkedin} target="_blank" rel="noreferrer" className="text-[#A0A0A0] hover:text-white transition-colors">
                    <Linkedin className="w-[18px] h-[18px]" />
                  </a>
                )}
                {profile.social_links?.twitter && (
                  <a href={profile.social_links.twitter} target="_blank" rel="noreferrer" className="text-[#A0A0A0] hover:text-white transition-colors">
                    <Twitter className="w-[18px] h-[18px]" />
                  </a>
                )}
                {profile.social_links?.github && (
                  <a href={profile.social_links.github} target="_blank" rel="noreferrer" className="text-[#A0A0A0] hover:text-white transition-colors">
                    <Github className="w-[18px] h-[18px]" />
                  </a>
                )}
              </div>
              {profile.company_website && (
                <a 
                  href={profile.company_website} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-4 py-2 rounded bg-white/5 hover:bg-white/10 border border-white/10 font-mona text-sm transition-colors"
                >
                  View Company <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 md:space-y-8 max-[400px]:px-2 max-[400px]:mt-4 profile-mobile-content">
        {/* ═══ SECTION 2: ABOUT CLIENT ═══ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
          {/* Personal Bio */}
          <div className="profile-section-card w-full p-6 md:p-8 bg-white/[0.03] backdrop-blur-xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.37)] relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="relative z-10">
            <div className="flex items-center gap-2 mb-4">
              <User className="w-5 h-5 text-brand-purple" />
              <h2 className="font-lexend font-bold text-lg text-white">About Me</h2>
            </div>
            <p className="font-lexend text-[12px] leading-relaxed md:font-mona md:text-[15px] text-[#C0C0C0] md:leading-[1.8]">
              {profile.bio}
            </p>
          </div>
          </div>

          {/* Company Description */}
          <div className="profile-section-card w-full p-6 md:p-8 bg-white/[0.03] backdrop-blur-xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.37)] relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="relative z-10">
            <div className="flex items-center gap-2 mb-4">
              <Building2 className="w-5 h-5 text-brand-cyan" />
              <h2 className="font-lexend font-bold text-lg text-white">Company Bio</h2>
            </div>
            <p className="font-lexend text-[12px] leading-relaxed md:font-mona md:text-[15px] text-[#C0C0C0] md:leading-[1.8] mb-5">
              {profile.company_description}
            </p>
            <div className="flex flex-wrap gap-2">
              <span className="px-2.5 py-1 rounded bg-white/5 border border-white/10 font-mono text-[11px] text-[#A0A0A0]">
                Size: {profile.company_size}
              </span>
              {profile.is_hiring && (
                <span className="px-2.5 py-1 rounded bg-brand-green/10 border border-brand-green/30 font-mono text-[11px] text-brand-green flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-brand-green animate-pulse" />
                  Actively Hiring
                </span>
              )}
            </div>
          </div>
          </div>
        </div>

        <ClientRealtimeStats
          userId={uuidForLookup}
          initialTotalPosts={profile.total_posts}
          initialTotalApproved={profile.total_approved}
          initialTotalCompleted={profile.total_completed}
          initialAvgRating={profile.avg_developer_rating}
          initialReviews={developerReviews}
          initialActivePosts={activeHiringPosts}
          initialCompletedProjects={completedProjects}
          role={role || 'guest'}
          fullName={profile.display_name}
        />

      </div>

    </div>
  );
}
