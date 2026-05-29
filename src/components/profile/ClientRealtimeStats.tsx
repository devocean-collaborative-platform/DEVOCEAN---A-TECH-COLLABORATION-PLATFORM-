'use client'

import React, { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Star, Briefcase, Clock, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import ReviewsSection from './ReviewsSection'

interface ClientRealtimeStatsProps {
  userId: string
  initialTotalPosts: number
  initialTotalApproved: number
  initialTotalCompleted: number
  initialAvgRating: number
  initialReviews: any[]
  initialActivePosts: any[]
  initialCompletedProjects: any[]
  role: string
  fullName: string
}

export function ClientRealtimeStats({
  userId,
  initialTotalPosts,
  initialTotalApproved,
  initialTotalCompleted,
  initialAvgRating,
  initialReviews,
  initialActivePosts,
  initialCompletedProjects,
  role,
  fullName
}: ClientRealtimeStatsProps) {
  const [totalPosts, setTotalPosts] = useState(initialTotalPosts)
  const [totalApproved, setTotalApproved] = useState(initialTotalApproved)
  const [totalCompleted, setTotalCompleted] = useState(initialTotalCompleted)
  const [avgRating, setAvgRating] = useState(initialAvgRating)
  const [reviews, setReviews] = useState(initialReviews)
  const [activePosts, setActivePosts] = useState(initialActivePosts)
  const [completedProjects, setCompletedProjects] = useState(initialCompletedProjects)
  
  const supabase = createClient()

  useEffect(() => {
    const refreshStats = async () => {
      // 1. Fetch counts (these are public/RLS-accessible)
      const { data: memberships } = await supabase
        .from('workspace_members')
        .select('workspace_id')
        .eq('user_id', userId)
        .in('role', ['owner', 'admin'])

      const wsIds = ((memberships as any) || []).map((m: any) => m.workspace_id)

      const [
        { count: postsCount },
        { count: approvedCount },
        { count: completedCount }
      ] = await Promise.all([
        supabase.from('hiring_posts').select('*', { count: 'exact', head: true }).eq('client_id', userId),
        supabase.from('hiring_posts').select('*', { count: 'exact', head: true }).eq('client_id', userId).not('approved_developer_id', 'is', null),
        (() => {
          const base = supabase.from('workspaces').select('*', { count: 'exact', head: true }).in('workspace_status', ['completed', 'Completed', 'complete'])
          return wsIds.length > 0
            ? base.or(`id.in.(${wsIds.join(',')}),created_by.eq.${userId}`)
            : base.eq('created_by', userId)
        })()
      ])

      if (postsCount !== null) setTotalPosts(postsCount)
      if (approvedCount !== null) setTotalApproved(approvedCount)
      if (completedCount !== null) setTotalCompleted(completedCount)

      // 2. Fetch reviews via SERVER API (uses adminClient → bypasses RLS on users table)
      //    This is the ONLY way to reliably resolve reviewer names without hitting RLS blocks.
      try {
        const reviewsRes = await fetch(`/api/users/${userId}/reviews`, { cache: 'no-store' })
        if (reviewsRes.ok) {
          const { reviews: serverReviews, avgRating: serverAvg } = await reviewsRes.json()
          if (Array.isArray(serverReviews)) {
            setReviews(serverReviews)
            if (typeof serverAvg === 'number') setAvgRating(serverAvg)
          }
        }
      } catch (_) {
        // keep initialReviews (server-rendered) if refresh fails
      }

      // 3. Fetch Active Posts (hiring_posts RLS allows SELECT for relevant rows)
      const { data: activePostsData } = await supabase
        .from('hiring_posts')
        .select('*')
        .eq('client_id', userId)
        .eq('status', 'open')
        .order('created_at', { ascending: false })
        .limit(3)

      if (activePostsData) {
        setActivePosts((activePostsData as any[]).map(post => ({
          id: post.id,
          title: post.title,
          summary: post.short_summary,
          skills: post.required_skills || [],
          budget: post.budget_max ? `${post.budget_currency} ${post.budget_min}-${post.budget_max}` : (post.budget_type || "Negotiable"),
          posted_at: new Date(post.created_at).toLocaleDateString()
        })))
      }

      // 4. Fetch Completed Projects via server API (uses adminClient → bypasses RLS)
      try {
        const res = await fetch(`/api/users/${userId}/completed-projects`, { cache: 'no-store' })
        if (res.ok) {
          const { projects } = await res.json()
          if (Array.isArray(projects)) {
            setCompletedProjects(projects)
            if ((completedCount === 0 || completedCount === null) && projects.length > 0) {
              setTotalCompleted(projects.length)
            }
          }
        }
      } catch (_) {
        // keep initialCompletedProjects if refresh fails
      }
    }

    refreshStats()

    const channel = supabase
      .channel(`client-stats-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collaboration_reviews', filter: `reviewed_id=eq.${userId}` }, refreshStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'workspaces', filter: `created_by=eq.${userId}` }, refreshStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hiring_posts', filter: `client_id=eq.${userId}` }, refreshStats)
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  return (
    <>
      {/* ═══ SECTION 3: HIRING PERFORMANCE ═══ */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 bg-[#111] border border-white/10 shadow-lg flex flex-col justify-center">
          <div className="font-lexend font-bold text-[30px] md:text-[36px] text-brand-cyan leading-none mb-1">
            {totalPosts}
          </div>
          <div className="font-mona text-[13px] text-[#A0A0A0]">Total Posts</div>
        </div>
        <div className="rounded-xl p-5 bg-[#111] border border-white/10 shadow-lg flex flex-col justify-center">
          <div className="font-lexend font-bold text-[30px] md:text-[36px] text-brand-green leading-none mb-1">
            {totalApproved}
          </div>
          <div className="font-mona text-[13px] text-[#A0A0A0]">Approved Projects</div>
        </div>
        <div className="rounded-xl p-5 bg-[#111] border border-white/10 shadow-lg flex flex-col justify-center">
          <div className="font-lexend font-bold text-[30px] md:text-[36px] text-brand-purple leading-none mb-1">
            {totalCompleted}
          </div>
          <div className="font-mona text-[13px] text-[#A0A0A0]">Completed Projects</div>
        </div>
        <div className="rounded-xl p-5 bg-[#111] border border-white/10 shadow-lg flex flex-col justify-center">
          <div className="flex items-end gap-1 mb-1">
            <div className="font-lexend font-bold text-[30px] md:text-[36px] text-brand-amber leading-none">
              {Number(avgRating).toFixed(1)}
            </div>
            <div className="font-lexend font-bold text-lg text-brand-amber/50 leading-none pb-1">
              / 5
            </div>
          </div>
          <div className="flex gap-1 mb-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star 
                key={star} 
                className={`w-3.5 h-3.5 ${star <= Math.round(avgRating) ? 'text-brand-amber fill-brand-amber drop-shadow-[0_0_5px_rgba(251,191,36,0.5)]' : 'text-white/20'}`} 
              />
            ))}
          </div>
          <div className="font-mona text-[13px] text-[#A0A0A0]">Avg Dev Rating</div>
        </div>
      </div>

      {/* ═══ SECTION 4: ACTIVE HIRING ═══ */}
      <div className="w-full mt-6 md:mt-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h2 className="font-lexend font-bold text-[20px] text-white">Active Hiring</h2>
            <span className="px-2 py-0.5 rounded-full bg-brand-amber/20 text-brand-amber font-mono text-[10px] uppercase font-bold tracking-wider">
              {activePosts.length} Open
            </span>
          </div>
          {activePosts.length > 3 && (
            <button className="text-brand-cyan font-mona text-sm hover:underline flex items-center gap-1">
              View All <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {activePosts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activePosts.slice(0, 3).map((post: any) => (
              <div key={post.id} className="rounded-xl p-5 bg-[#111] border border-brand-purple/20 shadow-lg flex flex-col hover:border-brand-purple/50 transition-colors">
                <h3 className="font-lexend font-bold text-[15px] text-white mb-2 line-clamp-1">{post.title}</h3>
                <p className="font-mona text-[13px] text-[#A0A0A0] line-clamp-1 mb-4">{post.summary}</p>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {post.skills.map((skill: string) => (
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
                      className="px-3 py-1.5 rounded bg-brand-purple hover:bg-brand-purple/80 text-white font-mona text-xs font-medium transition-colors shadow-[0_0_15px_rgba(163,82,255,0.4)]"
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
          <div className="rounded-xl p-8 bg-[#111] border border-white/10 flex flex-col items-center justify-center text-center">
            <Briefcase className="w-8 h-8 text-[#555555] mb-3" />
            <p className="font-mona text-[#555555]">No active hiring posts at the moment.</p>
          </div>
        )}
      </div>

      <div className="mt-6 md:mt-8">
        {/* ═══ SECTION 6: CLIENT REVIEWS ═══ */}
        <div className="w-full">
          <ReviewsSection 
            reviews={reviews}
            profile={{
              overall_rating: avgRating,
              review_count: reviews.length,
              user_role: 'client',
              full_name: fullName
            }}
            currentUserId={userId}
            isCompact={false}
          />
        </div>
      </div>
    </>
  )
}
