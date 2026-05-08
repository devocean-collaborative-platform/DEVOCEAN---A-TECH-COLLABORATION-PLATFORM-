'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Plus, Search, Users, Star, MessageSquare, 
  TrendingUp, Activity, ShieldCheck, ArrowRight,
  Zap, Briefcase, Clock, CheckCircle2, ChevronRight
} from 'lucide-react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { SmokyBackground } from '@/components/ui/SmokyBackground'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { LaserFlow } from '@/components/ui/LaserFlow'
import { cn } from '@/lib/utils/cn'
import { formatDistanceToNow } from 'date-fns'

interface ClientHomeDashboardProps {
  profile: any
}

export default function ClientHomeDashboard({ profile }: ClientHomeDashboardProps) {
  const [posts, setPosts] = useState<any[]>([])
  const [reviews, setReviews] = useState<any[]>([])
  const [stats, setStats] = useState({
    activeWorkspaces: 0,
    totalProposals: 0,
    avgRating: profile.overall_rating || 0,
    reviewCount: profile.review_count || 0
  })
  const [loading, setLoading] = useState(true)

  const supabase = createClient()

  useEffect(() => {
    async function fetchData() {
      try {
        const [postsRes, reviewsRes, wsRes] = await Promise.all([
          supabase
            .from('hiring_posts')
            .select('*, developer_proposals(id)')
            .eq('client_id', profile.id)
            .order('created_at', { ascending: false })
            .limit(3),
          supabase
            .from('collaboration_reviews')
            .select('*, reviewer:users(full_name, avatar_url, primary_domain)')
            .eq('reviewed_id', profile.id)
            .order('created_at', { ascending: false })
            .limit(4),
          supabase
            .from('workspace_members')
            .select('id', { count: 'exact' })
            .eq('user_id', profile.id)
            .eq('role', 'owner')
            .eq('status', 'active')
        ])

        if (postsRes.data) {
          setPosts(postsRes.data)
          const totalProposals = (postsRes.data as any[]).reduce((acc, p) => acc + (p.developer_proposals?.length || 0), 0)
          setStats(prev => ({ ...prev, totalProposals }))
        }
        if (reviewsRes.data) setReviews(reviewsRes.data)
        if (wsRes.count !== null) setStats(prev => ({ ...prev, activeWorkspaces: wsRes.count || 0 }))

      } catch (error) {
        console.error('Error fetching client dashboard data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [profile.id])

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  }

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: { y: 0, opacity: 1 }
  }

  return (
    <div className="relative min-h-screen bg-[#050505] text-white selection:bg-brand-cyan/30">
      <SmokyBackground />
      
      {/* Dynamic Background Effects */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 right-0 w-[800px] h-[600px] bg-brand-cyan/10 blur-[150px] rounded-full translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[400px] bg-brand-purple/10 blur-[120px] rounded-full -translate-x-1/2 translate-y-1/2" />
        
        <div className="absolute inset-0 opacity-20">
          <LaserFlow 
            color="#FFB000" // Amber/Gold for Client Premium feel
            fogIntensity={1.5}
            flowSpeed={0.5}
          />
        </div>
      </div>

      <div className="relative z-10 container mx-auto px-4 pt-32 pb-20">
        {/* Header Section */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12"
        >
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="px-3 py-1 rounded-full bg-brand-cyan/10 border border-brand-cyan/20 text-brand-cyan text-[10px] font-black uppercase tracking-widest">
                Client Dashboard
              </span>
              <div className="flex items-center gap-1.5 text-amber-400">
                <Star className="w-3.5 h-3.5 fill-current" />
                <span className="text-xs font-bold">{stats.avgRating.toFixed(1)} Rating</span>
              </div>
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white uppercase">
              Welcome back, <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-white/40">{profile.full_name.split(' ')[0]}</span>
            </h1>
            <p className="text-white/40 mt-2 font-medium max-w-xl">
              Manage your technical workforce, review proposals, and coordinate your active team workspaces from a single premium command center.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <Link href="/client-portal">
              <ShinyButton variant="primary" className="h-12 px-8 !text-[11px] font-black uppercase tracking-widest shadow-[0_0_30px_rgba(0,200,255,0.2)]">
                <Plus className="w-4 h-4 mr-2" />
                Post New Requirement
              </ShinyButton>
            </Link>
          </div>
        </motion.div>

        {/* Stats Grid */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16"
        >
          {[
            { label: 'Active Posts', value: posts.length, icon: Briefcase, color: 'text-brand-cyan', bg: 'bg-brand-cyan/5' },
            { label: 'Proposals Recv', value: stats.totalProposals, icon: MessageSquare, color: 'text-brand-purple', bg: 'bg-brand-purple/5' },
            { label: 'Managed Teams', value: stats.activeWorkspaces, icon: Users, color: 'text-green-400', bg: 'bg-green-400/5' },
            { label: 'Global Rank', value: '#128', icon: TrendingUp, color: 'text-amber-400', bg: 'bg-amber-400/5' },
          ].map((stat, i) => (
            <motion.div 
              key={i}
              variants={itemVariants}
              className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 backdrop-blur-sm group hover:bg-white/[0.04] transition-all duration-300"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={cn("p-2.5 rounded-xl", stat.bg)}>
                  <stat.icon className={cn("w-5 h-5", stat.color)} />
                </div>
                <div className="text-[10px] font-black text-white/20 uppercase tracking-widest">Live Updates</div>
              </div>
              <div className="text-3xl font-black text-white mb-1">{stat.value}</div>
              <div className="text-xs font-medium text-white/40 uppercase tracking-widest">{stat.label}</div>
            </motion.div>
          ))}
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Main Content Area (2/3) */}
          <div className="lg:col-span-2 space-y-12">
            {/* Active Hiring Posts */}
            <section>
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-brand-cyan rounded-full" />
                  <h2 className="text-xl font-black uppercase tracking-wider">Active Opportunities</h2>
                </div>
                <Link href="/client-portal" className="text-[10px] font-black text-brand-cyan uppercase tracking-widest hover:underline flex items-center gap-1">
                  View All <ChevronRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {posts.length > 0 ? (
                  posts.map((post) => (
                    <Link key={post.id} href={`/client-reach/${post.id}`}>
                      <div className="group p-6 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-brand-cyan/30 hover:bg-white/[0.05] transition-all duration-300 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-2">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-bold text-white group-hover:text-brand-cyan transition-colors">{post.title}</span>
                            <span className={cn(
                              "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter",
                              post.status === 'open' ? "bg-green-500/10 text-green-400" : "bg-white/5 text-white/40"
                            )}>
                              {post.status}
                            </span>
                          </div>
                          <p className="text-xs text-white/40 line-clamp-1 max-w-md">{post.short_summary}</p>
                          <div className="flex items-center gap-4 text-[10px] font-medium text-white/20">
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDistanceToNow(new Date(post.created_at))} ago
                            </div>
                            <div className="flex items-center gap-1">
                              <MessageSquare className="w-3 h-3" />
                              {post.developer_proposals?.length || 0} Proposals Received
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right hidden md:block">
                            <div className="text-xs font-black text-white">{post.budget_currency} {post.budget_min?.toLocaleString()} - {post.budget_max?.toLocaleString()}</div>
                            <div className="text-[9px] font-medium text-white/20 uppercase tracking-widest">{post.budget_type} Budget</div>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center group-hover:bg-brand-cyan group-hover:text-black transition-all">
                            <ArrowRight className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))
                ) : (
                  <div className="p-12 rounded-3xl border border-dashed border-white/10 flex flex-col items-center justify-center text-center">
                    <div className="w-16 h-16 rounded-2xl bg-white/[0.02] flex items-center justify-center mb-6">
                      <Briefcase className="w-8 h-8 text-white/10" />
                    </div>
                    <h3 className="text-lg font-bold text-white/60 mb-2">No active posts yet</h3>
                    <p className="text-sm text-white/20 max-w-xs mb-8">Ready to scale your team? Post your first requirement and get proposals from top talent.</p>
                    <Link href="/client-portal">
                      <ShinyButton variant="default" className="h-11 px-8 !text-[10px] font-black uppercase tracking-widest border border-white/10">
                        Create Hiring Post
                      </ShinyButton>
                    </Link>
                  </div>
                )}
              </div>
            </section>

            {/* Quick Access Grid */}
            <section>
              <div className="flex items-center gap-3 mb-8">
                <div className="w-1.5 h-6 bg-brand-purple rounded-full" />
                <h2 className="text-xl font-black uppercase tracking-wider">Control Center</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Link href="/professions">
                  <div className="p-8 rounded-3xl bg-gradient-to-br from-brand-cyan/10 to-transparent border border-brand-cyan/20 group hover:border-brand-cyan/50 transition-all duration-500 overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-brand-cyan/20 blur-[60px] group-hover:bg-brand-cyan/40 transition-colors" />
                    <Search className="w-8 h-8 text-brand-cyan mb-6 group-hover:scale-110 transition-transform" />
                    <h3 className="text-xl font-black text-white uppercase mb-2">Browse Talent</h3>
                    <p className="text-xs text-white/40 leading-relaxed max-w-[200px]">Search through thousands of verified developers across 27 specialized domains.</p>
                    <div className="mt-8 flex items-center gap-2 text-[10px] font-black text-brand-cyan uppercase tracking-widest">
                      Explore Network <ArrowRight className="w-3 h-3" />
                    </div>
                  </div>
                </Link>
                <Link href="/active-team">
                  <div className="p-8 rounded-3xl bg-gradient-to-br from-brand-purple/10 to-transparent border border-brand-purple/20 group hover:border-brand-purple/50 transition-all duration-500 overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-brand-purple/20 blur-[60px] group-hover:bg-brand-purple/40 transition-colors" />
                    <Users className="w-8 h-8 text-brand-purple mb-6 group-hover:scale-110 transition-transform" />
                    <h3 className="text-xl font-black text-white uppercase mb-2">Manage Workspaces</h3>
                    <p className="text-xs text-white/40 leading-relaxed max-w-[200px]">Coordinate with your active teams, track milestones, and manage deliverables.</p>
                    <div className="mt-8 flex items-center gap-2 text-[10px] font-black text-brand-purple uppercase tracking-widest">
                      Enter Dashboard <ArrowRight className="w-3 h-3" />
                    </div>
                  </div>
                </Link>
              </div>
            </section>
          </div>

          {/* Sidebar Area (1/3) */}
          <div className="space-y-12">
            {/* Developer Reviews Section */}
            <section>
              <div className="flex items-center gap-3 mb-8">
                <div className="w-1.5 h-6 bg-amber-400 rounded-full" />
                <h2 className="text-xl font-black uppercase tracking-wider">Peer Reputation</h2>
              </div>

              <div className="space-y-4">
                {reviews.length > 0 ? (
                  reviews.map((review) => (
                    <div key={review.id} className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/10 bg-white/5 relative">
                            {review.reviewer?.avatar_url ? (
                              <img src={review.reviewer.avatar_url} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs font-black text-white/20 uppercase">
                                {review.reviewer?.full_name?.charAt(0)}
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-white">{review.reviewer?.full_name}</div>
                            <div className="text-[9px] text-white/20 uppercase font-black tracking-widest">{review.reviewer?.primary_domain}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 text-amber-400">
                          <Star className="w-3 h-3 fill-current" />
                          <span className="text-[10px] font-black">{review.overall_rating}</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-white/60 leading-relaxed italic">"{review.comment}"</p>
                      <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                        <CheckCircle2 className="w-3 h-3 text-green-400/60" />
                        <span className="text-[9px] font-medium text-white/20 uppercase tracking-widest">Verified Engagement</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-10 rounded-2xl bg-white/[0.02] border border-dashed border-white/10 text-center">
                    <Star className="w-8 h-8 text-white/5 mx-auto mb-4" />
                    <p className="text-[10px] font-black text-white/20 uppercase tracking-widest">No reviews yet</p>
                  </div>
                )}
                
                {reviews.length > 0 && (
                  <button className="w-full py-4 rounded-xl bg-white/[0.03] border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white hover:bg-white/[0.05] transition-all">
                    View All Reviews
                  </button>
                )}
              </div>
            </section>

            {/* Platform Insights */}
            <section className="p-6 rounded-3xl bg-white/[0.02] border border-white/5 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4">
                <Zap className="w-5 h-5 text-brand-cyan opacity-20 group-hover:opacity-100 transition-opacity" />
              </div>
              <h3 className="text-sm font-black uppercase tracking-wider mb-4">DEVOCEAN Insight</h3>
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-brand-cyan/5 border border-brand-cyan/10">
                  <div className="text-[10px] font-black text-brand-cyan uppercase tracking-widest mb-1">Trending Skill</div>
                  <div className="text-lg font-black text-white uppercase">Rust Devs</div>
                  <div className="text-[9px] text-white/40 mt-1">High demand for blockchain projects this week.</div>
                </div>
                <div className="p-4 rounded-xl bg-brand-purple/5 border border-brand-purple/10">
                  <div className="text-[10px] font-black text-brand-purple uppercase tracking-widest mb-1">Network Activity</div>
                  <div className="text-lg font-black text-white uppercase">+24% Increase</div>
                  <div className="text-[9px] text-white/40 mt-1">More developers are active in the 'Fintech' domain.</div>
                </div>
              </div>
            </section>

            {/* Quick Actions Card */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-brand-cyan/5 to-transparent border border-white/5">
              <Activity className="w-8 h-8 text-brand-cyan mb-4 opacity-60" />
              <h3 className="text-sm font-black text-white uppercase mb-2">Quick Actions</h3>
              <div className="space-y-2 mt-4">
                <Link href="/client-portal" className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] transition-all">
                  <Plus className="w-3.5 h-3.5 text-brand-cyan" />
                  <span className="text-[10px] font-black text-white/60 uppercase tracking-widest">New Hiring Post</span>
                </Link>
                <Link href="/professions" className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] transition-all">
                  <Search className="w-3.5 h-3.5 text-brand-purple" />
                  <span className="text-[10px] font-black text-white/60 uppercase tracking-widest">Find Developers</span>
                </Link>
                <Link href="/settings/client" className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] transition-all">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[10px] font-black text-white/60 uppercase tracking-widest">Account Settings</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
