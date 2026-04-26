"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { 
  ArrowLeft, BadgeCheck, Star, Calendar, DollarSign, 
  Clock, Heart, Eye, CheckCircle2, AlertCircle, Briefcase
} from "lucide-react";
import SubmitProposalModal from "@/components/client-reach/SubmitProposalModal";

// --- MOCK DATA FOR UI DEMONSTRATION ---
type PostStatus = "open" | "approved" | "expired" | "closed";
type ProposalStatus = "pending" | "approved" | "rejected";

interface HiringPostDetail {
  id: string;
  client_id: string;
  client_name: string;
  client_avatar?: string;
  client_verified: boolean;
  company_name: string;
  client_rating: number;
  client_completed_projects: number;
  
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
  expires_in_days: number;

  has_submitted_proposal: boolean;
  my_proposal_status?: ProposalStatus;
}

const MOCK_POST: HiringPostDetail = {
  id: "post-1",
  client_id: "client-1",
  client_name: "Sarah Chen",
  client_avatar: "https://i.pravatar.cc/150?u=sarah",
  client_verified: true,
  company_name: "Acme Corp",
  client_rating: 4.9,
  client_completed_projects: 12,

  title: "Senior React Native Engineer for FinTech Migration",
  short_summary: "We are migrating our legacy web app to a mobile-first experience using React Native and Expo. Looking for a senior engineer to lead the frontend architecture.",
  full_description: `We are Acme Corp, a fast-growing FinTech startup. Our current web application has served us well, but our user base is demanding a native mobile experience. We are embarking on a critical project to rebuild our core user journeys using React Native and Expo.

Responsibilities:
• Architect and build the new React Native application from the ground up.
• Integrate securely with our existing backend REST and GraphQL APIs.
• Ensure enterprise-grade security for financial data handling on the client side.
• Mentor junior developers and establish mobile engineering best practices.

Requirements:
• 5+ years of professional frontend experience, with at least 3 years dedicated to React Native.
• Deep understanding of iOS/Android native modules and bridges if needed.
• Experience with complex state management (Redux/Zustand) and offline-first architectures.
• Previous experience in FinTech or handling sensitive user data is a massive plus.

We expect this initial phase to take 3-4 months, with the possibility of extension for long-term maintenance and new feature development.`,
  
  required_skills: ["React Native", "TypeScript", "Redux", "Expo", "iOS", "Android", "GraphQL", "Security"],
  
  budget_type: "hourly",
  budget_range: "$80 - $120/hr",
  deadline: "Dec 15, 2026",
  
  status: "open",
  proposal_count: 85,
  like_count: 42,
  view_count: 890,
  is_liked_by_me: false,
  created_at: "2 days ago",
  expires_in_days: 14,

  has_submitted_proposal: false,
};

export default function ClientReachDetailPage() {
  const router = useRouter();
  const params = useParams();
  const [post, setPost] = useState<HiringPostDetail>(MOCK_POST);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);

  const toggleLike = () => {
    setPost(prev => ({
      ...prev,
      is_liked_by_me: !prev.is_liked_by_me,
      like_count: prev.is_liked_by_me ? prev.like_count - 1 : prev.like_count + 1
    }));
  };

  const calculateProgressColor = (count: number) => {
    if (count < 50) return "bg-brand-green";
    if (count < 90) return "bg-brand-amber";
    return "bg-brand-red";
  };

  return (
    <div className="min-h-screen bg-black text-white pb-24">
      {/* ═══ STICKY HEADER ═══ */}
      <div className="sticky top-0 z-40 h-[48px] bg-[#0A0A0A]/90 backdrop-blur-md border-b border-white/10 flex items-center px-4 sm:px-6 lg:px-8">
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
            
            {/* Client Info Strip */}
            <div className="bg-shiny-card border border-white/10 rounded-[16px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-brand-purple/20 flex items-center justify-center">
                    {post.client_avatar ? (
                      <img src={post.client_avatar} alt={post.client_name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-brand-purple font-lexend font-bold text-xl">{post.client_name.charAt(0)}</span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-lexend font-bold text-[16px] text-white">{post.client_name}</h3>
                    {post.client_verified && <BadgeCheck className="w-4 h-4 text-brand-electricBlue fill-brand-electricBlue/20" />}
                  </div>
                  <div className="font-mona text-[13px] text-[#A0A0A0] mb-1">
                    {post.company_name}
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] text-[#A0A0A0]">
                    <div className="flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-brand-amber text-brand-amber" />
                      <span className="text-white">{post.client_rating}</span> rating
                    </div>
                    <span>•</span>
                    <div>
                      <span className="text-white">{post.client_completed_projects}</span> projects completed
                    </div>
                  </div>
                </div>
              </div>
              <Link 
                href={`/profile/client/${post.client_id}`}
                className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 font-mona text-sm text-white text-center transition-colors shrink-0"
              >
                View Profile
              </Link>
            </div>

            {/* Post Header */}
            <div>
              <h1 className="font-lexend font-bold text-[20px] md:text-[32px] text-white leading-tight mb-4">
                {post.title}
              </h1>
              <p className="font-mona text-[16px] text-[#C0C0C0] leading-relaxed">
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
                  <div className="font-mono text-[10px] text-[#A0A0A0] uppercase mb-0.5">Budget ({post.budget_type})</div>
                  <div className="font-lexend font-medium text-[15px] text-white">{post.budget_range}</div>
                </div>
              </div>
              <div className="bg-shiny-card border border-white/10 rounded-xl p-4 flex items-start gap-3">
                <div className="p-2 rounded-lg bg-brand-electricBlue/10 text-brand-electricBlue shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-mono text-[10px] text-[#A0A0A0] uppercase mb-0.5">Deadline</div>
                  <div className="font-lexend font-medium text-[15px] text-white">{post.deadline}</div>
                </div>
              </div>
              <div className="bg-shiny-card border border-white/10 rounded-xl p-4 flex items-start gap-3 col-span-2 md:col-span-1">
                <div className="p-2 rounded-lg bg-brand-purple/10 text-brand-purple shrink-0">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-mono text-[10px] text-[#A0A0A0] uppercase mb-0.5">Project Type</div>
                  <div className="font-lexend font-medium text-[15px] text-white capitalize">{post.budget_type === 'hourly' ? 'Ongoing / Hourly' : 'Fixed Scope'}</div>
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
                <h3 className="font-lexend font-bold text-[18px] text-white mb-4 flex items-center">
                  <div className="w-1 h-5 bg-brand-purple rounded-full mr-3" />
                  Project Details
                </h3>
                <div className="font-mona text-[15px] text-[#C0C0C0] leading-[1.8] whitespace-pre-wrap">
                  {post.full_description}
                </div>
              </div>
            )}

          </div>

          {/* ═══ RIGHT COLUMN (40%) ═══ */}
          <div className="w-full lg:w-[40%] flex flex-col gap-6">
            
            {/* Submit Proposal Card */}
            {post.status === 'open' && post.proposal_count < 100 && !post.has_submitted_proposal ? (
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
            ) : post.has_submitted_proposal ? (
              <div className="bg-shiny-card border border-brand-green/30 rounded-[16px] p-6 text-center">
                <div className="w-12 h-12 rounded-full bg-brand-green/20 mx-auto flex items-center justify-center mb-4">
                  <CheckCircle2 className="w-6 h-6 text-brand-green" />
                </div>
                <h3 className="font-lexend font-bold text-[18px] text-white mb-2">Proposal Submitted</h3>
                <p className="font-mona text-[14px] text-[#A0A0A0] mb-6">
                  You have already applied to this project. The client is currently reviewing applications.
                </p>
                <div className="inline-flex items-center px-3 py-1 rounded-full bg-white/5 border border-white/10 font-mono text-[12px] text-white mb-6 uppercase">
                  Status: <span className="text-brand-electricBlue ml-1 font-bold">{post.my_proposal_status || 'Pending'}</span>
                </div>
                <button className="w-full h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-mona text-white transition-colors">
                  View My Proposal
                </button>
              </div>
            ) : null}

            {/* Proposal Progress Card */}
            <div className="bg-shiny-card border border-white/10 rounded-[16px] p-6">
              <h4 className="font-lexend font-medium text-[14px] text-white mb-4 uppercase tracking-wider">Proposal Limits</h4>
              
              <div className="flex items-end justify-between mb-2">
                <div className="font-lexend font-bold text-2xl text-white">
                  {post.proposal_count} <span className="text-[14px] text-[#A0A0A0] font-mona font-normal">/ 100 max</span>
                </div>
                <div className="font-mono text-[11px] text-[#A0A0A0]">Submitted</div>
              </div>
              
              <div className="w-full h-2.5 bg-white/5 rounded-full overflow-hidden mb-3 border border-white/5">
                <div 
                  className={`h-full transition-all duration-1000 ${calculateProgressColor(post.proposal_count)}`}
                  style={{ width: `${Math.min((post.proposal_count / 100) * 100, 100)}%` }}
                />
              </div>

              {post.proposal_count >= 100 ? (
                <div className="flex items-start gap-2 text-brand-red mt-4 bg-brand-red/10 p-3 rounded-lg border border-brand-red/20">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="font-mona text-[12px]">This post has reached its maximum proposal limit and is no longer accepting new applications.</p>
                </div>
              ) : (
                <p className="font-mono text-[11px] text-[#555555]">
                  Clients can only receive up to 100 proposals per post to ensure high-quality review.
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
                    <Calendar className="w-4 h-4" /> Expires in
                  </div>
                  <div className={`font-mono text-[13px] font-bold ${post.expires_in_days <= 3 ? 'text-brand-amber' : 'text-brand-green'}`}>
                    {post.expires_in_days} days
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
  );
}
