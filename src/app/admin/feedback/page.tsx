import React from 'react'
import { getAdminSupabase } from '@/lib/admin/requireAdmin'
import { LifeBuoy } from 'lucide-react'
import { AdminFeedbackList } from '@/components/admin/AdminFeedbackList'

export default async function AdminFeedbackPage() {
  const supabase = await getAdminSupabase()

  const { data: feedbacks, error } = await (supabase as any)
    .from('platform_feedback')
    .select(`
      *,
      users!platform_feedback_user_id_fkey (
        full_name,
        avatar_url,
        primary_domain
      )
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching feedback:', error)
  }

  const mappedFeedbacks = (feedbacks || []).map((f: any) => ({
    ...f,
    user: Array.isArray(f.users) ? f.users[0] : f.users || { full_name: 'Unknown', avatar_url: '', primary_domain: '' }
  }))

  return (
    <div className="flex flex-col gap-10 max-w-[1000px]">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-cyan/10 border border-brand-cyan/20 flex items-center justify-center">
            <LifeBuoy className="w-5 h-5 text-brand-cyan" />
          </div>
          <h1 className="font-lexend font-bold text-[32px] text-white tracking-tight">User Feedback</h1>
        </div>
        <p className="font-mona text-[#A0A0A0] text-[15px] ml-13">
          Monitor bug reports and general feedback submitted by DEVOCEAN users.
        </p>
      </div>

      <AdminFeedbackList initialData={mappedFeedbacks} />
    </div>
  )
}

