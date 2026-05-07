import { getAdminSupabase } from '@/lib/admin/requireAdmin'
import { Star, Users, FolderGit2, MessagesSquare, LifeBuoy } from 'lucide-react'
import { PendingReviewsList } from '@/components/admin/PendingReviewsList'

export const revalidate = 0 // Force dynamic to keep stats fresh

// ─────────────────────────────────────────────────────────────────────────────
// Admin Dashboard (Server Component)
// ─────────────────────────────────────────────────────────────────────────────

export default async function AdminDashboard() {
  const supabase = await getAdminSupabase()

  // 1. Fetch dashboard stats
  const [
    usersResult,
    newUsersResult,
    projectsResult,
    pendingReviewsResult,
    reviewStatsResult,
    newFeedbacksResult,
  ] = await Promise.all([
    supabase.from('users').select('id', { count: 'exact', head: true }),
    supabase.from('users').select('id', { count: 'exact', head: true })
      .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
    supabase.from('projects').select('id', { count: 'exact', head: true }),
    supabase.from('platform_reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('platform_review_stats').select('*').limit(1).maybeSingle(),
    (supabase as any).from('platform_feedback').select('id', { count: 'exact', head: true }).eq('status', 'new'),
  ])

  const stats = {
    totalUsers: usersResult.count ?? 0,
    newUsersThisWeek: newUsersResult.count ?? 0,
    totalProjects: projectsResult.count ?? 0,
    pendingReviews: pendingReviewsResult.count ?? 0,
    averageRating: Number(reviewStatsResult.data?.average_rating ?? 0),
    totalReviews: Number(reviewStatsResult.data?.total_reviews ?? 0),
    newFeedbacks: newFeedbacksResult.count ?? 0,
  }

  // 2. Fetch pending reviews for the moderation queue
  const { data: pendingReviews } = await supabase
    .from('platform_reviews')
    .select(`
      *,
      users!platform_reviews_user_id_fkey (
        full_name,
        avatar_url,
        primary_domain
      )
    `)
    .eq('status', 'pending')
    .order('created_at', { ascending: true })

  // Map user data cleanly
  const mappedReviews = (pendingReviews || []).map(r => ({
    ...r,
    user: Array.isArray(r.users) ? r.users[0] : r.users || { full_name: 'Unknown', avatar_url: '', primary_domain: '' }
  }))

  return (
    <div className="flex flex-col gap-10">
      
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="font-lexend font-bold text-[32px] text-white">Admin Dashboard</h1>
        <p className="font-mona text-[#A0A0A0] text-[14px]">DEVOCEAN platform overview</p>
      </div>

      {/* STATS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {/* Card 1: Users */}
        <div className="bg-[#111] border border-white/[0.05] border-t-[#7B2FFF]/30 rounded-[20px] p-6 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#7B2FFF] opacity-5 blur-[50px] group-hover:opacity-10 transition-opacity" />
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-mona text-[14px] text-[#A0A0A0] font-medium">Total Users</h3>
            <Users className="w-5 h-5 text-[#888]" />
          </div>
          <div className="flex items-end gap-3">
            <span className="font-lexend font-bold text-[32px] text-white leading-none">{stats.totalUsers}</span>
            <span className="font-mona text-[13px] text-[#22C55E] mb-1">+{stats.newUsersThisWeek} this week</span>
          </div>
        </div>

        {/* Card 2: Pending Reviews */}
        <div className="bg-[#111] border border-white/[0.05] border-t-amber-500/30 rounded-[20px] p-6 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500 opacity-5 blur-[50px] group-hover:opacity-10 transition-opacity" />
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-mona text-[14px] text-[#A0A0A0] font-medium">Pending Reviews</h3>
            <MessagesSquare className="w-5 h-5 text-[#888]" />
          </div>
          <div className="flex items-end gap-3">
            <span className="font-lexend font-bold text-[32px] text-white leading-none">{stats.pendingReviews}</span>
            {stats.pendingReviews > 0 && (
              <span className="font-mona text-[13px] text-amber-500 mb-1">Needs action</span>
            )}
          </div>
        </div>

        {/* Card 3: Total Projects */}
        <div className="bg-[#111] border border-white/[0.05] border-t-cyan-500/30 rounded-[20px] p-6 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500 opacity-5 blur-[50px] group-hover:opacity-10 transition-opacity" />
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-mona text-[14px] text-[#A0A0A0] font-medium">Total Projects</h3>
            <FolderGit2 className="w-5 h-5 text-[#888]" />
          </div>
          <div className="flex items-end gap-3">
            <span className="font-lexend font-bold text-[32px] text-white leading-none">{stats.totalProjects}</span>
          </div>
        </div>

        {/* Card 4: Platform Rating */}
        <div className="bg-[#111] border border-white/[0.05] border-t-[#22C55E]/30 rounded-[20px] p-6 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#22C55E] opacity-5 blur-[50px] group-hover:opacity-10 transition-opacity" />
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-mona text-[14px] text-[#A0A0A0] font-medium">Overall Rating</h3>
            <Star className="w-5 h-5 text-[#888]" />
          </div>
          <div className="flex items-end gap-3">
            <span className="font-lexend font-bold text-[32px] text-white leading-none">{stats.averageRating.toFixed(1)}</span>
            <span className="font-mona text-[13px] text-[#22C55E] mb-1">from {stats.totalReviews} public reviews</span>
          </div>
        </div>

        {/* Card 5: New Feedback */}
        <div className="bg-[#111] border border-white/[0.05] border-t-rose-500/30 rounded-[20px] p-6 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500 opacity-5 blur-[50px] group-hover:opacity-10 transition-opacity" />
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-mona text-[14px] text-[#A0A0A0] font-medium">New Feedback</h3>
            <LifeBuoy className="w-5 h-5 text-[#888]" />
          </div>
          <div className="flex items-end gap-3">
            <span className="font-lexend font-bold text-[32px] text-white leading-none">{stats.newFeedbacks}</span>
            {stats.newFeedbacks > 0 && (
              <span className="font-mona text-[13px] text-rose-500 mb-1">Unread reqs</span>
            )}
          </div>
        </div>
      </div>

      {/* PENDING REVIEWS MODERATION SECTION */}
      <div className="mt-8">
        <div className="flex items-center gap-4 mb-8">
          <h2 className="font-lexend font-bold text-[20px] text-amber-500 tracking-tight">
            Reviews Awaiting Approval
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-500 text-[12px] font-mono font-bold">
            {stats.pendingReviews}
          </span>
        </div>

        <PendingReviewsList initialReviews={mappedReviews} />
      </div>

    </div>
  )
}

