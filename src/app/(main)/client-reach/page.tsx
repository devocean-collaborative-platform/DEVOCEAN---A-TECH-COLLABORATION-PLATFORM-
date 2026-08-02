"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { formatDistanceToNow } from "date-fns";
import { useHiringPosts } from "@/lib/realtime/useHiringPosts";
import { 
  Search, X, Heart, DollarSign, Calendar, ChevronRight, 
  FileX, BadgeCheck, CheckCircle2, Loader2, Eye
} from "lucide-react";
import { toggleHiringPostLike } from "@/app/actions/hiring-posts";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { AnimatedIcon } from "@/components/ui/AnimatedIcon";

import { RoleGuard } from "@/components/providers/RoleGuard";
import { createClient } from "@/lib/supabase/client";

type FilterType = "all" | "recent" | "liked" | "approved" | "open";

import { useUserStore } from "@/store/useUserStore";

export default function ClientReachPage() {
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [stats, setStats] = useState({ openPosts: 0, hiringThisWeek: 0, proposalsToday: 0 });
  const [optimisticLikes, setOptimisticLikes] = useState<Record<string, { isLiked: boolean, count: number }>>({});
  const [visibleCount, setVisibleCount] = useState(10);
  const router = useRouter();
  const { user } = useUser();
  const { profile } = useUserStore();
  const { posts, isLoading } = useHiringPosts({ 
    openOnly: true,
    currentUserId: profile?.id,
    limit: visibleCount
  });

  // Fetch real stats
  React.useEffect(() => {
    const supabase = createClient();
    const fetchStats = async () => {
      try {
        const today = new Date();
        today.setHours(0,0,0,0);
        
        const lastWeek = new Date();
        lastWeek.setDate(lastWeek.getDate() - 7);

        const [openRes, weekRes, propRes] = await Promise.all([
          supabase.from("hiring_posts").select("id", { count: "exact", head: true }).eq("status", "open"),
          supabase.from("hiring_posts").select("id", { count: "exact", head: true }).gte("created_at", lastWeek.toISOString()),
          supabase.from("developer_proposals").select("id", { count: "exact", head: true }).gte("created_at", today.toISOString())
        ]);

        setStats({
          openPosts: openRes.count || 0,
          hiringThisWeek: weekRes.count || 0,
          proposalsToday: propRes.count || 0
        });
      } catch (err) {
        console.error("Error fetching stats:", err);
      }
    };
    fetchStats();
  }, []);

  const filteredPosts = posts.filter(post => {
    // Search
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchesSearch = 
        post.title.toLowerCase().includes(q) || 
        post.short_summary.toLowerCase().includes(q) ||
        post.required_skills.some(s => s.toLowerCase().includes(q));
      if (!matchesSearch) return false;
    }

    // Filter Pills
    if (activeFilter === "approved" && post.status !== "approved") return false;
    if (activeFilter === "open" && post.status !== "open") return false;

    return true;
  }).sort((a, b) => {
    if (activeFilter === "liked") {
      const likesA = optimisticLikes[a.id]?.count ?? a.like_count;
      const likesB = optimisticLikes[b.id]?.count ?? b.like_count;
      if (likesB !== likesA) {
        return likesB - likesA;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
    if (activeFilter === "recent") {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
    return 0;
  });

  // --- LIKING LOGIC ---
  const toggleLike = async (postId: string) => {
    if (!user) {
      toast.error("Please sign in to like posts", {
        action: { label: "Sign In", onClick: () => router.push('/sign-in') }
      });
      return;
    }

    const post = posts.find(p => p.id === postId);
    if (!post) return;

    // Initialize or get current optimistic state
    const currentOptimistic = optimisticLikes[postId] || { 
      isLiked: post.is_liked_by_me, 
      count: post.like_count 
    };

    const nextIsLiked = !currentOptimistic.isLiked;
    const nextCount = currentOptimistic.count + (nextIsLiked ? 1 : -1);

    // Set optimistic state
    setOptimisticLikes(prev => ({
      ...prev,
      [postId]: { isLiked: nextIsLiked, count: nextCount }
    }));

    try {
      const res = await toggleHiringPostLike(postId);
      if (!res.success) {
        throw new Error(res.error);
      }
    } catch (err: any) {
      // Revert on error
      setOptimisticLikes(prev => ({
        ...prev,
        [postId]: currentOptimistic
      }));
      toast.error(err.message || "Failed to like post");
    }
  };

  return (
    <RoleGuard allowedRole={["developer", "admin"]} redirectTo="/client-portal">
      <div className="min-h-screen bg-black text-white pb-24 pt-[60px] md:pt-[72px]">
      {/* ═══ HEADER SECTION ═══ */}
      <div className="bg-[#0A0A0A] border-b border-white/5 pt-8 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h1 className="font-lexend font-bold text-[24px] md:text-[32px] text-white leading-tight mb-1">
                Client Reach
              </h1>
              <p className="font-lexend text-[13px] md:text-[14px] text-[#A0A0A0]">
                Discover hiring opportunities from real clients
              </p>
            </div>
            
            <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 hide-scrollbar">
              <div className="min-w-[120px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
                <div className="font-lexend font-bold text-xl text-brand-cyan mb-0.5">{stats.openPosts}</div>
                <div className="font-lexend text-[10px] text-[#A0A0A0] uppercase tracking-wider">Open Posts</div>
              </div>
              <div className="min-w-[120px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
                <div className="font-lexend font-bold text-xl text-brand-purple mb-0.5">{stats.hiringThisWeek}</div>
                <div className="font-lexend text-[10px] text-[#A0A0A0] uppercase tracking-wider">Hiring This Week</div>
              </div>
              <div className="min-w-[120px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
                <div className="font-lexend font-bold text-xl text-white mb-0.5">{stats.proposalsToday}</div>
                <div className="font-lexend text-[10px] text-[#A0A0A0] uppercase tracking-wider">Proposals Today</div>
              </div>
            </div>
          </div>

          {/* ═══ FILTER & SEARCH BAR ═══ */}
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="w-full md:flex-1 overflow-x-auto hide-scrollbar">
              <div className="flex gap-2">
                {[
                  { id: "all", label: "All Posts" },
                  { id: "recent", label: "Most Recent" },
                  { id: "liked", label: "Most Liked" },
                  { id: "approved", label: "Approved" },
                  { id: "open", label: "Not Approved (Open)" },
                ].map((filter) => (
                  <button
                    key={filter.id}
                    onClick={() => setActiveFilter(filter.id as FilterType)}
                    className={`whitespace-nowrap px-4 py-1.5 rounded-full font-lexend text-[13px] transition-colors ${
                      activeFilter === filter.id
                        ? "bg-brand-purple text-white shadow-glow-purple border border-brand-purple"
                        : "bg-white/5 text-[#A0A0A0] border border-transparent hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full md:w-[300px] relative shrink-0">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#555555]" />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search posts, skills..." 
                className="w-full h-[40px] bg-[#111111] border border-white/10 rounded-lg pl-9 pr-9 text-[13px] text-white font-lexend focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555555] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ POST GRID ═══ */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {isLoading ? (
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             {[...Array(4)].map((_, i) => (
               <div key={i} className="bg-[#0D0D0D] border border-white/5 rounded-[14px] p-5 h-[280px] relative overflow-hidden">
                 <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full animate-shimmer" />
                 <div className="flex items-center gap-3 mb-6">
                   <div className="w-10 h-10 rounded-full bg-white/5" />
                   <div className="space-y-2">
                     <div className="w-24 h-3 bg-white/5 rounded" />
                     <div className="w-16 h-2 bg-white/5 rounded" />
                   </div>
                 </div>
                 <div className="w-3/4 h-5 bg-white/5 rounded mb-3" />
                 <div className="w-full h-3 bg-white/5 rounded mb-2" />
                 <div className="w-5/6 h-3 bg-white/5 rounded mb-6" />
                 <div className="mt-auto flex justify-between items-center">
                   <div className="w-20 h-4 bg-white/5 rounded" />
                   <div className="w-32 h-2 bg-white/5 rounded-full" />
                 </div>
               </div>
             ))}
           </div>
        ) : filteredPosts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
            {filteredPosts.map((post) => (
              <div 
                key={post.id} 
                className={`relative rounded-[14px] p-4 md:p-5 bg-shiny-card shadow-shiny-card flex flex-col transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-purple/25
                  ${post.status === 'approved' 
                    ? 'border-[1.5px] border-brand-green/40 shadow-[0_0_15px_rgba(34,197,94,0.05)]' 
                    : post.status === 'open' && post.proposal_count >= 50
                    ? 'border-[1.5px] border-brand-amber/40 shadow-[0_0_15px_rgba(245,158,11,0.05)]'
                    : 'border-[1.5px] border-white/5'
                  }`}
              >
                {/* Status Badge */}
                <div className="absolute top-4 md:top-5 right-4 md:right-5">
                  {post.status === 'open' ? (
                    <span className="px-2.5 py-1 rounded-full bg-brand-green/10 text-brand-green font-mono text-[10px] uppercase font-bold border border-brand-green/20">
                      OPEN
                    </span>
                  ) : post.status === 'approved' ? (
                    <span className="px-2.5 py-1 rounded-full bg-brand-green/10 text-brand-green font-mono text-[10px] uppercase font-bold border border-brand-green/20 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> APPROVED
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-white/5 text-[#A0A0A0] font-mono text-[10px] uppercase font-bold border border-white/10">
                      EXPIRED
                    </span>
                  )}
                </div>

                {/* Top Row: Client Info */}
                <div className="flex items-center gap-3 mb-4 pr-24">
                  <Link href={`/profile/client/${post.client_id}`} className="relative group/avatar">
                    <div className="w-9 h-9 rounded-full overflow-hidden bg-brand-cyan/20 border border-brand-cyan/30 flex items-center justify-center transition-transform group-hover/avatar:scale-110">
                      {post.client_profiles?.avatar_url ? (
                        <img src={post.client_profiles.avatar_url} alt="Client" className="w-full h-full object-cover" />
                      ) : (
                        <span className="font-lexend font-bold text-brand-cyan">
                          {post.client_profiles?.display_name?.charAt(0) || "C"}
                        </span>
                      )}
                    </div>
                    <div className="absolute -bottom-1 -left-1 bg-brand-green text-black font-lexend font-bold text-[8px] uppercase px-1 py-0.5 rounded shadow z-10">
                      HIRING
                    </div>
                  </Link>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Link href={`/profile/client/${post.client_id}`} className="font-lexend font-medium text-[14px] text-white hover:underline">
                        {post.client_profiles?.display_name || "Unknown Client"}
                      </Link>
                      {post.client_profiles?.is_verified && <BadgeCheck className="w-4 h-4 text-brand-electricBlue fill-brand-electricBlue/20" />}
                      <span className="font-mono text-[10px] text-[#555555] ml-2 hidden sm:inline-block">
                        {formatDistanceToNow(new Date(post.created_at))} ago
                      </span>
                    </div>
                    <div className="font-mona text-[12px] text-[#A0A0A0]">
                      {post.client_profiles?.company_name}
                    </div>
                  </div>
                </div>

                {/* Title & Summary */}
                <h3 className="font-lexend font-bold text-[15px] md:text-[17px] text-white leading-snug mb-2 line-clamp-2">
                  {post.title}
                </h3>
                <p className="font-lexend text-[12px] md:text-[13px] text-[#A0A0A0] leading-relaxed mb-4 line-clamp-2">
                  {post.short_summary}
                </p>

                {/* Metadata Row */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-5">
                  {(post.budget_min || post.budget_max) && (
                    <div className="flex items-center gap-1 font-mona text-[13px] text-brand-amber">
                      <DollarSign className="w-3.5 h-3.5" /> 
                      {post.budget_min && post.budget_max 
                        ? `${post.budget_currency || '$'}${post.budget_min} - ${post.budget_max}${post.budget_type === 'hourly' ? '/hr' : ''}`
                        : 'Budget Open'}
                    </div>
                  )}
                  {post.project_deadline && (
                    <div className="flex items-center gap-1 font-lexend text-[12px] text-brand-electricBlue">
                      <Calendar className="w-3.5 h-3.5" /> {post.project_deadline}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 items-center w-full sm:w-auto mt-1 sm:mt-0">
                    {post.required_skills.slice(0, 3).map(skill => (
                      <span key={skill} className="px-2 py-0.5 rounded bg-brand-purple/10 border border-brand-purple/20 text-brand-purple font-lexend text-[10px]">
                        {skill}
                      </span>
                    ))}
                    {post.required_skills.length > 3 && (
                      <span className="font-lexend text-[10px] text-[#555555]">+{post.required_skills.length - 3} more</span>
                    )}
                  </div>
                </div>

                {/* Stats & Progress */}
                <div className="mt-auto flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 text-sm">
                      <div className="flex items-center gap-1.5">
                        <Heart className={`w-4 h-4 ${
                          (optimisticLikes[post.id]?.isLiked ?? post.is_liked_by_me) 
                            ? 'text-brand-red fill-brand-red' 
                            : 'text-[#555555]'
                        }`} />
                        <span className={`font-lexend text-[11px] ${
                          (optimisticLikes[post.id]?.isLiked ?? post.is_liked_by_me) 
                            ? 'text-brand-red' 
                            : 'text-[#A0A0A0]'
                        }`}>
                          {optimisticLikes[post.id]?.count ?? post.like_count}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Eye className="w-4 h-4 text-[#555555]" />
                        <span className="font-lexend text-[11px] text-[#A0A0A0]">
                          {post.view_count || 0}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 flex-1 max-w-[200px] ml-auto">
                      <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all ${post.proposal_count >= 50 ? 'bg-brand-red' : 'bg-brand-cyan'}`}
                          style={{ width: `${Math.min((post.proposal_count / 50) * 100, 100)}%` }}
                        />
                      </div>
                      <span className={`font-lexend text-[10px] whitespace-nowrap ${post.proposal_count >= 50 ? 'text-brand-red font-bold' : 'text-[#A0A0A0]'}`}>
                        {post.proposal_count >= 50 ? 'CAPACITY REACHED (50)' : `${post.proposal_count}/50 proposals`}
                      </span>
                    </div>
                  </div>

                  {post.status === 'approved' && post.approved_developer_id && (
                    <div className="w-full px-3 py-2 bg-brand-green/5 border border-brand-green/20 rounded text-center">
                      <span className="font-lexend text-[11px] text-brand-green">
                        Project awarded to developer
                      </span>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-4 border-t border-white/5 mt-1">
                    <button 
                      onClick={() => toggleLike(post.id)}
                      className={`p-2 rounded bg-white/5 hover:bg-white/10 border border-white/10 transition-colors shrink-0 ${
                        (optimisticLikes[post.id]?.isLiked ?? post.is_liked_by_me) 
                          ? 'text-brand-red border-brand-red/30 bg-brand-red/5' 
                          : 'text-[#A0A0A0] hover:text-white'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${
                        (optimisticLikes[post.id]?.isLiked ?? post.is_liked_by_me) 
                          ? 'fill-brand-red' 
                          : ''
                      }`} />
                    </button>
                    
                    <Link 
                      href={`/client-reach/${post.id}`}
                      className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 font-lexend text-[12px] text-white transition-colors flex-1 text-center whitespace-nowrap"
                    >
                      View Details
                    </Link>

                    {post.status === 'open' && post.proposal_count < 50 && (
                      <Link href={`/client-reach/${post.id}`} className="px-3 py-1.5 rounded bg-brand-cyan hover:bg-brand-cyan/80 text-black font-lexend font-bold text-[11px] transition-colors shadow-glow-cyan text-center flex-1 whitespace-nowrap">
                        Apply Now
                      </Link>
                    )}
                  </div>
                </div>

              </div>
            ))}
          </div>
        ) : (
          /* EMPTY STATE */
          <div className="w-full py-24 flex flex-col items-center justify-center text-center">
            <div className="w-24 h-24 rounded-full bg-brand-purple/10 flex items-center justify-center mb-6">
              <AnimatedIcon src="https://cdn.lordicon.com/dxjqoygy.json" size={64} colors="primary:#8B5CF6,secondary:#8B5CF6" trigger="loop" />
            </div>
            <h2 className="font-lexend font-bold text-[20px] text-white mb-2">
              No hiring posts found
            </h2>
            <p className="font-mona text-[14px] text-[#A0A0A0] max-w-[400px]">
              Check back soon — clients post new opportunities regularly, or try adjusting your search filters.
            </p>
          </div>
        )}

        {/* Load More */}
        {filteredPosts.length >= visibleCount && (
          <div className="mt-10 mb-10 flex justify-center">
            <button 
              onClick={() => setVisibleCount(prev => prev + 10)}
              className="px-6 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 font-mona text-sm text-white transition-colors flex items-center gap-2"
            >
              Load More <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
      </div>
    </RoleGuard>
  );
}
