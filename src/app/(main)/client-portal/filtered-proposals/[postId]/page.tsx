import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Star, Briefcase, Code, CheckCircle, Clock, ExternalLink, Trophy } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/ui/Avatar";
import { formatDistanceToNow } from "date-fns";
import { redirect } from "next/navigation";
import { getServerUserId } from "@/lib/auth-utils";

interface Props {
  params: Promise<{ postId: string }>;
  searchParams: Promise<{ filters?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return {
    title: "Best Proposal Order | DevOcean",
    description: "View sorted proposals based on your selected criteria.",
  };
}

import { FilteredProposalsList } from "@/components/client-portal/FilteredProposalsList";

export default async function FilteredProposalsPage({ params, searchParams }: Props) {
  const { postId } = await params;
  const { filters } = await searchParams;
  const selectedFilters = filters ? filters.split(',') : [];

  const supabase = await createAdminClient();
  const dbUserId = await getServerUserId();

  if (!dbUserId) {
    redirect("/login");
  }

  // 1. Fetch Hiring Post and verify ownership
  const { data: post, error: postErr } = await supabase
    .from("hiring_posts")
    .select("*")
    .eq("id", postId)
    .single();

  if (postErr || !post) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Post Not Found</h1>
          <Link href="/client-portal" className="text-brand-cyan hover:underline">Return to Portal</Link>
        </div>
      </div>
    );
  }

  // Ownership Check
  if (post.client_id !== dbUserId) {
    // Check if it's clerk_id (fallback)
    const { data: userData } = await supabase.from('users').select('clerk_id').eq('id', dbUserId).single();
    if (post.client_id !== userData?.clerk_id) {
       return redirect("/client-portal");
    }
  }

  // 2. Fetch Proposals
  const { data: proposals, error: propErr } = await supabase
    .from("developer_proposals")
    .select(`
      *,
      developer:users!developer_proposals_developer_id_fkey (
        id,
        full_name,
        avatar_url,
        is_verified,
        tagline,
        primary_profession,
        active_workspace_count
      )
    `)
    .eq("post_id", postId);

  if (propErr || !proposals) {
    return <div>Error loading proposals</div>;
  }

  // 3. Fetch additional stats for each developer in parallel
  const enrichedProposals = await Promise.all(proposals.map(async (proposal: any) => {
    const devId = proposal.developer.id;
    
    const [
      { data: projects },
      { data: reviews }
    ] = await Promise.all([
      supabase.from('projects').select('id, title, description, project_tech_stack(tech)').eq('user_id', devId),
      supabase.from('collaboration_reviews').select('overall_rating').eq('reviewed_id', devId)
    ]);

    const avgRating = reviews && reviews.length > 0 
      ? reviews.reduce((acc: any, r: any) => acc + (r.overall_rating || 0), 0) / reviews.length 
      : 0;

    // ─── 3-Source Verified Match % ────────────────────────────────────────────
    // Source 1 (50%): Actual profile project tech stacks (VERIFIED PROOF)
    // Source 2 (30%): Developer self-reported skills in proposal (CLAIMED)
    // Source 3 (20%): Keywords in project titles/descriptions (INDIRECT PROOF)
    // If a developer has no projects, they can only earn the 30% claimed portion.
    const requiredSkills = post.required_skills || [];

    let source1Score = 0; // verified profile tech stacks
    let source2Score = 0; // proposal self-reported skills
    let source3Score = 0; // keyword hits in project text

    if (requiredSkills.length > 0) {
      // Source 2: proposal self-reported skills (max 30 points)
      const devSkills = (proposal.tech_stack_for_this || []).map((s: string) => s.toLowerCase());
      const claimedMatches = requiredSkills.filter((s: string) =>
        devSkills.some((ds: string) => ds.includes(s.toLowerCase()))
      ).length;
      source2Score = (claimedMatches / requiredSkills.length) * 30;

      if (projects && projects.length > 0) {
        // Collect all unique techs from actual profile projects
        const allProfileTechs = new Set<string>();
        const allProjectText = projects.map((p: any) =>
          `${p.title || ''} ${p.description || ''}`.toLowerCase()
        ).join(' ');

        projects.forEach((proj: any) => {
          (proj.project_tech_stack || []).forEach((ts: any) => {
            allProfileTechs.add(ts.tech.toLowerCase());
          });
        });

        // Source 1: actual project tech stack matches (max 50 points)
        const verifiedMatches = requiredSkills.filter((s: string) =>
          allProfileTechs.has(s.toLowerCase())
        ).length;
        source1Score = (verifiedMatches / requiredSkills.length) * 50;

        // Source 3: keyword presence in project titles/descriptions (max 20 points)
        const postTitleWords = (post.title || '').toLowerCase().split(/\s+/).filter((w: string) => w.length > 2);
        const postKeywords = [...requiredSkills.map((s: string) => s.toLowerCase()), ...postTitleWords];
        const keywordHits = postKeywords.filter((k: string) => allProjectText.includes(k)).length;
        const keywordCoverage = Math.min(keywordHits / Math.max(postKeywords.length, 1), 1);
        source3Score = keywordCoverage * 20;
      }
    }

    const matchPercentage = Math.round(source1Score + source2Score + source3Score);

    // Contextual Project Relevance Calculation
    let relevantProjectScore = 0;
    const postTitleWords = (post.title || '').toLowerCase().split(/\s+/).filter((w: string) => w.length > 2);
    const postKeywords = [...requiredSkills.map((s: string) => s.toLowerCase()), ...postTitleWords];
    
    if (projects && projects.length > 0) {
      projects.forEach((proj: any) => {
        let isRelevant = false;
        
        // 1. Check exact tech stack match
        if (proj.project_tech_stack && proj.project_tech_stack.length > 0) {
          const projectTechs = proj.project_tech_stack.map((ts: any) => ts.tech.toLowerCase());
          if (requiredSkills.some((s: string) => projectTechs.includes(s.toLowerCase()))) {
            relevantProjectScore += 2; // High weight for exact tech match
            isRelevant = true;
          }
        }
        
        // 2. Fallback check on title/description keywords
        if (!isRelevant) {
          const projText = `${proj.title || ''} ${proj.description || ''}`.toLowerCase();
          if (postKeywords.some((k: string) => projText.includes(k))) {
            relevantProjectScore += 1; // Medium weight for keyword match
          }
        }
      });
    }

    return {
      ...proposal,
      stats: {
        projectCount: projects ? projects.length : 0,
        relevantProjectScore,
        avgRating,
        matchPercentage,
        activeWorkspaces: proposal.developer.active_workspace_count || 0
      }
    };
  }));

  // 4. Sorting Logic based on selected filters
  const sortedProposals = [...enrichedProposals].sort((a, b) => {
    let scoreA = 0;
    let scoreB = 0;

    selectedFilters.forEach(filter => {
      switch (filter) {
        case 'collaboration':
          scoreA += a.stats.activeWorkspaces * 10;
          scoreB += b.stats.activeWorkspaces * 10;
          break;
        case 'projects':
          // Use relevant project score instead of raw total count
          scoreA += a.stats.relevantProjectScore * 10;
          scoreB += b.stats.relevantProjectScore * 10;
          break;
        case 'tech_stack':
          scoreA += a.stats.matchPercentage;
          scoreB += b.stats.matchPercentage;
          break;
        case 'rating':
          scoreA += a.stats.avgRating * 20;
          scoreB += b.stats.avgRating * 20;
          break;
        case 'verified':
          if (a.developer.is_verified) scoreA += 50;
          if (b.developer.is_verified) scoreB += 50;
          break;
        case 'timeline':
          // Inverse: smaller timeline is better
          scoreA += (100 - Math.min(a.timeline_days, 100));
          scoreB += (100 - Math.min(b.timeline_days, 100));
          break;
      }
    });

    return scoreB - scoreA;
  });

  return (
    <div className="min-h-screen bg-[rgb(10,12,18)] text-white pt-24 pb-20 px-4 md:px-8">
      <div className="max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <Link 
              href="/client-portal"
              className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors mb-4 group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              Back to Portal
            </Link>
            <h1 className="text-xl md:text-2xl font-lexend font-bold bg-gradient-to-r from-white via-white to-white/40 bg-clip-text text-transparent">
              Recommended Ranking
            </h1>
            <p className="text-slate-400 mt-2 font-lexend text-sm">
              Proposals for: <span className="text-brand-cyan">{post.title}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {selectedFilters.map(f => (
              <span key={f} className="px-3 py-1.5 rounded-full bg-brand-purple/10 border border-brand-purple/20 text-brand-purple text-[10px] font-bold uppercase tracking-wider">
                {f.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>

        <FilteredProposalsList 
          proposals={sortedProposals} 
          post={post} 
          selectedFilters={selectedFilters} 
        />
      </div>
    </div>
  );
}
