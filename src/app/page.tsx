import { Navbar } from '@/components/layout/Navbar'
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
import { Footer } from '@/components/layout/Footer'
import { createAdminClient } from '@/lib/supabase/server'

export const revalidate = 60

export default async function Home() {
  const supabase = await createAdminClient()

  // Fetch statistics in parallel to avoid sequential blocking
  const [
    { count: teamsFormed },
    { count: projectsCount },
    { count: usersCount },
    { count: collabsCount }
  ] = await Promise.all([
    supabase.from('workspaces').select('*', { count: 'exact', head: true }).in('workspace_status', ['active', 'completed', 'pending']),
    supabase.from('projects').select('*', { count: 'exact', head: true }),
    supabase.from('users').select('*', { count: 'exact', head: true }).eq('is_active', true),
    supabase.from('collaboration_requests').select('*', { count: 'exact', head: true }).eq('status', 'accepted')
  ])

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 overflow-hidden">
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
      </main>
      <Footer />
    </div>
  )
}

