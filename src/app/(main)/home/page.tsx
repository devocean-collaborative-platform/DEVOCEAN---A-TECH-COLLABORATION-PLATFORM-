import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/server'
import { Metadata } from 'next'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
import { HeroSection } from '@/components/home/HeroSection'
import { StatsSection } from '@/components/home/StatsSection'
import { ProblemSection } from '@/components/home/ProblemSection'
import { SolutionSection } from '@/components/home/SolutionSection'
import { HowItWorks } from '@/components/home/HowItWorks'
import { DomainsShowcase } from '@/components/home/DomainsShowcase'
import { TestimonialsSection } from '@/components/home/TestimonialsSection'
import { PricingSection } from '@/components/home/PricingSection'
import { FAQSection } from '@/components/home/FAQSection'
import { FinalCTA } from '@/components/home/FinalCTA'
import ClientHomeDashboard from '@/components/home/ClientHomeDashboard'

export const metadata: Metadata = {
  title: 'Home | DEVOCEAN',
  description: 'Your DEVOCEAN home — discover collaborators, teams, and projects.',
}

export default async function HomePage() {
  const { userId: clerkId } = await auth()
  
  const supabase = await createAdminClient()

  let user = null
  if (clerkId) {
    const { data } = (await supabase
      .from('users')
      .select('*')
      .eq('clerk_id', clerkId)
      .single()) as { data: any, error: any }
    user = data
  }

  if (clerkId && (!user || !user.onboarding_done)) {
    redirect('/onboarding')
  }

  // Handle Client Role - Show Dashboard instead of Landing Page
  if (user?.user_role === 'client') {
    return <ClientHomeDashboard profile={user} />
  }

  // Fetch live stats for the landing page in parallel using Admin client for accurate global counts
  const supabaseAdmin = await createAdminClient()

  const [
    { count: teamsFormed },
    { count: projectsCount },
    { count: usersCount },
    { count: collabsCount },
  ] = await Promise.all([
    supabaseAdmin.from('workspaces').select('*', { count: 'exact', head: true }).in('workspace_status', ['active', 'completed', 'pending']),
    supabaseAdmin.from('projects').select('*', { count: 'exact', head: true }),
    supabaseAdmin.from('users').select('*', { count: 'exact', head: true }).eq('is_active', true),
    supabaseAdmin.from('collaboration_requests').select('*', { count: 'exact', head: true }).eq('status', 'accepted'),
  ])

  return (
    <div className="flex flex-col w-full bg-[#000000]">
      <HeroSection
        teamsFormed={teamsFormed || 0}
        projectsCount={projectsCount || 0}
        usersCount={usersCount || 0}
        collabsCount={collabsCount || 0}
      />
      <StatsSection
        teamsFormed={teamsFormed || 0}
        projectsCount={projectsCount || 0}
        usersCount={usersCount || 0}
        collabsCount={collabsCount || 0}
      />
      <ProblemSection />
      <SolutionSection />
      <HowItWorks />
      <DomainsShowcase />
      <TestimonialsSection />
      <PricingSection />
      <FAQSection />
      <FinalCTA />
    </div>
  )
}

