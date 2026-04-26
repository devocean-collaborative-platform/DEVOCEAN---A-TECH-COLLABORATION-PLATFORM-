"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  Search, X, Heart, DollarSign, Calendar, ChevronRight, 
  FileX, BadgeCheck, CheckCircle2, AlertCircle 
} from "lucide-react";

// --- MOCK DATA FOR UI DEMONSTRATION ---
// In a real app, this data would come from Supabase `hiring_posts` joined with `client_profiles`
type PostStatus = "open" | "approved" | "expired" | "closed";

interface HiringPost {
  id: string;
  client_id: string;
  client_name: string;
  client_avatar?: string;
  client_verified: boolean;
  company_name: string;
  title: string;
  short_summary: string;
  required_skills: string[];
  budget_range?: string;
  deadline?: string;
  status: PostStatus;
  proposal_count: number;
  like_count: number;
  is_liked_by_me: boolean;
  has_submitted_proposal: boolean;
  created_at: string;
  approved_developer_name?: string;
}

const MOCK_POSTS: HiringPost[] = [
  {
    id: "post-1",
    client_id: "client-1",
    client_name: "Sarah Chen",
    client_avatar: "https://i.pravatar.cc/150?u=sarah",
    client_verified: true,
    company_name: "Acme Corp",
    title: "Senior React Native Engineer for FinTech Migration",
    short_summary: "We are migrating our legacy web app to a mobile-first experience using React Native and Expo. Looking for a senior engineer to lead the frontend architecture.",
    required_skills: ["React Native", "TypeScript", "Redux", "Expo", "iOS"],
    budget_range: "$80 - $120/hr",
    deadline: "Dec 15, 2026",
    status: "open",
    proposal_count: 47,
    like_count: 12,
    is_liked_by_me: true,
    has_submitted_proposal: false,
    created_at: "2 hours ago",
  },
  {
    id: "post-2",
    client_id: "client-2",
    client_name: "Marcus Johnson",
    client_verified: false,
    company_name: "StartupX",
    title: "Fullstack Web3 Developer needed for NFT Marketplace launch and smart contract deployment",
    short_summary: "Need someone to finish our NFT marketplace frontend (Next.js) and integrate with our existing Solidity smart contracts on Polygon.",
    required_skills: ["Next.js", "Solidity", "Ethers.js", "Tailwind"],
    budget_range: "$15k Fixed",
    status: "open",
    proposal_count: 100, // Reached limit
    like_count: 34,
    is_liked_by_me: false,
    has_submitted_proposal: false,
    created_at: "1 day ago",
  },
  {
    id: "post-3",
    client_id: "client-3",
    client_name: "Elena Rodriguez",
    client_avatar: "https://i.pravatar.cc/150?u=elena",
    client_verified: true,
    company_name: "GlobalData",
    title: "Data Engineer to optimize PostgreSQL pipelines",
    short_summary: "Our Supabase instance is hitting bottlenecks. Need a database expert to optimize queries, set up correct indexes, and improve RLS performance.",
    required_skills: ["PostgreSQL", "Supabase", "Performance"],
    status: "approved",
    proposal_count: 23,
    like_count: 8,
    is_liked_by_me: false,
    has_submitted_proposal: true,
    created_at: "3 days ago",
    approved_developer_name: "Alex Dev",
  },
  {
    id: "post-4",
    client_id: "client-4",
    client_name: "David Kim",
    client_verified: true,
    company_name: "AI Solutions",
    title: "Prompt Engineer for LLM orchestration tool",
    short_summary: "Looking for an AI engineer to help fine-tune our prompts and build an orchestration layer using LangChain and OpenAI APIs.",
    required_skills: ["AI", "Python", "LangChain", "OpenAI"],
    budget_range: "$50 - $90/hr",
    deadline: "Nov 30, 2026",
    status: "expired",
    proposal_count: 15,
    like_count: 5,
    is_liked_by_me: false,
    has_submitted_proposal: false,
    created_at: "1 month ago",
  }
];

type FilterType = "all" | "recent" | "liked" | "approved" | "open";

export default function ClientReachPage() {
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [posts, setPosts] = useState<HiringPost[]>(MOCK_POSTS);

  // Filter and Search Logic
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
    // Note: "liked" and "recent" would technically be ORDER BY clauses in a real DB query.
    // Here we handle "liked" as filtering strictly by liked for demo purposes, 
    // though standard behavior might just sort them to top.
    if (activeFilter === "liked" && !post.is_liked_by_me) return false;

    return true;
  }).sort((a, b) => {
    if (activeFilter === "recent") {
      // Mock sorting (in reality, sort by Date(created_at))
      return 0; // Keeping original mock order
    }
    return 0;
  });

  const toggleLike = (postId: string) => {
    setPosts(posts.map(p => 
      p.id === postId 
        ? { ...p, is_liked_by_me: !p.is_liked_by_me, like_count: p.is_liked_by_me ? p.like_count - 1 : p.like_count + 1 }
        : p
    ));
  };

  return (
    <div className="min-h-screen bg-black text-white pb-24">
      {/* ═══ HEADER SECTION ═══ */}
      <div className="bg-[#0A0A0A] border-b border-white/5 pt-8 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h1 className="font-lexend font-bold text-[28px] md:text-[42px] text-white leading-tight mb-2">
                Client Reach
              </h1>
              <p className="font-mona text-[15px] md:text-[16px] text-[#A0A0A0]">
                Discover hiring opportunities from real clients
              </p>
            </div>
            
            {/* Stats Row */}
            <div className="flex gap-3 overflow-x-auto pb-2 md:pb-0 hide-scrollbar">
              <div className="min-w-[140px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
                <div className="font-lexend font-bold text-2xl text-brand-cyan mb-0.5">245</div>
                <div className="font-mona text-[11px] text-[#A0A0A0]">Open Posts</div>
              </div>
              <div className="min-w-[140px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
                <div className="font-lexend font-bold text-2xl text-brand-purple mb-0.5">38</div>
                <div className="font-mona text-[11px] text-[#A0A0A0]">Hiring This Week</div>
              </div>
              <div className="min-w-[140px] p-3 rounded-xl bg-shiny-card border border-white/10 shadow-shiny-card flex flex-col justify-center shrink-0">
                <div className="font-lexend font-bold text-2xl text-white mb-0.5">1.2k</div>
                <div className="font-mona text-[11px] text-[#A0A0A0]">Proposals Today</div>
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
                    className={`whitespace-nowrap px-4 py-2 rounded-full font-mona text-sm transition-colors ${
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
                className="w-full h-[40px] bg-[#111111] border border-white/10 rounded-lg pl-9 pr-9 text-sm text-white font-mona focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple"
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
        {filteredPosts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
            {filteredPosts.map((post) => (
              <div 
                key={post.id} 
                className={`relative rounded-[14px] p-4 md:p-5 bg-shiny-card shadow-shiny-card flex flex-col transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-purple/25
                  ${post.status === 'approved' 
                    ? 'border border-white/5 border-l-4 border-l-brand-green' 
                    : post.status === 'open' && post.proposal_count >= 100
                    ? 'border border-white/5 border-l-4 border-l-brand-amber'
                    : 'border border-white/5'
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
                  <div className="relative">
                    <div className="w-9 h-9 rounded-full overflow-hidden bg-brand-purple/20 flex items-center justify-center">
                      {post.client_avatar ? (
                        <img src={post.client_avatar} alt={post.client_name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-brand-purple font-lexend font-bold text-sm">{post.client_name.charAt(0)}</span>
                      )}
                    </div>
                    <div className="absolute -bottom-1 -left-1 bg-brand-green text-black font-lexend font-bold text-[8px] uppercase px-1 py-0.5 rounded shadow">
                      HIRING
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Link href={`/profile/client/${post.client_id}`} className="font-lexend font-medium text-[14px] text-white hover:underline">
                        {post.client_name}
                      </Link>
                      {post.client_verified && <BadgeCheck className="w-4 h-4 text-brand-electricBlue fill-brand-electricBlue/20" />}
                      <span className="font-mono text-[10px] text-[#555555] ml-2 hidden sm:inline-block">
                        {post.created_at}
                      </span>
                    </div>
                    <div className="font-mona text-[12px] text-[#A0A0A0]">
                      {post.company_name}
                    </div>
                  </div>
                </div>

                {/* Title & Summary */}
                <h3 className="font-lexend font-bold text-[15px] md:text-[18px] text-white leading-snug mb-2 line-clamp-2">
                  {post.title}
                </h3>
                <p className="font-mona text-[12px] md:text-[14px] text-[#A0A0A0] leading-relaxed mb-4 line-clamp-2">
                  {post.short_summary}
                </p>

                {/* Metadata Row */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-5">
                  {post.budget_range && (
                    <div className="flex items-center gap-1 font-mona text-[13px] text-brand-amber">
                      <DollarSign className="w-3.5 h-3.5" /> {post.budget_range}
                    </div>
                  )}
                  {post.deadline && (
                    <div className="flex items-center gap-1 font-mona text-[13px] text-brand-electricBlue">
                      <Calendar className="w-3.5 h-3.5" /> {post.deadline}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 items-center w-full sm:w-auto mt-1 sm:mt-0">
                    {post.required_skills.slice(0, 3).map(skill => (
                      <span key={skill} className="px-2 py-0.5 rounded bg-brand-purple/10 border border-brand-purple/20 text-brand-purple font-mono text-[10px]">
                        {skill}
                      </span>
                    ))}
                    {post.required_skills.length > 3 && (
                      <span className="font-mono text-[10px] text-[#555555]">+{post.required_skills.length - 3} more</span>
                    )}
                  </div>
                </div>

                {/* Stats & Progress */}
                <div className="mt-auto flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-sm">
                      <Heart className={`w-4 h-4 ${post.is_liked_by_me ? 'fill-brand-red text-brand-red' : 'text-[#555555]'}`} />
                      <span className="font-mono text-[11px] text-[#A0A0A0]">{post.like_count}</span>
                    </div>
                    
                    <div className="flex items-center gap-2 flex-1 max-w-[200px] ml-auto">
                      <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all ${post.proposal_count >= 100 ? 'bg-brand-red' : 'bg-brand-cyan'}`}
                          style={{ width: `${Math.min((post.proposal_count / 100) * 100, 100)}%` }}
                        />
                      </div>
                      <span className={`font-mono text-[10px] whitespace-nowrap ${post.proposal_count >= 100 ? 'text-brand-red' : 'text-[#A0A0A0]'}`}>
                        {post.proposal_count >= 100 ? 'Closed (100)' : `${post.proposal_count}/100 proposals`}
                      </span>
                    </div>
                  </div>

                  {post.status === 'approved' && post.approved_developer_name && (
                    <div className="w-full px-3 py-2 bg-brand-green/5 border border-brand-green/20 rounded text-center">
                      <span className="font-mona text-[12px] text-brand-green">
                        Project awarded to <strong>{post.approved_developer_name}</strong>
                      </span>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-4 border-t border-white/5 mt-1">
                    <button 
                      onClick={() => toggleLike(post.id)}
                      className="p-2 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[#A0A0A0] hover:text-white transition-colors"
                    >
                      <Heart className={`w-4 h-4 ${post.is_liked_by_me ? 'fill-brand-red text-brand-red' : ''}`} />
                    </button>
                    
                    <Link 
                      href={`/client-reach/${post.id}`}
                      className="px-4 py-2 rounded bg-white/5 hover:bg-white/10 border border-white/10 font-mona text-sm text-white transition-colors flex-1 text-center"
                    >
                      View Proposal →
                    </Link>

                    {post.status === 'open' && post.proposal_count < 100 && !post.has_submitted_proposal && (
                      <button className="px-4 py-2 rounded bg-brand-cyan hover:bg-brand-cyan/80 text-black font-lexend font-medium text-sm transition-colors shadow-glow-cyan">
                        Submit Proposal
                      </button>
                    )}
                    
                    {post.has_submitted_proposal && (
                      <div className="px-4 py-2 rounded bg-white/5 border border-white/10 font-mona text-sm text-[#A0A0A0] flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-4 h-4 text-brand-green" /> Submitted
                      </div>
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
              <FileX className="w-12 h-12 text-brand-purple opacity-70" />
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
        {filteredPosts.length > 0 && (
          <div className="mt-10 mb-10 flex justify-center">
            <button className="px-6 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 font-mona text-sm text-white transition-colors flex items-center gap-2">
              Load More <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
