import { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import ClientSettingsClient from '@/components/settings/ClientSettingsClient'
import { Suspense } from 'react'
import { Loader2 } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

export const metadata: Metadata = {
  title: 'Client Settings | DEVOCEAN',
  description: 'Manage your company identity and hiring preferences on DEVOCEAN.',
}

async function SettingsDataWrapper() {
  const { userId: clerkId } = await auth()
  if (!clerkId) redirect('/sign-in')

  const supabase = await createAdminClient()

  // 1. Resolve Supabase user
  const { data: user } = await supabase
    .from('users')
    .select('*')
    .eq('clerk_id', clerkId)
    .single()

  if (!user) redirect('/onboarding')

  // 2. Fetch Profile and Settings
  const { data: profile } = await supabase
    .from('client_profiles')
    .select('*, users!inner(full_name, avatar_url, about)')
    .eq('user_id', user.id)
    .maybeSingle()

  const { data: settings } = await supabase
    .from('platform_settings')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()

  // Flatten the users join for easier client-side consumption
  const flattenedProfile = profile ? {
    ...profile,
    company_description: profile.about, // Company bio is stored in client_profiles.about
    id: user.id,
    clerk_id: user.clerk_id,
    full_name: (profile as any).users?.full_name || user.full_name,
    avatar_url: (profile as any).users?.avatar_url || user.avatar_url,
    about: (profile as any).users?.about || user.about,
    portfolio_url: user.portfolio_url
  } : {
    id: user.id,
    clerk_id: user.clerk_id,
    full_name: user.full_name,
    avatar_url: user.avatar_url,
    about: user.about,
    portfolio_url: user.portfolio_url,
    company_description: ""
  }

  return (
    <ClientSettingsClient 
      initialProfile={flattenedProfile} 
      initialSettings={settings || {}} 
    />
  )
}

export default function ClientSettingsPage() {
  return (
    <div className="min-h-screen bg-[#060606] pt-24 pb-16">
      <div className="container mx-auto max-w-6xl px-4 md:px-6">
        <div className="mb-10 animate-in fade-in slide-in-from-top-4 duration-700">
          <div className="flex items-center gap-2 mb-2">
            <div className="px-2 py-0.5 bg-brand-purple/10 border border-brand-purple/20 rounded font-mono text-[10px] text-brand-purple font-black tracking-widest uppercase">
              Client Portal
            </div>
          </div>
          <h1 className="text-3xl font-black text-white uppercase tracking-tight font-lexend">
            Account Settings
          </h1>
          <p className="text-sm text-[#A0A0A0] mt-1 font-mona">
            Manage your organization's professional presence and collaboration preferences.
          </p>
        </div>

        <Suspense fallback={
          <div className="flex items-center justify-center py-40">
            <div className="text-center space-y-4">
              <Loader2 className="w-8 h-8 text-brand-purple animate-spin mx-auto" />
              <p className="font-lexend text-[#A0A0A0] text-sm animate-pulse">Synchronizing with DEVOCEAN core...</p>
            </div>
          </div>
        }>
          <SettingsDataWrapper />
        </Suspense>
      </div>
    </div>
  )
}
