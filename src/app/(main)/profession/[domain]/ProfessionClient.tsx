'use client'

import React, { useState, useEffect } from 'react'
import { Domain } from '@/constants/domains'
import PeoplePanel, { UserSnippet } from '@/components/profession/PeoplePanel'
import ProjectCard, { ProjectCardProps } from '@/components/profession/ProjectCard'
import SubmitProjectModal from '@/components/profession/SubmitProjectModal'
import { Search, Rocket, Filter } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils/cn'
import { useSearch } from '@/hooks/useSearch'
import { Loader2 } from 'lucide-react'

interface ProfessionClientProps {
  domain: Domain
  initialProjects: ProjectCardProps['project'][]
  users: UserSnippet[]
  stats: {
    projectsCount: number
    usersCount: number
  }
  currentUserId: string | undefined
  userRole: string | undefined
}

export default function ProfessionClient({ domain, initialProjects, users, stats, currentUserId, userRole }: ProfessionClientProps) {
  const [activeSubdomain, setActiveSubdomain] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'projects' | 'professionals'>('projects')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<'recent' | 'likes' | 'verified' | 'collaboration'>('recent')
  const [isSortOpen, setIsSortOpen] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [projects, setProjects] = useState(initialProjects)
  const [projectCount, setProjectCount] = useState(stats.projectsCount)

  const supabase = createClient()

  const { 
    setQuery, 
    projects: searchResults, 
    isLoading: isSearchLoading, 
    isEmpty: isSearchEmpty 
  } = useSearch({ type: 'projects', limit: 20 })

  useEffect(() => {
    setQuery(searchQuery)
  }, [searchQuery, setQuery])


  // Realtime subscription for projects
  useEffect(() => {
    setProjects(initialProjects)
    setProjectCount(stats.projectsCount)

    const channel = supabase
      .channel('public:projects')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'projects',
          filter: `tech_domain=eq.${domain.id}`
        },
        async (payload) => {
          // Fetch the newly inserted project creator to maintain data structure
          const { data: creatorData } = await supabase
            .from('users')
            .select('id, full_name, avatar_url, primary_domain')
            .eq('id', payload.new.user_id)
            .single()

          const newProject = {
            ...payload.new,
            creator: creatorData || {
              id: payload.new.user_id,
              full_name: 'Unknown User',
              avatar_url: null,
              primary_domain: domain.id
            }
          }

          setProjects(prev => [newProject as ProjectCardProps['project'], ...prev])
          setProjectCount(prev => prev + 1)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [domain.id, initialProjects, stats.projectsCount, supabase])

  const filteredAndSortedProjects = projects
    .filter(p => {
      const searchLower = searchQuery.toLowerCase()
      const matchesSearch = 
        p.title.toLowerCase().includes(searchLower) || 
        p.description?.toLowerCase().includes(searchLower) ||
        p.creator.full_name.toLowerCase().includes(searchLower) ||
        p.project_tech_stack?.some(t => t.tech.toLowerCase().includes(searchLower))
      
      const matchesSubdomain = !activeSubdomain || p.project_tech_stack?.some((t: any) => t.subdomain === activeSubdomain)
      
      return matchesSearch && matchesSubdomain
    })
    .sort((a, b) => {
      if (sortBy === 'likes') return (b.likes_count || 0) - (a.likes_count || 0)
      if (sortBy === 'verified') return (b.creator.is_verified ? 1 : 0) - (a.creator.is_verified ? 1 : 0)
      if (sortBy === 'collaboration') return (b.creator.collab_count || 0) - (a.creator.collab_count || 0)
      return new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime()
    })

  const displayProjects = isSearchEmpty ? filteredAndSortedProjects : searchResults as any[]

  // Derive contributors only from users who have uploaded projects in this domain
  const activeContributors = React.useMemo(() => {
    const seenIds = new Set()
    const contributors: any[] = []
    
    // Use initialProjects to keep the list stable
    initialProjects.forEach(p => {
      if (!seenIds.has(p.creator.id)) {
        seenIds.add(p.creator.id)
        contributors.push({
          ...p.creator,
          tagline: (p.creator as any).tagline || 'Expert Contributor'
        })
      }
    })

    return contributors.sort((a, b) => (b.collab_count || 0) - (a.collab_count || 0))
  }, [initialProjects])

  // We determine the left gradient title styling
  const titleWords = domain.name.split(' ')
  const titleFirst = titleWords[0]
  const titleRest = titleWords.slice(1).join(' ')

  return (
    <>

      {/* Domain Hero */}
      <div className="relative pt-24 md:pt-32 pb-8 md:pb-16 px-4 md:px-12 border-b border-white/5 overflow-hidden">
        <div 
          className="absolute inset-0 opacity-[0.15] pointer-events-none"
          style={{ background: `radial-gradient(circle at top left, ${domain.accentColor} 0%, transparent 60%)` }}
        />
        
        <div className="container mx-auto max-w-[1400px] relative z-10 flex flex-col md:flex-row items-start md:items-end justify-between gap-6 md:gap-12">
          {/* Left Side */}
          <div className="flex-1 max-w-2xl">
            <div className="flex items-center gap-3 md:gap-4 mb-4 md:mb-6">
              <div className="w-12 h-12 md:w-[72px] md:h-[72px] rounded-xl flex items-center justify-center bg-white/5 border border-white/10 shrink-0">
                <Rocket className="w-6 h-6 md:w-10 md:h-10" style={{ color: domain.accentColor }} />
              </div>
              <h1 className="text-[36px] md:text-[52px] lg:text-[64px] font-black tracking-tight leading-none">
                <span style={{ color: domain.accentColor }}>{titleFirst}</span> {titleRest}
              </h1>
            </div>
            
            <p className="text-[13px] md:text-xl text-gray-300 leading-relaxed font-light">
              Build beautiful, performant user interfaces and web experiences with the latest standards and technologies.
            </p>
          </div>
          
          {/* Right Side */}
          <div className="flex flex-col items-start md:items-end gap-2 md:gap-6 mt-4 md:mt-0 w-full md:w-auto">
            <div className="hidden md:flex flex-col items-end">
              <div className="text-[14px] font-bold tracking-[0.2em] uppercase mb-1" style={{ color: '#8B5CF6' }}>
                PORTFOLIO VELOCITY
              </div>
              <div className="text-[54px] md:text-[80px] font-black tracking-tight leading-none" style={{ color: domain.accentColor }}>
                {projectCount} <span className="text-[34px] md:text-[60px]">PROJECTS</span>
              </div>
            </div>

            {/* Mobile stats (3 compact pills) */}
            <div className="flex md:hidden items-center w-full gap-2 mt-2">
               <div className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2 py-2 flex flex-col items-center text-center">
                 <span className="text-[16px] font-bold leading-none mb-1" style={{ color: domain.accentColor }}>{projectCount}</span>
                 <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Projects</span>
               </div>
               <div className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2 py-2 flex flex-col items-center text-center">
                 <span className="text-[16px] font-bold leading-none mb-1 text-green-400">{stats.usersCount}</span>
                 <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Pros</span>
               </div>
               <div className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2 py-2 flex flex-col items-center text-center">
                 <span className="text-[16px] font-bold leading-none mb-1 text-purple-400">Top</span>
                 <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Domain</span>
               </div>
            </div>
          </div>
        </div>
      </div>

      {/* Search & Subdomains Bar */}
      <div className="container mx-auto max-w-[1400px] px-4 md:px-12 py-5 border-b border-white/5 flex flex-col gap-4">
        <div className="flex items-center gap-3 w-full">
          {/* Search Bar - Increased height to 56px */}
          <div className="flex-1 flex items-center bg-[#0a0a0c] border border-white/5 rounded-2xl px-5 h-[56px] focus-within:border-white/20 transition-all shadow-inner group">
            <Search className="w-5 h-5 text-gray-500 group-focus-within:text-white transition-colors mr-3 shrink-0" />
            <input 
              type="text" 
              placeholder={`Search by project, user, or tech stack...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent border-none text-[15px] text-white focus:outline-none placeholder:text-gray-600 outline-none ring-0 w-full font-medium"
            />
          </div>
          
          {/* Filter/Sort Toggle next to Search */}
          <div className="relative">
             <button 
                onClick={() => setIsSortOpen(!isSortOpen)}
                className={cn(
                  "flex items-center justify-center w-[56px] h-[56px] rounded-2xl bg-white/5 border border-white/10 text-white transition-all shrink-0",
                  isSortOpen ? "bg-white/10 border-[#00E5FF]/40 shadow-[0_0_20px_rgba(0,229,255,0.1)]" : "hover:bg-white/10"
                )}
              >
                <Filter className={cn("w-5 h-5 transition-colors", isSortOpen ? "text-[#00E5FF]" : "text-gray-400 group-hover:text-white")} />
             </button>
             
             {/* Dropdown Menu - Pure White Background / Black Text */}
             {isSortOpen && (
               <>
                 <div className="fixed inset-0 z-40" onClick={() => setIsSortOpen(false)} />
                 <div className="absolute right-0 top-[64px] z-50 w-60 bg-white border border-black/10 rounded-2xl p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.3)] animate-in fade-in zoom-in-95 duration-200">
                    <div className="px-3 py-2.5 mb-1.5 border-b border-black/5">
                       <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.15em]">Sort Projects By</span>
                    </div>
                    {[
                      { id: 'recent', label: 'Recently Added' },
                      { id: 'likes', label: 'Most Liked' },
                      { id: 'verified', label: 'Verified First' },
                      { id: 'collaboration', label: 'Collaboration Count' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        onClick={() => { setSortBy(opt.id as any); setIsSortOpen(false); }}
                        className={cn(
                          "w-full text-left px-4 py-3 rounded-xl text-[14px] font-bold transition-all flex items-center justify-between group/opt",
                          sortBy === opt.id ? "bg-black text-white" : "text-gray-600 hover:text-black hover:bg-black/5"
                        )}
                      >
                        {opt.label}
                        {sortBy === opt.id ? (
                          <div className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_rgba(0,229,255,0.8)]" />
                        ) : (
                          <div className="w-1 h-1 rounded-full bg-gray-200 group-hover/opt:bg-gray-400 transition-colors" />
                        )}
                      </button>
                    ))}
                 </div>
               </>
             )}
          </div>
        </div>

        {/* Subdomain Pills */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1 -mx-4 px-4 md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden w-[calc(100%+2rem)] md:w-full">
          <button
            onClick={() => setActiveSubdomain(null)}
            className={`shrink-0 px-[10px] py-[4px] md:px-[14px] md:py-[6px] rounded-full text-[11px] md:text-[12px] font-semibold tracking-wide transition-all ${
              activeSubdomain === null 
                ? 'bg-white/10 text-white border-white/20' 
                : 'bg-[#0E1521] border-white/5 text-gray-400 hover:text-white hover:bg-white/5'
            } border`}
          >
            All
          </button>
          {domain.subdomains.map(sub => (
            <button
              key={sub}
              onClick={() => setActiveSubdomain(sub)}
              className={`shrink-0 px-[10px] py-[4px] md:px-[14px] md:py-[6px] rounded-full text-[11px] md:text-[12px] font-semibold tracking-wide transition-all ${
                activeSubdomain === sub 
                  ? 'bg-white/10 text-white border-white/20' 
                  : 'bg-[#0E1521] border-white/5 text-gray-400 hover:text-white hover:bg-white/5'
              } border`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile/Tablet Tabs (< lg) */}
      <div className="lg:hidden flex items-center justify-center gap-2 border-b border-white/10 px-4 md:px-12 pt-4">
          <button
             onClick={() => setActiveTab('projects')}
             className={`flex-1 pb-3 text-[13px] sm:text-[14px] font-bold uppercase tracking-wider transition-colors border-b-2 ${
                activeTab === 'projects' ? 'text-white border-[#00E5FF]' : 'text-gray-500 border-transparent hover:text-gray-300'
             }`}
          >
             Projects
          </button>
          <button
             onClick={() => setActiveTab('professionals')}
             className={`flex-1 pb-3 text-[13px] sm:text-[14px] font-bold uppercase tracking-wider transition-colors border-b-2 ${
                activeTab === 'professionals' ? 'text-white border-[#8B5CF6]' : 'text-gray-500 border-transparent hover:text-gray-300'
             }`}
          >
             Professionals
          </button>
      </div>

      {/* Main Content Split Layout (Grid + People Panel) */}
      <div className="container mx-auto max-w-[1400px] px-4 md:px-12 py-8 flex flex-col lg:flex-row gap-8 lg:gap-12">
        
        {/* Left/Main Content: Project Grid */}
        <div className={cn(
           "w-full lg:w-[60%] xl:w-[65%]",
           activeTab === 'projects' ? 'block' : 'hidden lg:block'
        )}>
          {isSearchLoading ? (
            <div className="py-20 flex items-center justify-center">
              <Loader2 className="w-10 h-10 text-[#00E5FF] animate-spin" />
            </div>
          ) : displayProjects.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-center border border-white/5 rounded-2xl bg-[#0a0a0c]">
              <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
                <Search className="w-8 h-8 text-gray-600" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">No projects found</h3>
              <p className="text-gray-400 max-w-md">Try adjusting your filters or search terms.</p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-4 md:gap-6 justify-start">
              {displayProjects.map((project) => (
                <div key={project.id} className="w-full max-w-[307px] lg:max-w-[400px] shrink-0 flex">
                  <ProjectCard 
                    project={project} 
                    currentUserId={currentUserId}
                    className="w-full lg:[&>div:first-child]:!h-[180px]"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Content: People Panel */}
        <div className={cn(
           "w-full lg:w-[40%] xl:w-[35%]",
           activeTab === 'professionals' ? 'block' : 'hidden lg:block'
        )}>
           <PeoplePanel users={activeContributors} domainSlug={domain.id} />
        </div>
      </div>

      {/* Floating Share Projects Button - Hidden for Clients */}
      {userRole !== 'client' && (
        <button
          onClick={() => setIsModalOpen(true)}
          className="fixed bottom-10 right-10 z-50 w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 hover:-translate-y-2 group bg-[#8B5CF6]"
          style={{
            boxShadow: '0 10px 40px rgba(139, 92, 246, 0.6), inset 0 2px 20px rgba(255, 255, 255, 0.3)'
          }}
          title="Share Projects"
        >
          <span className="text-[32px] font-light text-white drop-shadow-md transition-transform group-hover:rotate-90">+</span>
        </button>
      )}

      <SubmitProjectModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setIsModalOpen(false)
          // The realtime subscription will automatically update the DOM with the new project
        }}
        userId={currentUserId || ''}
      />
    </>
  )
}

