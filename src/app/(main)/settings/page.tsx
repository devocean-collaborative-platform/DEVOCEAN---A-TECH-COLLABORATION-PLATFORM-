import { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import SettingsClient from '@/components/settings/SettingsClient'
import { Suspense } from 'react'
import { Skeleton } from '@/components/ui/Skeleton'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

export const metadata: Metadata = {
  title: 'Settings | DEVOCEAN',
  description: 'Manage your professional identity on DEVOCEAN.',
}

async function SettingsDataWrapper({ profile }: { profile: any }) {
  // We use the regular client here for sub-data to maintain RLS for individual rows
  const supabase = await createAdminClient()

  const [
    { data: techStack },
    { data: skills },
    { data: education },
    { data: certificates },
    { data: experience },
    { data: openSource },
    { data: languages },
    { data: hobbies },
    { data: userSubData },
  ] = await Promise.all([
    supabase.from('user_tech_stack').select('*').eq('user_id', profile.id).order('created_at'),
    supabase.from('user_skills').select('*').eq('user_id', profile.id).limit(30),
    supabase.from('user_education').select('*').eq('user_id', profile.id).order('end_year', { ascending: false }),
    supabase.from('user_certificates').select('*').eq('user_id', profile.id).order('issued_at', { ascending: false }),
    supabase.from('user_experience').select('*').eq('user_id', profile.id).order('start_date', { ascending: false }),
    supabase.from('open_source_contributions').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }),
    supabase.from('user_languages').select('*').eq('user_id', profile.id).order('created_at'),
    supabase.from('user_hobbies').select('*').eq('user_id', profile.id).order('created_at'),
    supabase.from('user_developer_subscriptions').select('*').eq('user_id', profile.id).eq('plan_key', 'developer_pro').single(),
  ])

  const subscription = userSubData || { plan_key: 'free', status: 'active' }

  return (
    <SettingsClient
      profile={profile}
      techStack={(techStack || []).map(t => ({ ...t, proficiency: t.proficiency ?? 'intermediate' }))}
      skills={(skills || []).map(s => ({ ...s, proficiency: s.proficiency ?? 'intermediate' }))}
      education={(education || []).map(e => ({ ...e, is_current: e.is_current ?? false }))}
      certificates={certificates || []}
      experience={(experience || []).map(e => ({ ...e, is_current: e.is_current ?? false }))}
      openSource={openSource || []}
      languages={languages || []}
      hobbies={hobbies || []}
      subscription={subscription}
      userRole={profile.user_role}
    />
  )
}

export default async function SettingsPage() {
  const { userId: clerkId } = await auth()
  if (!clerkId) redirect('/sign-in')

  const supabase = await createAdminClient()

  // Resolve Supabase user
  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('clerk_id', clerkId)
    .single()

  if (!profile || !profile.onboarding_done) redirect('/onboarding')

  // Clients have a completely different settings page
  if (profile.user_role === 'client') redirect('/settings/client')

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="container mx-auto max-w-5xl px-4">
        <div className="mb-8">
          <h1 className="text-2xl font-black text-foreground uppercase tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage your professional identity</p>
        </div>

        <Suspense fallback={
          <div className="grid grid-cols-1 md:grid-cols-[1fr_3fr] gap-8 mt-6">
            <div className="space-y-4">
              <Skeleton className="w-full h-12 rounded-xl border border-white/5 bg-white/[0.02]" />
              <Skeleton className="w-full h-12 rounded-xl border border-white/5 bg-white/[0.02]" />
              <Skeleton className="w-full h-12 rounded-xl border border-white/5 bg-white/[0.02]" />
            </div>
            <div>
              <Skeleton className="w-full h-[500px] rounded-2xl border border-white/5 bg-white/[0.02]" />
            </div>
          </div>
        }>
          <SettingsDataWrapper profile={profile} />
        </Suspense>
      </div>
    </div>
  )

}

