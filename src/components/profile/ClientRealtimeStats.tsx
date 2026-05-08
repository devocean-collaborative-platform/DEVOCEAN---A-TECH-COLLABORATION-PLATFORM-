'use client'

import React, { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Star, Briefcase, Clock, ChevronRight } from 'lucide-react'
import Link from 'next/link'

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
  role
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
        supabase.from('workspaces')
          .select('*', { count: 'exact', head: true })
          .or(`id.in.(${wsIds.length > 0 ? wsIds.join(',') : 'none'}),created_by.eq.${userId}`)
          .in('workspace_status', ['completed', 'Completed', 'complete'])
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8 mt-6 md:mt-8">
        {/* ═══ SECTION 5: COMPLETED PROJECTS ═══ */}
        <div className="w-full group/projects">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-lexend font-bold text-[20px] text-white flex items-center gap-2">
              Completed Projects
              <span className="w-8 h-[2px] bg-gradient-to-r from-brand-purple to-transparent rounded-full ml-1" />
            </h2>
          </div>
          
          <div className="relative rounded-2xl overflow-hidden p-[1.5px] transition-all duration-500 hover:shadow-[0_0_40px_rgba(163,82,255,0.2)]">
            {/* Dynamic Border Glow - Intense & Animated */}
            <div className="absolute inset-0 bg-[conic-gradient(from_0deg,transparent,rgba(163,82,255,0.8),transparent,rgba(0,243,255,0.8),transparent)] animate-[spin_4s_linear_infinite] opacity-30 group-hover/projects:opacity-100 transition-opacity duration-700" />
            <div className="absolute inset-0 bg-gradient-to-br from-brand-purple/40 via-transparent to-brand-cyan/40 group-hover/projects:animate-pulse" />
            
            <div className="relative bg-[#080808] rounded-[15px] p-4 md:p-6 space-y-3 border border-white/5">
              {completedProjects.length > 0 ? (
                completedProjects.map((proj: any) => (
                  <div key={proj.id} className="group/item rounded-xl p-4 bg-white/5 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all hover:bg-white/[0.08] hover:border-white/10 shadow-sm">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-brand-purple/10 border border-brand-purple/20 overflow-hidden flex-shrink-0">
                        {proj.developer_avatar ? (
                          <img src={proj.developer_avatar} alt={proj.developer_name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-brand-purple text-xs font-bold">
                            {proj.developer_name.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div>
                        <h4 className="font-lexend font-bold text-[14px] text-white group-hover/item:text-brand-cyan transition-colors">{proj.title}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="font-mona text-[12px] text-[#A0A0A0]">with {proj.developer_name}</span>
                          <span className="w-1 h-1 rounded-full bg-[#333]" />
                          <span className="font-mona text-[12px] text-[#555] flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> {proj.completed_at}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex gap-0.5 items-center">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star 
                            key={star} 
                            className={`w-3.5 h-3.5 ${star <= proj.rating ? 'text-brand-amber fill-brand-amber' : 'text-white/10'}`} 
                          />
                        ))}
                      </div>
                      {proj.team && proj.team.length > 1 && (
                        <div className="flex -space-x-2">
                          {proj.team.slice(0, 3).map((m: any, i: number) => (
                            <div key={i} className="w-5 h-5 rounded-full border border-black bg-surface-dark overflow-hidden" title={m.name}>
                              {m.avatar ? <img src={m.avatar} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center bg-brand-cyan/20 text-[8px] text-brand-cyan font-bold">{m.name?.charAt(0)}</div>}
                            </div>
                          ))}
                          {proj.team.length > 3 && (
                            <div className="w-5 h-5 rounded-full border border-black bg-[#222] flex items-center justify-center text-[7px] font-bold text-[#A0A0A0]">
                              +{proj.team.length - 3}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-xl p-10 bg-white/[0.02] border border-dashed border-white/10 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-4">
                    <Briefcase className="w-6 h-6 text-[#444]" />
                  </div>
                  <p className="font-mona text-sm text-[#555555]">No completed projects yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ═══ SECTION 6: DEVELOPER REVIEWS ═══ */}
        <div className="w-full">
          <h2 className="font-lexend font-bold text-[20px] text-white mb-4">Developer Reviews</h2>
          <div className="space-y-4">
            {reviews.length > 0 ? (
              reviews.map((review: any) => (
                <div key={review.id} className="rounded-xl p-5 bg-[#111] border border-white/10 shadow-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-white/5 overflow-hidden flex-shrink-0 border border-white/10">
                        {review.avatar ? (
                          <img src={review.avatar} alt={review.author} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-bold bg-brand-purple/20 text-brand-purple">
                            {review.author.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="font-lexend font-bold text-[14px] text-white">{review.author}</div>
                        <div className="font-mona text-[11px] text-[#555555]">{review.date}</div>
                      </div>
                    </div>
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star 
                          key={star} 
                          className={`w-3.5 h-3.5 ${star <= Math.round(review.rating) ? 'text-brand-amber fill-brand-amber drop-shadow-[0_0_5px_rgba(251,191,36,0.5)]' : 'text-white/20'}`} 
                        />
                      ))}
                    </div>
                  </div>
                  <p className="font-mona text-[13px] text-[#C0C0C0] leading-relaxed mb-4 italic">
                    "{review.text}"
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-2 pt-3 border-t border-white/5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mona text-[11px] text-[#A0A0A0]">Communication</span>
                      <div className="flex gap-0.5 items-center">
                         <Star className="w-2.5 h-2.5 text-brand-amber fill-brand-amber" />
                         <span className="font-mono text-[10px] text-white">{review.metrics.communication}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mona text-[11px] text-[#A0A0A0]">Reliability</span>
                      <div className="flex gap-0.5 items-center">
                         <Star className="w-2.5 h-2.5 text-brand-amber fill-brand-amber" />
                         <span className="font-mono text-[10px] text-white">{review.metrics.reliability}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mona text-[11px] text-[#A0A0A0]">Teamwork</span>
                      <div className="flex gap-0.5 items-center">
                         <Star className="w-2.5 h-2.5 text-brand-amber fill-brand-amber" />
                         <span className="font-mono text-[10px] text-white">{review.metrics.teamwork}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mona text-[11px] text-[#A0A0A0]">Transparency</span>
                      <div className="flex gap-0.5 items-center">
                         <Star className="w-2.5 h-2.5 text-brand-amber fill-brand-amber" />
                         <span className="font-mono text-[10px] text-white">{review.metrics.transparency}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl p-6 bg-[#111] border border-white/10 text-center shadow-lg">
                <p className="font-mona text-sm text-[#555555]">No reviews received yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
