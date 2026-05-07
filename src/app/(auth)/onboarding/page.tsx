import { Metadata } from 'next'
import OnboardingForm from '@/components/onboarding/OnboardingForm'
import { auth, currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

export const metadata: Metadata = {
  title: 'Complete Your Profile | DEVOCEAN',
  description: 'Finish setting up your DEVOCEAN profile to get started.',
}

export default async function OnboardingPage() {
  const { userId: clerkId } = await auth()
  const clerkUser = await currentUser()
  
  if (!clerkId || !clerkUser) {
    redirect('/sign-in')
  }

  const supabase = await createAdminClient()
  const { data: user } = (await supabase
    .from('users')
    .select('onboarding_done, username, full_name')
    .eq('clerk_id', clerkId)
    .single()) as { data: any, error: any }

  if (user?.onboarding_done) {
    redirect('/home')
  }

  // Generate initial values from Clerk to pre-fill the form
  const initialName = user?.full_name || [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() || ''
  
  let initialUsername = user?.username || ''
  if (!initialUsername) {
    const base = clerkUser.username || initialName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_-]/g, '')
    initialUsername = `${base.slice(0, 20)}_${Math.random().toString(36).slice(2, 6)}`
  }

  return (
    <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
      {/* Background patterns */}
      <div className="fixed inset-0 z-0 user-select-none pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-[120px]" />
      </div>

      <div className="z-10 w-full max-w-2xl bg-[#080808] border border-white/5 rounded-3xl p-8 md:p-12 shadow-2xl">
        <div className="text-center mb-10">
          <h1 className="text-3xl md:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-white/60 mb-3">
            Welcome to DEVOCEAN
          </h1>
          <p className="text-gray-400 text-sm md:text-base max-w-md mx-auto">
            Let's get your profile set up so you can start discovering projects, forming teams, and collaborating.
          </p>
        </div>

        <OnboardingForm initialName={initialName} initialUsername={initialUsername} />
      </div>
    </div>
  )
}

