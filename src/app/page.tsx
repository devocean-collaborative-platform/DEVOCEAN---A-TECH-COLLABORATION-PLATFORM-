import { Navbar } from '@/components/layout/Navbar'
import { HeroSection } from '@/components/home/HeroSection'
import { StatsSection } from '@/components/home/StatsSection'
import { ProblemSection } from '@/components/home/ProblemSection'
import { SolutionSection } from '@/components/home/SolutionSection'
import { FeatureHighlights } from '@/components/home/FeatureHighlights'
import { HowItWorks } from '@/components/home/HowItWorks'
import { DomainsShowcase } from '@/components/home/DomainsShowcase'
import { TestimonialsSection } from '@/components/home/TestimonialsSection'
import { PricingSection } from '@/components/home/PricingSection'
import { FAQSection } from '@/components/home/FAQSection'
import { FinalCTA } from '@/components/home/FinalCTA'
import { Footer } from '@/components/layout/Footer'
import { createAdminClient } from '@/lib/supabase/server'
import { getCachedData } from '@/lib/redis'

export const revalidate = 60

export default async function Home() {
  // Fetch statistics with Redis caching for high concurrency performance
  const stats = await getCachedData('landing-page-stats', async () => {
    const supabase = await createAdminClient()
    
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

    return {
      teamsFormed: teamsFormed || 0,
      projectsCount: projectsCount || 0,
      usersCount: usersCount || 0,
      collabsCount: collabsCount || 0
    }
  }, 60) // Cache for 60 seconds

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 overflow-hidden">
        <HeroSection 
          teamsFormed={stats.teamsFormed}
          projectsCount={stats.projectsCount}
          usersCount={stats.usersCount}
          collabsCount={stats.collabsCount}
        />
        <StatsSection 
          teamsFormed={stats.teamsFormed} 
          projectsCount={stats.projectsCount} 
          usersCount={stats.usersCount} 
          collabsCount={stats.collabsCount} 
        />
        <ProblemSection />
        <SolutionSection />
        <FeatureHighlights />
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
