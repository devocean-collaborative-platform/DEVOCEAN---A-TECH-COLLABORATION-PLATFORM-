"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { 
  ArrowLeft, BadgeCheck, Calendar, DollarSign, 
  Clock, Heart, Eye, CheckCircle2, AlertCircle, Briefcase, Loader2
} from "lucide-react";
import SubmitProposalModal from "@/components/client-reach/SubmitProposalModal";
import { useUser } from "@clerk/nextjs";
import { useUserStore } from "@/store/useUserStore";
import { createClient } from "@/lib/supabase/client";
import { formatDistanceToNow, differenceInDays } from "date-fns";
import { RoleGuard } from "@/components/providers/RoleGuard";
import { toggleHiringPostLike, incrementHiringPostViews } from "@/app/actions/hiring-posts";
import { fetchHiringPostForUser } from "@/app/actions/fetch-hiring-post";
import { toast } from "sonner";

// --- MOCK DATA FOR UI DEMONSTRATION ---
type PostStatus = "open" | "approved" | "expired" | "closed";
type ProposalStatus = "pending" | "approved" | "rejected";

interface HiringPostDetail {
  id: string;
  client_id: string;
  client_name: string;
  client_avatar?: string;
  client_banner?: string;
  client_verified: boolean;
  company_name: string;
  client_rating: number;
  client_completed_projects: number;
  client_is_hiring: boolean;
  
  title: string;
  short_summary: string;
  full_description: string;
  required_skills: string[];
  
  budget_type: "hourly" | "fixed";
  budget_range: string;
  deadline: string;
  
  status: PostStatus;
  proposal_count: number;
  like_count: number;
  view_count: number;
  is_liked_by_me: boolean;
  created_at: string;
  expires_at?: string;
  expires_in_days: number;

  has_submitted_proposal: boolean;
  my_proposal_status?: ProposalStatus;
}


export default function ClientReachDetailPage() {
  const router = useRouter();
  const params = useParams();
  const postId = params.postId as string;
  const { user } = useUser();
  
  const [post, setPost] = useState<HiringPostDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const { profile } = useUserStore();

  const userRole = profile?.user_role || (user?.publicMetadata?.role as string);

  useEffect(() => {
    if (post && userRole === "client" && profile?.id && post.client_id !== profile.id) {
      router.replace("/client-portal");
    }
  }, [post, userRole, profile?.id, router]);

  useEffect(() => {
    if (!postId || !user?.id) return;
    const supabase = createClient();
    let isMounted = true;

    const fetchPostData = async () => {
      try {
        // 1. Fetch Post Data securely using Server Action to bypass RLS mismatches
        const postRes = await fetchHiringPostForUser(postId);
        
        if (postRes.error || !postRes.data) throw new Error(postRes.error || "Post not found");

        const postData = postRes.data as any;

        if (isMounted && postData) {
          // Determine if client_id is UUID or Clerk ID
          const isClerkId = postData.client_id.startsWith('user_');
          
          // Fetch from users table first to get the correct UUID
          let clientUser = null;
          let supabaseUserId = postData.client_id;

          const { data: userDataRaw } = await supabase
            .from("users")
            .select("id, clerk_id, full_name, username, email, avatar_url, is_verified")
            .eq(isClerkId ? "clerk_id" : "id", postData.client_id)
            .maybeSingle();
            
          const userData = userDataRaw as any;

          if (userData) {
            clientUser = userData;
            supabaseUserId = userData.id; // Correct Supabase UUID
          }

          // 2. Fetch Client Profile using the guaranteed Supabase UUID
          const { data: clientProfRaw } = await supabase
            .from("client_profiles")
            .select(`
              display_name,
              avatar_url,
              is_verified,
              is_hiring,
              company_name,
              avg_developer_rating,
              total_completed,
              banner_url
            `)
            .eq("user_id", supabaseUserId)
            .maybeSingle();

          const clientProf = clientProfRaw as any;

          // Fetch my proposal if exists
          const { data: proposalDataRaw } = await supabase
            .from("developer_proposals")
            .select("status")
            .eq("post_id", postId)
            .eq("developer_id", profile?.id || user.id)
            .maybeSingle();
          
          const proposalData = proposalDataRaw as any;

          // Check if liked by me
          const { data: likeDataRaw } = await supabase
            .from("hiring_post_likes")
            .select("post_id")
            .eq("post_id", postId)
            .eq("user_id", profile?.id || user.id)
            .maybeSingle();
            
          const likeData = likeDataRaw as any;

          const budgetRangeStr = postData.budget_min && postData.budget_max 
            ? `${postData.budget_currency || '$'}${postData.budget_min} - ${postData.budget_max}${postData.budget_type === 'hourly' ? '/hr' : ''}`
            : 'Open Budget';
          
          let expiresDays = 0;
          if (postData.expires_at) {
             expiresDays = differenceInDays(new Date(postData.expires_at), new Date());
          }

          const clientName = clientProf?.display_name || clientUser?.full_name || clientUser?.username || clientUser?.email?.split('@')[0] || "Verified Client";
          const clientAvatar = clientProf?.avatar_url || clientUser?.avatar_url || undefined;

          setPost({
            id: postData.id,
            client_id: postData.client_id,
            client_name: clientName,
            client_avatar: clientAvatar,
            client_banner: clientProf?.banner_url || undefined,
            client_verified: clientProf?.is_verified || clientUser?.is_verified || false,
            client_is_hiring: clientProf?.is_hiring || false,
            company_name: clientProf?.company_name || (clientUser ? "DEVOCEAN Member" : "Independent Client"),
            client_rating: Number(clientProf?.avg_developer_rating) || 0,
            client_completed_projects: clientProf?.total_completed || 0,
            title: postData.title,
            short_summary: postData.short_summary,
            full_description: postData.full_description || "",
            required_skills: postData.required_skills || [],
            budget_type: (postData.budget_type as "fixed" | "hourly") || "fixed",
            budget_range: budgetRangeStr,
            deadline: postData.project_deadline || "No deadline",
            status: (postData.status as any) || "open",
            proposal_count: postData.proposal_count,
            like_count: postData.like_count,
            view_count: postData.view_count,
            is_liked_by_me: !!likeData,
            created_at: postData.created_at,
            expires_at: postData.expires_at,
            expires_in_days: expiresDays,
            has_submitted_proposal: !!proposalData,
            my_proposal_status: proposalData?.status as any
          });
        }
      } catch (err) {
        console.error("Failed to load post data", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    // Increment views asynchronously on page view
    incrementHiringPostViews(postId)
      .then(() => {
        if (isMounted) fetchPostData();
      })
      .catch((err) => {
        console.error("Failed to increment views:", err);
        if (isMounted) fetchPostData();
      });

    const channel = supabase
      .channel(`post_detail_${postId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "hiring_posts", filter: `id=eq.${postId}` }, fetchPostData)
      .on("postgres_changes", { event: "*", schema: "public", table: "developer_proposals", filter: `post_id=eq.${postId}` }, fetchPostData)
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [postId, user?.id, profile?.id]);

  const toggleLike = async () => {
    if (!profile?.id) {
      toast.error("Please log in to like posts");
      return;
    }
    
    // Optimistic UI update
    setPost(prev => prev ? {
      ...prev,
      is_liked_by_me: !prev.is_liked_by_me,
      like_count: prev.is_liked_by_me ? prev.like_count - 1 : prev.like_count + 1
    } : null);

    const result = await toggleHiringPostLike(postId);
    if (result.error) {
      toast.error(result.error);
      // Revert optimistic update
      setPost(prev => prev ? {
        ...prev,
        is_liked_by_me: !prev.is_liked_by_me,
        like_count: prev.is_liked_by_me ? prev.like_count - 1 : prev.like_count + 1
      } : null);
    }
  };

  const calculateProgressColor = (count: number) => {
    if (count < 50) return "bg-brand-green";
    if (count < 90) return "bg-brand-amber";
    return "bg-brand-red";
  };

  if (isLoading) {
    return <div className="min-h-screen bg-black flex items-center justify-center text-[#A0A0A0] font-mono"><Loader2 className="w-5 h-5 animate-spin mr-2"/> Loading post details...</div>;
  }

  if (!post) {
    return <div className="min-h-screen bg-black flex items-center justify-center text-[#A0A0A0] font-mono">Post not found.</div>;
  }

  return (
    <RoleGuard allowedRole={["developer", "client", "admin"]} redirectTo="/client-portal">
      <div className="min-h-screen bg-black text-white pb-24 pt-[60px] md:pt-[72px]">

        {/* ═══ STICKY HEADER ═══ */}
        <div className="sticky top-[52px] md:top-[60px] z-40 h-[48px] bg-[#0A0A0A]/90 backdrop-blur-md border-b border-white/10 flex items-center px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto w-full flex items-center gap-4">
            <button 
              onClick={() => router.back()}
              className="flex items-center gap-1.5 text-sm font-mona text-[#A0A0A0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to Client Reach</span>
              <span className="sm:hidden">Back</span>
            </button>
            <div className="h-4 w-px bg-white/20 hidden sm:block" />
            <h2 className="font-lexend font-medium text-sm text-white truncate max-w-[300px] sm:max-w-[500px]">
              {post.title}
            </h2>
          </div>
        </div>

        {/* ═══ APPROVED BANNER ═══ */}
        {post.status === "approved" && (
          <div className="w-full bg-brand-green/10 border-b border-brand-green/20 py-4 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
            <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-brand-green/20 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-brand-green" />
              </div>
              <div>
                <h3 className="font-lexend font-bold text-brand-green text-[16px]">This position has been filled</h3>
                <p className="font-mona text-[14px] text-brand-green/80">The client has approved a developer for this project and it is no longer accepting proposals.</p>
              </div>
            </div>
          </div>
        )}

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="flex flex-col lg:flex-row gap-8">
            
            {/* ═══ LEFT COLUMN (60%) ═══ */}
            <div className="w-full lg:w-[60%] flex flex-col gap-8">
              
              {/* Client Banner & Info Section */}
              <div className="relative w-full rounded-[24px] overflow-hidden border border-white/10 bg-white/[0.03] backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.37)]">
                {/* Banner Background */}
                <div 
                  className="w-full h-[140px] sm:h-[180px] md:h-[220px] lg:h-[260px] relative transition-all duration-500"
                  style={{
                    backgroundImage: `url('/default-banner.png')`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center 35%',
                  }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                </div>

                {/* Profile Info Overlay */}
                <div className="px-6 pb-6 -mt-10 relative z-10">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                    <div className="flex items-end gap-4">
                      {/* Avatar */}
                      <div className="relative">
                        <div className="w-20 h-20 md:w-24 md:h-24 rounded-full border-4 border-black overflow-hidden bg-surface-dark flex-shrink-0">
                          {post.client_avatar ? (
                            <img src={post.client_avatar} alt={post.client_name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-brand-purple/20 to-brand-cyan/20 flex items-center justify-center font-bold text-3xl text-white">
                              {post.client_name?.charAt(0) || "C"}
                            </div>
                          )}
                        </div>
                        {post.client_is_hiring && (
                          <div className="absolute bottom-0 left-0 bg-brand-green text-black font-lexend font-bold text-[9px] uppercase px-1.5 py-0.5 rounded shadow-lg translate-y-1/2 -translate-x-1/4">
                            HIRING
                          </div>
                        )}
                      </div>

                        <div className="pb-1">
                          <div className="flex items-center gap-1.5 mb-1">
                            <h3 className="font-lexend font-bold text-[18px] md:text-[22px] text-white">{post.client_name}</h3>
                            {post.client_verified && <BadgeCheck className="w-5 h-5 text-brand-electricBlue fill-brand-electricBlue/20" />}
                          </div>
                          <div className="flex items-center gap-2 font-mona text-[13px] text-[#A0A0A0]">
                            <span>{post.company_name || "Independent Client"}</span>
                          </div>
                        </div>
                    </div>

                    <Link 
                      href={`/profile/client/${post.client_id}`}
                      className="h-[44px] px-6 rounded-xl bg-[#84E143] hover:bg-[#70C436] font-lexend font-bold text-sm text-white flex items-center justify-center transition-all shadow-lg backdrop-blur-sm"
                    >
                      View Profile
                    </Link>
                  </div>
                </div>
              </div>

              {/* Post Header */}
              <div>
                <h1 className="font-lexend font-bold text-[20px] md:text-[24px] text-white leading-tight mb-2">
                  {post.title}
                </h1>
                <p className="font-lexend text-[12px] md:text-[13px] text-[#A0A0A0] leading-relaxed">
                  {post.short_summary}
                </p>
              </div>

              {/* Project Details Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="bg-shiny-card border border-white/10 rounded-xl p-4 flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-brand-amber/10 text-brand-amber shrink-0">
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-mono text-[9px] text-[#888888] uppercase mb-0.5 tracking-tight">Budget ({post.budget_type})</div>
                    <div className="font-lexend font-medium text-[14px] text-white">{post.budget_range}</div>
                  </div>
                </div>
                <div className="bg-shiny-card border border-white/10 rounded-xl p-4 flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-brand-electricBlue/10 text-brand-electricBlue shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-mono text-[9px] text-[#888888] uppercase mb-0.5 tracking-tight">Deadline</div>
                    <div className="font-lexend font-medium text-[14px] text-white">{post.deadline}</div>
                  </div>
                </div>
                <div className="bg-shiny-card border border-white/10 rounded-xl p-4 flex items-start gap-3 col-span-2 md:col-span-1">
                  <div className="p-2 rounded-lg bg-brand-purple/10 text-brand-purple shrink-0">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-mono text-[9px] text-[#888888] uppercase mb-0.5 tracking-tight">Project Type</div>
                    <div className="font-lexend font-medium text-[14px] text-white capitalize">{post.budget_type === 'hourly' ? 'Ongoing / Hourly' : 'Fixed Scope'}</div>
                  </div>
                </div>
              </div>

              {/* Required Skills */}
              <div>
                <h3 className="font-lexend font-bold text-[18px] text-white mb-4">Required Skills</h3>
                <div className="flex flex-wrap gap-2">
                  {post.required_skills.map(skill => (
                    <span key={skill} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 font-mono text-[12px] text-white">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Full Description */}
              {post.full_description && (
                <div>
                  <h3 className="font-lexend font-bold text-[14px] text-white mb-3 flex items-center uppercase tracking-wide">
                    <div className="w-1 h-3 bg-brand-purple rounded-full mr-2" />
                    Project Details
                  </h3>
                  <div className="font-lexend text-[12px] text-[#A0A0A0] leading-[1.6] whitespace-pre-wrap opacity-90">
                    {post.full_description}
                  </div>
                </div>
              )}

            </div>

            {/* ═══ RIGHT COLUMN (40%) ═══ */}
            <div className="w-full lg:w-[40%] flex flex-col gap-6">
              
              {/* Submit Proposal Card */}
              {/* Case 1: My proposal was ACCEPTED 🎉 */}
              {post.has_submitted_proposal && post.my_proposal_status === 'approved' ? (
                <div className="relative bg-[#0D0D0D] border border-brand-amber/40 rounded-[16px] p-6 text-center overflow-hidden shadow-[0_0_40px_rgba(255,180,0,0.15)]">
                  <div className="absolute inset-0 bg-gradient-to-b from-brand-amber/10 via-transparent to-transparent pointer-events-none" />
                  <div className="relative z-10">
                    <div className="text-4xl mb-2">🏆</div>
                    <h3 className="font-lexend font-bold text-[18px] text-brand-amber mb-1.5">Proposal Accepted!</h3>
                    <p className="font-lexend text-[13px] text-[#C0C0C0] mb-4 opacity-80">
                      Congratulations! The client has chosen you for this project. Check your workspace to get started.
                    </p>
                    <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-brand-amber/20 border border-brand-amber/30 font-lexend text-[11px] text-brand-amber mb-4 uppercase font-bold tracking-wider">
                      ✓ Hired
                    </div>
                  </div>
                </div>

              /* Case 2: My proposal is pending review */
              ) : post.has_submitted_proposal ? (
                <div className="bg-shiny-card border border-brand-green/30 rounded-[16px] p-6 text-center">
                  <div className="w-10 h-10 rounded-full bg-brand-green/20 mx-auto flex items-center justify-center mb-3">
                    <CheckCircle2 className="w-5 h-5 text-brand-green" />
                  </div>
                  <h3 className="font-lexend font-bold text-[16px] text-white mb-2">Proposal Submitted</h3>
                  <p className="font-lexend text-[12px] text-[#A0A0A0] mb-4 opacity-80">
                    You have already applied to this project. The client is currently reviewing applications.
                  </p>
                  <div className="inline-flex items-center px-3 py-1 rounded-full bg-white/5 border border-white/10 font-lexend text-[11px] text-white uppercase">
                    Status: <span className={`ml-1 font-bold ${post.my_proposal_status === 'approved' ? 'text-brand-amber' : 'text-brand-electricBlue'}`}>
                      {post.my_proposal_status || 'Under Review'}
                    </span>
                  </div>
                </div>

              /* Case 3: Owner viewing their own post */
              ) : post.client_id === profile?.id ? (
                <div className="bg-shiny-card border border-brand-cyan/30 rounded-[16px] p-6 text-center shadow-[0_0_20px_rgba(0,212,255,0.1)]">
                  <div className="w-12 h-12 rounded-full bg-brand-cyan/20 mx-auto flex items-center justify-center mb-4">
                    <Briefcase className="w-6 h-6 text-brand-cyan" />
                  </div>
                  <h3 className="font-lexend font-bold text-[18px] text-white mb-2">Manage Your Post</h3>
                  <p className="font-mona text-[14px] text-[#A0A0A0] mb-6">
                    You have received {post.proposal_count} proposal{post.proposal_count !== 1 && 's'} so far. Review and select the best candidate.
                  </p>
                  <Link 
                    href={`/client-portal/filtered-proposals/${post.id}`}
                    className="flex w-full h-[52px] items-center justify-center rounded-xl bg-brand-cyan hover:bg-brand-cyan/90 text-black font-lexend font-bold text-[15px] transition-all transform hover:scale-[1.02] shadow-[0_0_20px_rgba(0,212,255,0.3)]"
                  >
                    View Developer Proposals
                  </Link>
                </div>

              /* Case 4: Post is closed/not accepting – developer hasn't submitted */
              ) : post.status !== 'open' || post.proposal_count >= 50 ? (
                <div className="bg-shiny-card border border-brand-red/20 rounded-[16px] p-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-brand-red/10 mx-auto flex items-center justify-center mb-4">
                    <AlertCircle className="w-6 h-6 text-brand-red" />
                  </div>
                  <h3 className="font-lexend font-bold text-[18px] text-white mb-2">No Longer Accepting Proposals</h3>
                  <p className="font-mona text-[14px] text-[#A0A0A0]">
                    {post.status === 'closed' ? 'A developer has already been hired for this project.' : 'This post has reached its maximum proposal limit.'}
                  </p>
                </div>

              /* Case 4: Open for submissions */
              ) : post.status === 'open' && post.proposal_count < 50 && post.client_id !== profile?.id ? (
                <div className="bg-shiny-card border border-white/10 rounded-[16px] p-6 shadow-glow-cyan relative overflow-hidden group">
                  <div className="absolute inset-0 bg-brand-cyan/5 group-hover:bg-brand-cyan/10 transition-colors" />
                  <div className="relative z-10">
                    <h3 className="font-lexend font-bold text-[20px] text-brand-cyan mb-2">Submit Your Proposal</h3>
                    <p className="font-mona text-[14px] text-[#A0A0A0] mb-6">
                      Stand out by explaining why your skills perfectly match this project's requirements.
                    </p>
                    <button 
                      onClick={() => setIsSubmitModalOpen(true)}
                      className="w-full h-[52px] rounded-xl bg-brand-cyan hover:bg-brand-cyan/90 text-black font-lexend font-bold text-[15px] transition-all transform hover:scale-[1.02] shadow-[0_0_20px_rgba(0,212,255,0.3)]"
                    >
                      Submit Proposal Now
                    </button>
                    <p className="font-mono text-[11px] text-center text-[#555555] mt-4">
                      Proposals are confidential between you and the client.
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Proposal Progress Card */}
              <div className="bg-shiny-card border border-white/10 rounded-[16px] p-6">
                <h4 className="font-lexend font-medium text-[14px] text-white mb-4 uppercase tracking-wider">Proposal Limits</h4>
                
                <div className="flex items-end justify-between mb-2">
                  <div className="font-lexend font-bold text-xl text-white">
                    {post.proposal_count} <span className="text-[12px] text-[#A0A0A0] font-lexend font-normal">/ 50 max</span>
                  </div>
                  <div className="font-lexend text-[10px] text-[#A0A0A0] uppercase tracking-wider">Submitted</div>
                </div>
                
                <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden mb-3 border border-white/5">
                  <div 
                    className={`h-full transition-all duration-1000 ${calculateProgressColor(post.proposal_count)}`}
                    style={{ width: `${Math.min((post.proposal_count / 50) * 100, 100)}%` }}
                  />
                </div>

                {post.proposal_count >= 50 ? (
                  <div className="flex items-start gap-2 text-brand-red mt-4 bg-brand-red/10 p-3 rounded-lg border border-brand-red/20">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="font-lexend text-[11px]">This post has reached its maximum proposal limit and is no longer accepting new applications.</p>
                  </div>
                ) : (
                  <p className="font-lexend text-[10px] text-[#555555] opacity-80 italic">
                    Clients can only receive up to 50 proposals per post to ensure high-quality review.
                  </p>
                )}
              </div>

              {/* Post Stats */}
              <div className="bg-[#0D0D0D] border border-white/5 rounded-[16px] p-6">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between pb-4 border-b border-white/5">
                    <div className="flex items-center gap-2 font-mona text-[14px] text-[#A0A0A0]">
                      <Clock className="w-4 h-4" /> Posted
                    </div>
                    <div className="font-mono text-[13px] text-white">{post.created_at}</div>
                  </div>
                  <div className="flex items-center justify-between pb-4 border-b border-white/5">
                    <div className="flex items-center gap-2 font-mona text-[14px] text-[#A0A0A0]">
                      <Eye className="w-4 h-4" /> Views
                    </div>
                    <div className="font-mono text-[13px] text-white">{post.view_count.toLocaleString()}</div>
                  </div>
                  <div className="flex items-center justify-between pb-4 border-b border-white/5">
                    <div className="flex items-center gap-2 font-mona text-[14px] text-[#A0A0A0]">
                      <Heart className="w-4 h-4" /> Likes
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[13px] text-white">{post.like_count}</span>
                      <button 
                        onClick={toggleLike}
                        className="p-1.5 rounded-md hover:bg-white/10 transition-colors"
                      >
                        <Heart className={`w-4 h-4 ${post.is_liked_by_me ? 'fill-brand-red text-brand-red' : 'text-[#A0A0A0]'}`} />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2 font-mona text-[14px] text-[#A0A0A0]">
                      <Calendar className="w-4 h-4" /> {post.expires_in_days < 0 ? 'Expired on' : 'Expires in'}
                    </div>
                    <div className={`font-mono text-[13px] font-bold ${post.expires_in_days < 0 ? 'text-[#A0A0A0]' : post.expires_in_days <= 3 ? 'text-brand-amber' : 'text-brand-green'}`}>
                      {post.expires_in_days < 0 ? (post as any).expires_at ? new Date((post as any).expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Expired' : `${post.expires_in_days} days`}
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
        
        {/* Submit Proposal Modal */}
        <SubmitProposalModal 
          isOpen={isSubmitModalOpen}
          onClose={() => setIsSubmitModalOpen(false)}
          post={{ id: post.id, title: post.title }}
          clientName={post.client_name}
        />
      </div>
    </RoleGuard>
  );
}
