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

  const [verifiedOnly, setVerifiedOnly] = useState(false)


  // Realtime subscription for projects
  useEffect(() => {
    setProjects(initialProjects)
    setProjectCount(stats.projectsCount)

    const channel = supabase
      .channel(`public:projects:${domain.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'projects',
          filter: `tech_domain=eq.${domain.id}`
        },
        async (payload) => {
          // Fetch the fully-hydrated project via the server-side API which uses
          // the admin client and therefore bypasses RLS — guaranteeing creator data.
          try {
            const projectId = payload.new?.id
            if (!projectId) return

            const res = await fetch(`/api/projects/${projectId}`)
            if (!res.ok) {
              // Fallback: build a minimal object so UI doesn't crash
              const fallback = {
                ...payload.new,
                title: payload.new?.title ?? 'Untitled',
                description: payload.new?.description ?? '',
                tech_domain: payload.new?.tech_domain ?? domain.id,
                project_tech_stack: [],
                likes_count: 0,
                creator: {
                  id: payload.new?.user_id ?? 'unknown',
                  full_name: 'Developer',
                  avatar_url: null,
                  primary_domain: domain.id,
                  is_verified: false,
                  collab_count: 0,
                  tagline: null,
                },
              }
              setProjects(prev => [fallback as unknown as ProjectCardProps['project'], ...prev])
              setProjectCount(prev => prev + 1)
              return
            }

            const json = await res.json()
            const fullProject = json.project
            if (!fullProject) return

            // Normalise shape to match ProjectCardProps['project']
            const normalised = {
              ...fullProject,
              likes_count: fullProject.like_count ?? 0,
              creator: fullProject.users ?? fullProject.creator ?? {
                id: payload.new?.user_id ?? 'unknown',
                full_name: 'Developer',
                avatar_url: null,
                primary_domain: domain.id,
                is_verified: false,
                collab_count: 0,
                tagline: null,
              },
              project_tech_stack: fullProject.project_tech_stack ?? [],
            }

            setProjects(prev => [
              normalised as ProjectCardProps['project'],
              ...prev.filter(p => p.id !== normalised.id),
            ])
            setProjectCount(prev => prev + 1)
          } catch (err) {
            console.error('[realtime] Failed to hydrate new project:', err)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain.id])

  const filteredAndSortedProjects = projects
    .filter(p => {
      const searchLower = searchQuery.toLowerCase()
      const matchesSearch = 
        (p.title || '').toLowerCase().includes(searchLower) || 
        (p.description || '').toLowerCase().includes(searchLower) ||
        (p.creator?.full_name || '').toLowerCase().includes(searchLower) ||
        p.project_tech_stack?.some(t => (t.tech || '').toLowerCase().includes(searchLower))
      
      const matchesSubdomain = !activeSubdomain || p.project_tech_stack?.some((t: any) => t.subdomain === activeSubdomain)
      const matchesVerified = !verifiedOnly || p.creator?.is_verified
      
      return matchesSearch && matchesSubdomain && matchesVerified
    })
    .sort((a, b) => {
      if (sortBy === 'likes') return (b.likes_count || 0) - (a.likes_count || 0)
      if (sortBy === 'verified') return ((b.creator?.is_verified ? 1 : 0) - (a.creator?.is_verified ? 1 : 0))
      if (sortBy === 'collaboration') return ((b.creator?.collab_count || 0) - (a.creator?.collab_count || 0))
      return new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime()
    })

  const displayProjects = filteredAndSortedProjects

  // Derive contributors from ALL live projects (includes real-time inserts)
  const activeContributors = React.useMemo(() => {
    const seenIds = new Set()
    const contributors: any[] = []
    
    projects.forEach(p => {
      if (p.creator?.id && !seenIds.has(p.creator.id)) {
        seenIds.add(p.creator.id)
        contributors.push({
          ...p.creator,
          tagline: (p.creator as any).tagline || null
        })
      }
    })

    // Supplement with the pre-fetched users list (domain professionals with no projects yet)
    users.forEach((u: any) => {
      if (u?.id && !seenIds.has(u.id)) {
        seenIds.add(u.id)
        contributors.push(u)
      }
    })

    return contributors.sort((a, b) => (b.collab_count || 0) - (a.collab_count || 0))
  }, [projects, users])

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
                    <div className="px-3 py-2.5 mb-1.5 border-b border-black/5 flex flex-col gap-1">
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

                    <div className="px-3 py-2.5 mt-2 mb-1.5 border-b border-black/5 border-t border-black/5">
                       <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.15em]">Filters</span>
                    </div>
                    <button
                        onClick={() => { setVerifiedOnly(!verifiedOnly); }}
                        className={cn(
                          "w-full text-left px-4 py-3 rounded-xl text-[14px] font-bold transition-all flex items-center justify-between group/opt",
                          verifiedOnly 
                            ? "bg-brand-cyan/10 text-brand-cyan shadow-[inset_0_0_12px_rgba(0,212,255,0.1)] border border-brand-cyan/20" 
                            : "text-muted-foreground hover:text-white hover:bg-white/5 border border-transparent"
                        )}
                      >
                        Verified Pros Only
                        <div className={cn(
                          "w-10 h-5 rounded-full transition-colors relative",
                          verifiedOnly ? "bg-brand-cyan" : "bg-white/10"
                        )}>
                          <div className={cn(
                            "absolute top-1 w-3 h-3 rounded-full bg-white transition-all",
                            verifiedOnly ? "left-6" : "left-1"
                          )} />
                        </div>
                      </button>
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

      {/* Centered Modern Toggle (Always Visible) */}
      <div className="flex items-center justify-center mt-12 px-4">
        <div className="flex items-center gap-8 md:gap-12 relative">
          <button
            onClick={() => setActiveTab('projects')}
            className={cn(
              "relative pb-2 text-[12px] font-lexend font-normal uppercase tracking-[0.2em] transition-all duration-300",
              activeTab === 'projects' ? "text-white" : "text-gray-500 hover:text-gray-300"
            )}
          >
            Projects
            {activeTab === 'projects' && (
              <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#00E5FF] shadow-[0_0_8px_#00E5FF] animate-in fade-in slide-in-from-left-2" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('professionals')}
            className={cn(
              "relative pb-2 text-[12px] font-lexend font-normal uppercase tracking-[0.2em] transition-all duration-300",
              activeTab === 'professionals' ? "text-white" : "text-gray-500 hover:text-gray-300"
            )}
          >
            Professionals
            {activeTab === 'professionals' && (
              <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#8B5CF6] shadow-[0_0_8px_#8B5CF6] animate-in fade-in slide-in-from-right-2" />
            )}
          </button>
        </div>
      </div>

      {/* Main Content Split Layout (Grid + People Panel) */}
      <div className="container mx-auto max-w-[1400px] px-4 md:px-12 py-10 min-h-[600px]">
        
        {/* Tab 1: Project Grid */}
        <div className={cn(
           "w-full transition-all duration-500",
           activeTab === 'projects' ? 'opacity-100 translate-y-0' : 'hidden opacity-0 translate-y-4'
        )}>
          {displayProjects.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-center border border-white/5 rounded-2xl bg-[#0a0a0c]">
              <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
                <Search className="w-8 h-8 text-gray-600" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">No projects found</h3>
              <p className="text-gray-400 max-w-md">Try adjusting your filters or search terms.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 md:gap-8">
              {displayProjects.map((project) => (
                <ProjectCard 
                  key={project.id}
                  project={project} 
                  currentUserId={currentUserId}
                  compact={true}
                />
              ))}
            </div>
          )}
        </div>

        {/* Tab 2: Professionals View */}
        <div className={cn(
           "w-full transition-all duration-500",
           activeTab === 'professionals' ? 'opacity-100 translate-y-0' : 'hidden opacity-0 translate-y-4'
        )}>
           <div className="max-w-5xl mx-auto">
              <PeoplePanel 
                users={activeContributors} 
                domainSlug={domain.id} 
                className="lg:w-full"
              />
           </div>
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

