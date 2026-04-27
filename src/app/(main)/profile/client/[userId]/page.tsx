import React from "react";
import Link from "next/link";
import { 
  BadgeCheck, MapPin, ExternalLink, Linkedin, Twitter, Github, 
  Info, Star, Briefcase, Clock, CheckCircle2, ShieldCheck, 
  AlertCircle, ChevronRight 
} from "lucide-react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getServerUserRole } from "@/lib/auth-utils";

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

// Mock Data for the UI
const MOCK_PROFILE: ClientProfileData = {
  id: "client-123",
  display_name: "Sarah Chen",
  position: "CTO",
  company_name: "Acme Corp",
  company_website: "https://acme.example.com",
  industry: "FinTech",
  company_size: "50-200",
  location: "San Francisco, CA",
  timezone: "PST (UTC-8)",
  bio: "We are building the next generation of decentralized financial infrastructure. Looking for senior protocol engineers, frontend specialists, and security auditors to join us on contract basis.",
  is_verified: true,
  verified_at: "2024-01-15T00:00:00Z",
  is_hiring: true,
  avatar_url: "https://i.pravatar.cc/150?u=sarah",
  total_posts: 12,
  total_approved: 8,
  total_completed: 6,
  avg_developer_rating: 4.8,
  social_links: {
    linkedin: "https://linkedin.com",
    twitter: "https://twitter.com",
  }
};

const MOCK_ACTIVE_POSTS = [
  {
    id: "post-1",
    title: "Senior Smart Contract Auditor",
    summary: "Need an experienced auditor for a new DeFi protocol launch.",
    skills: ["Solidity", "Security", "DeFi"],
    budget: "$5k - $10k",
    posted_at: "2 days ago"
  },
  {
    id: "post-2",
    title: "React Native Mobile Developer",
    summary: "Looking for a mobile developer to migrate our existing web app.",
    skills: ["React Native", "TypeScript", "Redux"],
    budget: "$80 - $120/hr",
    posted_at: "1 week ago"
  }
];

const MOCK_COMPLETED_PROJECTS = [
  {
    id: "proj-1",
    title: "DeFi Yield Aggregator Dashboard",
    developer_name: "Alex Dev",
    completed_at: "Mar 2024",
    rating: 5
  },
  {
    id: "proj-2",
    title: "Smart Contract Optimization",
    developer_name: "Byte Ninja",
    completed_at: "Jan 2024",
    rating: 4
  }
];

const MOCK_REVIEWS = [
  {
    id: "rev-1",
    author: "Alex Dev",
    rating: 5,
    date: "Mar 15, 2024",
    text: "Great client to work with. Clear requirements, prompt communication, and paid exactly on schedule. Would love to collaborate again.",
    metrics: { communication: 5, clarity: 5, payment: 5 }
  }
];

export default async function ClientProfilePage({ params }: { params: { userId: string } }) {
  const { userId: currentUserId } = await auth();
  const role = await getServerUserRole();

  // Enforce privacy: Clients cannot view other clients' profiles
  if (role === "client" && params.userId !== currentUserId) {
    redirect("/client-portal");
  }

  // const profile = await fetchClientProfile(params.userId);
  const profile = MOCK_PROFILE;

  return (
    <div className="min-h-screen bg-black text-white pb-24">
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
                {MOCK_ACTIVE_POSTS.length} Open
              </span>
            </div>
            {MOCK_ACTIVE_POSTS.length > 3 && (
              <button className="text-brand-cyan font-mona text-sm hover:underline flex items-center gap-1">
                View All <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {MOCK_ACTIVE_POSTS.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {MOCK_ACTIVE_POSTS.slice(0, 3).map((post) => (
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
              {MOCK_COMPLETED_PROJECTS.length > 0 ? (
                MOCK_COMPLETED_PROJECTS.map((proj) => (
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
              {MOCK_REVIEWS.length > 0 ? (
                MOCK_REVIEWS.map((review) => (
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
