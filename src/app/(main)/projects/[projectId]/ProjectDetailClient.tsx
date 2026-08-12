'use client'

import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Calendar, Rocket, Share2, Code2, ExternalLink, Heart, Eye, ArrowRight, ArrowLeft } from 'lucide-react'
import { getDomainBySlug } from '@/constants/domains'
import ProjectCard, { ProjectCardProps } from '@/components/profession/ProjectCard'
import { useOptimisticLike } from '@/hooks/useOptimisticLike'
import { format } from 'date-fns'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils/cn'

interface ProjectDetailClientProps {
  project: {
    id: string
    title: string
    description: string
    detailed_desc: string | null
    what_i_learned: string | null
    challenge_note: string | null
    image_url: string | null
    live_url: string | null
    github_url: string | null
    tech_domain: string
    project_type: string | null
    view_count: number | null
    like_count: number | null
    created_at: string | null
    creator: {
      id: string
      full_name: string
      avatar_url: string | null
      primary_domain: string
      tagline: string | null
      is_verified?: boolean
      overall_rating?: number
    }
    project_tech_stack: { tech: string }[]
    project_resources?: { id: string; link_url: string; message: string }[]
  }
  otherProjects: ProjectCardProps['project'][]
  currentUserId: string | undefined
}

export default function ProjectDetailClient({ project, otherProjects, currentUserId }: ProjectDetailClientProps) {
  const router = useRouter()
  const normalizeUrl = (url?: string | null) => {
    if (!url) return '#'
    if (url.startsWith('http://') || url.startsWith('https://')) return url
    return `https://${url}`
  }
  const domain = getDomainBySlug(project?.tech_domain || 'general')
  const creator = project?.creator
  const creatorDomain = getDomainBySlug(creator?.primary_domain || 'general')
  
  const isOwner = creator ? currentUserId === creator.id : false

  const { isLiked: optimisticLiked, likeCount, toggleLike, isPending } = useOptimisticLike({
    projectId: project?.id || '',
    initialIsLiked: false,
    initialLikeCount: project?.like_count ?? 0,
  })

  // Format date
  const publishDate = project.created_at ? format(new Date(project.created_at), 'MMM dd, yyyy') : 'Recently'

  return (
    <div className="container mx-auto max-w-[1280px] px-4 md:px-8 pt-20 md:pt-28 pb-32">
      
      {/* Navigation + Actions Bar */}
      <div className="flex items-center justify-between mb-8">
        <button 
          onClick={() => router.back()}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-[13px] font-bold text-gray-400 hover:text-white hover:bg-white/10 transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Go Back</span>
        </button>

        <div className="flex items-center gap-2">
           <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-black text-[#00E5FF] uppercase tracking-widest">
             {project.project_type || 'Case Study'}
           </span>
        </div>
      </div>
      
      {/* Top Banner Image - Responsive Height */}
      <div className="relative w-full h-[250px] sm:h-[350px] md:h-[480px] lg:h-[540px] overflow-hidden mb-10 border border-white/5 bg-[#1b1b20] shadow-2xl">
        {project.image_url ? (
          <Image 
            src={project.image_url} 
            alt={project.title} 
            fill 
            className="object-cover"
            priority
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1a1a24] to-[#0c0c10]">
            <span className="text-white/20 text-4xl font-black tracking-[0.3em] uppercase">{project.title.substring(0, 15)}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-black/20 to-transparent opacity-60" />
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        
        {/* Left Main Content */}
        <div className="lg:col-span-8 flex flex-col gap-10">
          
          {/* Header Info */}
          <div className="flex flex-col gap-4">
            <h1 className="text-[24px] sm:text-[28px] md:text-[40px] lg:text-[48px] font-black font-lexend text-white leading-[1.1] tracking-tight" style={{ fontFamily: 'Manrope, sans-serif' }}>
              {project.title}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
              <span className="px-3.5 py-1.5 rounded-full bg-[#1e3a8a]/20 text-[#60a5fa] border border-[#3b82f6]/30 uppercase tracking-[0.1em] text-[10px] font-bold">
                {domain?.name || project.tech_domain}
              </span>
              <div className="flex items-center gap-2 text-gray-500 text-[12px]">
                <Calendar className="w-3.5 h-3.5" />
                <span>Pub. {publishDate}</span>
              </div>
            </div>
          </div>


          {/* Details Sections */}
          <div className="space-y-12">
            
            {/* What this project is about */}
            {(project.detailed_desc || project.description) && (
              <section className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-1 h-5 bg-[#b490ff] rounded-full" />
                  <h2 className="text-[16px] md:text-[20px] font-black font-lexend text-white tracking-wide" style={{ fontFamily: 'Manrope, sans-serif' }}>Overview</h2>
                </div>
                <div className="text-gray-400 leading-relaxed text-[13px] md:text-[14px] whitespace-pre-wrap pl-4" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  {project.detailed_desc || project.description}
                </div>
              </section>
            )}

            {/* What I learned */}
            {project.what_i_learned && (
              <section className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-[#00E5FF] rounded-full" />
                  <h2 className="text-[18px] md:text-[20px] font-black font-lexend text-white tracking-wide" style={{ fontFamily: 'Manrope, sans-serif' }}>What I learned</h2>
                </div>
                <div className="text-[#a1a1aa] leading-relaxed text-[13px] md:text-[14px] whitespace-pre-wrap pl-[18px]" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  {project.what_i_learned}
                </div>
              </section>
            )}

            {/* What it solves */}
            {project.description && (
              <section className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-[#ec4899] rounded-full" />
                  <h2 className="text-[18px] md:text-[20px] font-black font-lexend text-white tracking-wide" style={{ fontFamily: 'Manrope, sans-serif' }}>What it solves</h2>
                </div>
                <div className="bg-[#1b1b20] border border-white/5 rounded-2xl shadow-[8px_8px_16px_rgba(0,0,0,0.5),-8px_-8px_16px_rgba(255,255,255,0.01)] p-5 md:p-8 relative overflow-hidden group transition-all duration-500">
                  {/* Subtle top-left light source reflection */}
                  <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
                  <p className="text-[#a1a1aa] leading-relaxed text-[13px] md:text-[14px] whitespace-pre-wrap relative z-10" style={{ fontFamily: 'Manrope, sans-serif' }}>
                    {project.description}
                  </p>
                </div>
              </section>
            )}

            {/* Experience notes */}
            {project.challenge_note && (
              <section className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-[#3b82f6] rounded-full" />
                  <h2 className="text-[18px] md:text-[20px] font-black font-lexend text-white tracking-wide" style={{ fontFamily: 'Manrope, sans-serif' }}>Experience notes</h2>
                </div>
                <div className="shiny-3d-card p-5 md:p-8 relative overflow-hidden group transition-all duration-500">
                  {/* Subtle top-left light source reflection */}
                  <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
                  <p className="text-[#a1a1aa] italic leading-relaxed text-[13px] md:text-[14px] font-light relative z-10" style={{ fontFamily: 'Manrope, sans-serif' }}>
                    "{project.challenge_note}"
                  </p>
                </div>
              </section>
            )}
            
            {/* Creator Card - Responsive & Circular */}
            {creator && (
              <div className="bg-[#1b1b20]/40 border border-white/5 rounded-[24px] p-5 relative overflow-hidden flex items-center justify-between group hover:border-white/10 transition-all">
                <div className="flex items-center gap-4 relative z-10 overflow-hidden">
                  <div className="relative w-12 h-12 md:w-14 md:h-14 shrink-0">
                    <div 
                      className="w-full h-full rounded-full p-[2px] transition-transform"
                      style={{ background: `linear-gradient(135deg, ${creatorDomain?.accentColor || '#3b82f6'}, transparent)` }}
                    >
                      <div className="w-full h-full rounded-full bg-[#111] overflow-hidden relative">
                        {creator.avatar_url ? (
                            <Image src={creator.avatar_url} alt={creator.full_name} fill className="object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-white/5 text-lg text-white/70 font-bold">
                            {(creator.full_name || 'U').charAt(0)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[9px] font-black text-[#00E5FF] tracking-[0.2em] uppercase mb-1">Created By</span>
                    <h3 className="text-lg md:text-xl font-bold font-lexend text-white truncate group-hover:text-[#b490ff] transition-colors leading-none">{creator.full_name}</h3>
                    {creator.tagline && (
                      <p className="text-[11px] text-gray-500 mt-1 line-clamp-1 italic">{creator.tagline}</p>
                    )}
                  </div>
                </div>
                <Link href={`/profile/${creator.id}`} className="relative z-10 shrink-0">
                  <button className="h-10 px-4 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 text-[11px] font-black text-white transition-all uppercase tracking-widest whitespace-nowrap">
                    Profile
                  </button>
                </Link>
              </div>
            )}
            
          </div>
        </div>

        {/* Right Sidebar */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          
          {/* Stats Box */}
          {/* Action Links Bar - Modern & Responsive */}
          <div className="bg-[#1b1b20]/60 backdrop-blur-xl border border-white/5 rounded-3xl p-4 flex items-center justify-around gap-4 sticky top-40 z-30 shadow-2xl">
             <div className="flex flex-col items-center">
                <div className="flex items-center gap-2" onClick={toggleLike}>
                   <Heart className={cn("w-5 h-5 cursor-pointer transition-all", optimisticLiked ? "fill-red-500 text-red-500 scale-125" : "text-white/40 hover:text-white")} />
                   <span className="text-lg font-black text-white">{likeCount}</span>
                </div>
                <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest mt-1">Appreciations</span>
             </div>
             <div className="w-px h-10 bg-white/10" />
             <div className="flex flex-col items-center">
                <div className="flex items-center gap-2">
                   <Eye className="w-5 h-5 text-white/40" />
                   <span className="text-lg font-black text-white">{project.view_count || 0}</span>
                </div>
                <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest mt-1">Interactions</span>
             </div>
          </div>

          {/* Tech Stack */}
          {project.project_tech_stack && project.project_tech_stack.length > 0 && (
            <div className="bg-[#1b1b20] border border-white/5 rounded-2xl shadow-[12px_12px_24px_rgba(0,0,0,0.6),-8px_-8px_16px_rgba(255,255,255,0.01)] p-8 group relative overflow-hidden">
              {/* Subtle top-left light source reflection */}
              <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
              
              <div className="relative z-10">
                <h3 className="text-[14px] font-black font-lexend text-white mb-6 tracking-wide" style={{ fontFamily: 'Manrope, sans-serif' }}>Tech Stack</h3>
                <div className="flex flex-wrap gap-2.5">
                  {project.project_tech_stack.map((t, idx) => {
                    const colors = [
                      'bg-purple-500', 
                      'bg-cyan-500',
                      'bg-blue-500',
                      'bg-yellow-500',
                      'bg-pink-500',
                    ]
                    const dotColor = colors[idx % colors.length]
                    return (
                      <span key={t.tech} className="px-4 py-2 flex items-center gap-2 rounded-xl border border-white/5 bg-[#1b1b20] hover:bg-white/[0.02] transition-all text-[12px] font-bold text-gray-300 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)]">
                        <div className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                        {t.tech}
                      </span>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Links */}
          <div className="bg-[#1b1b20] border border-white/5 rounded-[24px] shadow-[12px_12px_24px_rgba(0,0,0,0.6),-8px_-8px_16px_rgba(255,255,255,0.01)] p-6">
            <h3 className="text-[14px] font-black font-lexend text-white mb-5 tracking-wide" style={{ fontFamily: 'Manrope, sans-serif' }}>Links</h3>
            <div className="space-y-3">
              <a 
                href={normalizeUrl(project.github_url)} 
                target={project.github_url ? '_blank' : '_self'}
                rel="noopener noreferrer"
                className={`flex items-center justify-between w-full p-4 rounded-xl border border-white/5 bg-[#1b1b20] hover:bg-white/[0.02] transition-all shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] group ${!project.github_url && 'opacity-50 pointer-events-none'}`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center text-gray-400 group-hover:text-white transition-colors">
                    <Code2 className="w-[18px] h-[18px]" />
                  </div>
                  <span className="font-bold text-gray-200 group-hover:text-white transition-colors text-[13px] tracking-wide">Source Code</span>
                </div>
                <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-white transition-all group-hover:translate-x-1" />
              </a>

              <a 
                href={normalizeUrl(project.live_url)} 
                target={project.live_url ? '_blank' : '_self'}
                rel="noopener noreferrer"
                className={`flex items-center justify-between w-full p-4 rounded-xl border border-white/5 bg-[#1b1b20] hover:bg-white/[0.02] transition-all shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] group ${!project.live_url && 'opacity-50 pointer-events-none'}`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center text-gray-400 group-hover:text-white transition-colors">
                    <ExternalLink className="w-[18px] h-[18px]" />
                  </div>
                  <span className="font-bold text-gray-200 group-hover:text-white transition-colors text-[13px] tracking-wide">Live Demo</span>
                </div>
                <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-white transition-all group-hover:translate-x-1" />
              </a>
            </div>
          </div>

          {/* Relevant Resources */}
          {project.project_resources && project.project_resources.length > 0 && (
            <div className="bg-[#1b1b20] border border-white/5 rounded-[24px] shadow-[12px_12px_24px_rgba(0,0,0,0.6),-8px_-8px_16px_rgba(255,255,255,0.01)] p-6">
              <h3 className="text-[14px] font-black font-lexend text-white mb-5 tracking-wide" style={{ fontFamily: 'Manrope, sans-serif' }}>Relevant Resources</h3>
              <div className="space-y-3">
                {project.project_resources.map((resource) => (
                  <a 
                    key={resource.id}
                    href={normalizeUrl(resource.link_url)} 
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between w-full p-4 rounded-xl border border-white/5 bg-[#1b1b20] hover:bg-white/[0.02] transition-all shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] group flex-1"
                  >
                    <div className="flex items-center gap-3 w-full pr-4">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#3b82f6] shrink-0" />
                      <span className="font-bold text-gray-200 group-hover:text-white transition-colors text-[13px] tracking-wide line-clamp-1">{resource.message || 'Resource Link'}</span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-white transition-all group-hover:-rotate-45 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Project Type Badge */}
          {project.project_type && (
            <div className="shiny-3d-card p-6 !rounded-[24px]">
              <h3 className="text-[15px] font-black font-lexend text-white mb-4 tracking-wide">Project Type</h3>
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-white/5 text-[13px] font-bold text-gray-300 capitalize">
                {project.project_type.replace(/_/g, ' ')}
              </span>
            </div>
          )}

        </aside>

      </div>

      {/* More from Author */}
      {creator && otherProjects && otherProjects.length > 0 && (
        <div className="mt-20 pt-10 border-t border-white/10">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-black font-lexend text-white">More from {creator.full_name}</h2>
            <Link href={`/profile/${creator.id}`}>
              <button className="text-sm font-bold text-[#b490ff] hover:text-[#d8b4ff] transition-colors">See all</button>
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
             {otherProjects.map(p => (
               <ProjectCard key={p.id} project={p} currentUserId={currentUserId} compact={true} />
             ))}
          </div>
        </div>
      )}
    </div>
  )
}
