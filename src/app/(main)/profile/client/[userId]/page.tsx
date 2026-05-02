import React from "react";
import Link from "next/link";
import { 
  BadgeCheck, MapPin, ExternalLink, Linkedin, Twitter, Github, 
  Info, Star, Briefcase, Clock, CheckCircle2, ShieldCheck, 
  AlertCircle, ChevronRight 
} from "lucide-react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getServerUserRole, getServerUserId } from "@/lib/auth-utils";
import { createClient, createAdminClient } from "@/lib/supabase/server";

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
  is_verified: boolean;
  verified_at?: string;
  is_hiring: boolean;
  avatar_url?: string;
  banner_url?: string;
  total_posts: number;
  total_approved: number;
  total_completed: number;
  avg_developer_rating: number;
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
    const { data: u } = await adminClient.from('users').select('id').eq('clerk_id', params.userId).single();
    if (u) {
      uuidForLookup = u.id;
    } else {
      redirect("/client-portal");
    }
  } else {
    uuidForLookup = params.userId;
    const { data: u } = await adminClient.from('users').select('clerk_id').eq('id', params.userId).single();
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
        avatar_url
      )
    `)
    .eq('user_id', uuidForLookup)
    .single();

  let profileData = profileResponse;

  if (profileError || !profileData) {
    // Fallback: check if the user is a client but has no profile row yet
    const { data: userData } = await adminClient
      .from('users')
      .select('id, user_role, full_name, avatar_url')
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
      about: 'No bio provided. Please update your profile in settings.',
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
        avatar_url: userData.avatar_url
      }
    };
  }

  // 3. Visibility enforcement
  const isOwner = uuidForLookup === myId;
  if (!isOwner) {
    // If private, nobody but owner can see
    if (profileData.profile_visibility === 'private') {
      redirect("/client-portal");
    }
    // If developers_only, only developers and admins can see
    if (profileData.profile_visibility === 'developers_only' && role !== 'developer' && role !== 'admin') {
      redirect("/client-portal");
    }
  }

  // Fetch real-time stats
  // NOTE: client_id in hiring_posts is a UUID!
  const [
    { count: totalPostsCount },
    { count: approvedPostsCount },
    { count: completedWorkspacesCount }
  ] = await Promise.all([
    adminClient.from('hiring_posts').select('*', { count: 'exact', head: true }).eq('client_id', uuidForLookup),
    adminClient.from('hiring_posts').select('*', { count: 'exact', head: true }).eq('client_id', uuidForLookup).not('approved_developer_id', 'is', null),
    adminClient.from('workspaces').select('*', { count: 'exact', head: true }).eq('created_by', uuidForLookup).eq('workspace_status', 'completed')
  ]);

  // Map the DB data to our UI structure
  const profile: ClientProfileData = {
    id: profileData.id,
    display_name: profileData.display_name,
    position: profileData.position_in_company || "Company Representative",
    company_name: profileData.company_name || "Confidential Company",
    company_website: profileData.company_website || undefined,
    industry: profileData.industry || "Technology",
    company_size: profileData.company_size || "1-10",
    location: profileData.location || "Remote",
    timezone: profileData.timezone || "UTC",
    bio: profileData.about || "No bio provided.",
    is_verified: profileData.is_verified,
    verified_at: profileData.verified_at || undefined,
    is_hiring: profileData.is_hiring,
    avatar_url: profileData.avatar_url || profileData.users?.avatar_url || undefined,
    banner_url: profileData.banner_url || undefined,
    total_posts: totalPostsCount || 0,
    total_approved: approvedPostsCount || 0,
    total_completed: completedWorkspacesCount || 0,
    avg_developer_rating: Number(profileData.avg_developer_rating) || 0,
    social_links: {
      linkedin: profileData.linkedin_url || undefined,
      twitter: profileData.twitter_url || undefined,
      github: profileData.github_url || undefined,
    }
  };

  // Fetch active hiring posts (using UUID)
  const { data: activePostsData } = await adminClient
    .from('hiring_posts')
    .select('*')
    .eq('client_id', uuidForLookup)
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(3);

  const activeHiringPosts = (activePostsData || []).map(post => ({
    id: post.id,
    title: post.title,
    summary: post.short_summary,
    skills: post.required_skills || [],
    budget: post.budget_max ? `${post.budget_currency} ${post.budget_min}-${post.budget_max}` : (post.budget_type || "Negotiable"),
    posted_at: new Date(post.created_at).toLocaleDateString()
  }));

  // Fetch completed projects
  const { data: completedWorkspaces } = await supabase
    .from('workspaces')
    .select(`id, name, created_at`)
    .eq('created_by', uuidForLookup)
    .eq('workspace_status', 'completed')
    .limit(5);

  const completedProjects = (completedWorkspaces || []).map(w => ({
    id: w.id,
    title: w.name,
    developer_name: "Team Member",
    completed_at: w.created_at ? new Date(w.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'Recently',
    rating: 5
  }));


  return (
    <div className="min-h-screen bg-black text-white pt-24 pb-24">
      {/* ═══ SECTION 1: HEADER INFO ═══ */}
      <div className="w-full relative">
        {/* Banner */}
        <div 
          className="w-full h-[140px] md:h-[200px]"
          style={profile.banner_url ? {
            backgroundImage: `url(${profile.banner_url})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          } : {
            background: 'linear-gradient(135deg, #0D0D1A, #1A0D2E, #0D1A1A)'
          }}
        />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="flex flex-col md:flex-row md:items-end justify-between -mt-12 md:-mt-16 mb-8 gap-4 md:gap-0">
            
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

                <div className="flex items-center justify-center md:justify-start gap-1 font-mona text-[13px] text-[#555555]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{profile.location}</span>
                  <span className="mx-1.5">•</span>
                  <span>{profile.timezone}</span>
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

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 md:space-y-8">
        {/* ═══ SECTION 2: ABOUT CLIENT ═══ */}
        <div className="w-full rounded-xl p-5 md:p-6 bg-shiny-card border border-white/10 shadow-shiny-card">
          <div className="flex items-center gap-2 mb-4">
            <Info className="w-5 h-5 text-brand-cyan" />
            <h2 className="font-lexend font-bold text-lg text-white">About</h2>
          </div>
          <p className="font-mona text-[15px] text-[#C0C0C0] leading-[1.8] mb-5">
            {profile.bio}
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

        {/* ═══ SECTION 3: HIRING PERFORMANCE ═══ */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-xl p-5 bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center">
            <div className="font-lexend font-bold text-[30px] md:text-[36px] text-brand-cyan leading-none mb-1">
              {profile.total_posts}
            </div>
            <div className="font-mona text-[13px] text-[#A0A0A0]">Total Posts</div>
          </div>
          <div className="rounded-xl p-5 bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center">
            <div className="font-lexend font-bold text-[30px] md:text-[36px] text-brand-green leading-none mb-1">
              {profile.total_approved}
            </div>
            <div className="font-mona text-[13px] text-[#A0A0A0]">Approved Projects</div>
          </div>
          <div className="rounded-xl p-5 bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center">
            <div className="font-lexend font-bold text-[30px] md:text-[36px] text-brand-purple leading-none mb-1">
              {profile.total_completed}
            </div>
            <div className="font-mona text-[13px] text-[#A0A0A0]">Completed Projects</div>
          </div>
          <div className="rounded-xl p-5 bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center">
            <div className="flex items-end gap-1 mb-1">
              <div className="font-lexend font-bold text-[30px] md:text-[36px] text-brand-amber leading-none">
                {profile.avg_developer_rating}
              </div>
              <div className="font-lexend font-bold text-lg text-brand-amber/50 leading-none pb-1">
                / 5
              </div>
            </div>
            <div className="flex gap-1 mb-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star 
                  key={star} 
                  className={`w-3.5 h-3.5 ${star <= Math.round(profile.avg_developer_rating) ? 'text-brand-amber fill-brand-amber' : 'text-white/20'}`} 
                />
              ))}
            </div>
            <div className="font-mona text-[13px] text-[#A0A0A0]">Avg Dev Rating</div>
          </div>
        </div>

        {/* ═══ SECTION 4: ACTIVE HIRING ═══ */}
        <div className="w-full">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <h2 className="font-lexend font-bold text-[20px] text-white">Active Hiring</h2>
              <span className="px-2 py-0.5 rounded-full bg-brand-amber/20 text-brand-amber font-mono text-[10px] uppercase font-bold tracking-wider">
                {activeHiringPosts.length} Open
              </span>
            </div>
            {activeHiringPosts.length > 3 && (
              <button className="text-brand-cyan font-mona text-sm hover:underline flex items-center gap-1">
                View All <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {activeHiringPosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeHiringPosts.slice(0, 3).map((post) => (
                <div key={post.id} className="rounded-xl p-5 bg-shiny-card border border-brand-purple/20 shadow-shiny-card flex flex-col hover:border-brand-purple/50 transition-colors">
                  <h3 className="font-lexend font-bold text-[15px] text-white mb-2 line-clamp-1">{post.title}</h3>
                  <p className="font-mona text-[13px] text-[#A0A0A0] line-clamp-1 mb-4">{post.summary}</p>
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {post.skills.map((skill) => (
                      <span key={skill} className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] text-[#C0C0C0]">
                        {skill}
                      </span>
                    ))}
                  </div>
                  <div className="mt-auto flex items-center justify-between border-t border-white/5 pt-4">
                    <div className="flex flex-col">
                      {post.budget && (
                        <span className="font-mona text-[13px] text-brand-amber font-medium">{post.budget}</span>
                      )}
                      <span className="font-mona text-[11px] text-[#555555]">Posted {post.posted_at}</span>
                    </div>
                    {role === 'client' ? (
                      <Link 
                        href={`/client-reach/${post.id}`}
                        className="px-3 py-1.5 rounded bg-brand-purple hover:bg-brand-purple/80 text-white font-mona text-xs font-medium transition-colors shadow-glow-purple"
                      >
                        Manage Post
                      </Link>
                    ) : (
                      <div className="px-3 py-1.5 rounded bg-white/5 border border-white/10 text-white/40 font-mona text-[10px] uppercase font-bold">
                        Client Invite Only
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl p-8 bg-shiny-card border border-white/10 flex flex-col items-center justify-center text-center">
              <Briefcase className="w-8 h-8 text-[#555555] mb-3" />
              <p className="font-mona text-[#555555]">No active hiring posts at the moment.</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
          {/* ═══ SECTION 5: COMPLETED PROJECTS ═══ */}
          <div className="w-full">
            <h2 className="font-lexend font-bold text-[20px] text-white mb-4">Completed Projects</h2>
            <div className="space-y-3">
              {completedProjects.length > 0 ? (
                completedProjects.map((proj) => (
                  <div key={proj.id} className="rounded-xl p-4 bg-shiny-card border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="font-lexend font-bold text-[14px] text-white">{proj.title}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mona text-[12px] text-[#A0A0A0]">with {proj.developer_name}</span>
                        <span className="w-1 h-1 rounded-full bg-[#555555]" />
                        <span className="font-mona text-[12px] text-[#555555] flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {proj.completed_at}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star 
                          key={star} 
                          className={`w-3.5 h-3.5 ${star <= proj.rating ? 'text-brand-amber fill-brand-amber' : 'text-white/20'}`} 
                        />
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-xl p-6 bg-white/5 border border-white/10 text-center">
                  <p className="font-mona text-sm text-[#555555]">No completed projects yet.</p>
                </div>
              )}
            </div>
          </div>

          {/* ═══ SECTION 6: DEVELOPER REVIEWS ═══ */}
          <div className="w-full">
            <h2 className="font-lexend font-bold text-[20px] text-white mb-4">Developer Reviews</h2>
            <div className="space-y-4">
              {[] /* Real reviews integration needed later */.length > 0 ? (
                [].map((review: any) => (
                  <div key={review.id} className="rounded-xl p-5 bg-shiny-card border border-white/10 shadow-shiny-card">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="font-lexend font-bold text-[14px] text-white">{review.author}</div>
                        <div className="font-mona text-[11px] text-[#555555]">{review.date}</div>
                      </div>
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star 
                            key={star} 
                            className={`w-3.5 h-3.5 ${star <= review.rating ? 'text-brand-amber fill-brand-amber' : 'text-white/20'}`} 
                          />
                        ))}
                      </div>
                    </div>
                    <p className="font-mona text-[13px] text-[#C0C0C0] leading-relaxed mb-4">
                      "{review.text}"
                    </p>
                    <div className="flex flex-wrap gap-3 pt-3 border-t border-white/5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mona text-[11px] text-[#A0A0A0]">Communication</span>
                        <div className="flex gap-0.5">
                           <Star className="w-2.5 h-2.5 text-brand-amber fill-brand-amber" />
                           <span className="font-mono text-[10px] text-white">{review.metrics.communication}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mona text-[11px] text-[#A0A0A0]">Clarity</span>
                        <div className="flex gap-0.5">
                           <Star className="w-2.5 h-2.5 text-brand-amber fill-brand-amber" />
                           <span className="font-mono text-[10px] text-white">{review.metrics.clarity}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mona text-[11px] text-[#A0A0A0]">Payment</span>
                        <div className="flex gap-0.5">
                           <Star className="w-2.5 h-2.5 text-brand-amber fill-brand-amber" />
                           <span className="font-mono text-[10px] text-white">{review.metrics.payment}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-xl p-6 bg-white/5 border border-white/10 text-center">
                  <p className="font-mona text-sm text-[#555555]">No reviews received yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ═══ SECTION 7: VERIFICATION STATUS ═══ */}
        <div className="mt-8 mb-12">
          {profile.is_verified ? (
            <div className="rounded-xl p-4 bg-brand-green/5 border border-brand-green/20 flex items-center gap-3 w-fit">
              <div className="w-8 h-8 rounded-full bg-brand-green/10 flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-4 h-4 text-brand-green" />
              </div>
              <div>
                <div className="font-lexend font-bold text-[13px] text-brand-green">Client Identity Verified</div>
                {profile.verified_at && (
                  <div className="font-mona text-[11px] text-brand-green/60">Verified since {new Date(profile.verified_at).toLocaleDateString()}</div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl p-4 bg-brand-amber/5 border border-brand-amber/20 flex items-center gap-3 w-fit">
              <div className="w-8 h-8 rounded-full bg-brand-amber/10 flex items-center justify-center flex-shrink-0">
                <AlertCircle className="w-4 h-4 text-brand-amber" />
              </div>
              <div>
                <div className="font-lexend font-bold text-[13px] text-brand-amber">Verification Pending</div>
                <div className="font-mona text-[11px] text-brand-amber/60">Identity verification in progress</div>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
