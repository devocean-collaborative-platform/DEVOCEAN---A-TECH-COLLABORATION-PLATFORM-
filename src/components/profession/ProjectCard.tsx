'use client'

import React, { useState, useRef, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Heart, Eye, Github, ExternalLink, ArrowRight, MoreVertical, Edit, Trash2 } from 'lucide-react'
import { getDomainBySlug } from '@/constants/domains'
import { useOptimisticLike } from '@/hooks/useOptimisticLike'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { cn } from '@/lib/utils/cn'
import SubmitProjectModal from '@/components/profession/SubmitProjectModal'
import { toast } from 'sonner'

export interface ProjectCardProps {
  project: {
    id: string
    title: string
    description: string
    image_url: string
    live_url?: string | null
    github_url?: string | null
    tech_domain: string
    project_type: string
    view_count: number
    likes_count: number
    created_at?: string
    project_tech_stack?: { tech: string }[]
    creator: {
      id: string
      full_name: string
      avatar_url: string | null
      primary_domain: string
      is_verified?: boolean
      collab_count?: number
    }
  }
  currentUserId?: string
  isLiked?: boolean
  className?: string
}

export default function ProjectCard({ project, currentUserId, isLiked = false, className }: ProjectCardProps) {
  const domain = getDomainBySlug(project.tech_domain)
  const creator = project.creator || (project as any).users
  const creatorDomain = getDomainBySlug(creator?.primary_domain || 'general')
  
  const accentColor = domain?.accentColor || '#3B82F6'
  const creatorAccent = creatorDomain?.accentColor || '#3B82F6'
  
  const router = useRouter()
  const isOwner = currentUserId === creator?.id

  const [showMenu, setShowMenu] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isDeleted, setIsDeleted] = useState(false)
  
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [menuRef])

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this project? This action cannot be undone.')) return
    
    setIsDeleting(true)
    setShowMenu(false)
    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to delete')
      }
      setIsDeleted(true)
      toast.success('Project deleted successfully')
      router.refresh()
    } catch (err: any) {
      console.error(err)
      toast.error('Failed to delete project', { description: err.message })
    } finally {
      setIsDeleting(false)
    }
  }

  const normalizeUrl = (url?: string | null) => {
    if (!url) return '#'
    if (url.startsWith('http://') || url.startsWith('https://')) return url
    return `https://${url}`
  }

  const { isLiked: optimisticLiked, likeCount, toggleLike, isPending } = useOptimisticLike({
    projectId: project.id,
    initialIsLiked: isLiked,
    initialLikeCount: project.likes_count,
  })

  // Use real tech stack from project data
  const techStack = project.project_tech_stack?.map(t => t.tech) ?? []
  const displayTech = techStack.slice(0, 4)
  const overflowTech = techStack.length > 4 ? techStack.length - 4 : 0

  if (isDeleted) return null

  return (
    <>
    <div className={cn("group flex flex-col bg-[#1b1b20] border border-white/5 rounded-2xl shadow-[8px_8px_16px_rgba(0,0,0,0.5),-8px_-8px_16px_rgba(255,255,255,0.02)] overflow-hidden hover:scale-[1.01] transition-all duration-300", className)}>
      
      {/* Container: Image (Reverted to Flush) */}
      <div className="relative w-full h-[150px] md:h-[220px] bg-[#151518] overflow-hidden shrink-0">
        <Image
          src={project.image_url || '/placeholder-project.jpg'}
          alt={project.title}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
        />
        {/* Optional subtle gradient to prevent bright image from washing out bounds */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-60" />
        
        {/* Three-dot Options Menu for Owner */}
        {isOwner && (
          <div className="absolute top-3 right-3 z-10" ref={menuRef}>
            <button
              onClick={(e) => { e.preventDefault(); setShowMenu(!showMenu); }}
              className="w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm border border-white/10 flex items-center justify-center text-white/70 hover:text-white hover:bg-black/70 transition-all"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            
            {showMenu && (
              <div className="absolute right-0 mt-2 w-48 shiny-3d-card !p-0 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 border-white/20">
                <button
                  onClick={() => { setShowMenu(false); setShowEditModal(true); }}
                  className="w-full px-4 py-3 text-left flex items-center gap-3 text-[13px] text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <Edit className="w-4 h-4 text-[#00E5FF]" />
                  Edit Project
                </button>
                <div className="h-[1px] bg-white/5 w-full" />
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="w-full px-4 py-3 text-left flex items-center gap-3 text-[13px] text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  {isDeleting ? 'Deleting...' : 'Delete Project'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Container: Content */}
      <div className="p-6 flex-1 flex flex-col gap-4">
        
        {/* Title & Desc */}
        <div>
          <h3 className="font-lexend font-bold text-[15px] md:text-[20px] text-white tracking-wide mb-1 md:mb-2 line-clamp-1 transition-colors">
            {project.title}
          </h3>
          <p className="text-[12px] md:text-[14px] text-gray-400 line-clamp-2 leading-relaxed font-light">
            {project.description}
          </p>
        </div>

        {/* Tech Stack Pills */}
        <div className="flex flex-wrap gap-1.5 md:gap-2 mt-1">
          {techStack.map((tech, i) => (
            <span key={tech} className={cn(
              "px-2 md:px-3 py-1 md:py-1.5 text-[10px] md:text-[11px] font-bold tracking-widest uppercase bg-[#1b1b20] border border-[#00E5FF]/20 rounded-lg md:rounded-xl text-[#00E5FF] shadow-[inset_2px_2px_4px_rgba(0,0,0,0.4)]",
              i >= 3 ? "hidden md:inline-flex" : "inline-flex"
            )}>
              {tech}
            </span>
          ))}
          {overflowTech > 0 && techStack.length > 4 && (
            <span className="hidden md:inline-flex px-2 md:px-3 py-1 md:py-1.5 text-[10px] md:text-[11px] font-bold tracking-widest uppercase bg-[#1b1b20] border border-[#00E5FF]/20 rounded-lg md:rounded-xl text-[#00E5FF] shadow-[inset_2px_2px_4px_rgba(0,0,0,0.4)]">
              +{overflowTech}
            </span>
          )}
        </div>

        {/* Action Buttons Row */}
        <div className="flex flex-col gap-2 md:gap-3 mt-3 md:mt-4">
          <div className="grid grid-cols-3 gap-2 md:gap-3">
            <Link href={`/projects/${project.id}`}>
              <button className="w-full h-[36px] md:h-[44px] flex items-center justify-center text-[11px] md:text-[13px] font-bold tracking-wider text-white bg-[#1b1b20] border border-white/5 rounded-xl md:rounded-2xl shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] hover:scale-[1.02] transition-all relative overflow-hidden group/btn px-1">
                <span className="truncate relative z-10 w-full">View Detail</span>
              </button>
            </Link>
            
            <a href={normalizeUrl(project.live_url)} target="_blank" rel="noopener noreferrer" className={`w-full ${!project.live_url ? 'pointer-events-none opacity-50' : ''}`}>
              <button className="w-full h-[36px] md:h-[44px] flex items-center justify-center text-[11px] md:text-[13px] font-bold tracking-wider text-[#00E5FF] bg-[#1b1b20] border border-white/10 rounded-xl md:rounded-2xl shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] hover:border-[#00E5FF]/30 hover:scale-[1.02] transition-all relative overflow-hidden group/btn px-1">
                <span className="truncate relative z-10 w-full">Live View</span>
              </button>
            </a>

            <a href={normalizeUrl(project.github_url)} target="_blank" rel="noopener noreferrer" className={`w-full ${!project.github_url ? 'pointer-events-none opacity-50' : ''}`}>
              <button className="w-full h-[36px] md:h-[44px] flex items-center justify-center text-[11px] md:text-[13px] font-bold tracking-wider text-white bg-[#1b1b20] border border-white/10 rounded-xl md:rounded-2xl shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] hover:scale-[1.02] transition-all relative overflow-hidden group/btn px-1">
                <Github className="w-3 h-3 md:w-4 md:h-4 mr-1 shrink-0 relative z-10" />
                <span className="truncate relative z-10 hidden sm:inline-flex">GitHub</span>
                <span className="truncate relative z-10 sm:hidden">Code</span>
              </button>
            </a>
          </div>
          
          <Link href={`/profile/${creator?.id || '#'}`} className="w-full">
            <button className="w-full h-[40px] flex items-center justify-center text-[12px] md:text-[13px] font-bold tracking-wider text-[#0a0a0c] bg-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.3)] rounded-xl transition-all hover:bg-white">
              See Profile to collaborate
            </button>
          </Link>
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 md:px-6 py-3 md:py-4 border-t border-white/5 mt-auto flex items-center justify-between bg-[#151518]/50 overflow-hidden">
        {/* User Profile Navigation Image */}
        <Link href={`/profile/${creator?.id || '#'}`} className="flex items-center gap-2 group/profile min-w-0 flex-1">
          <div className="w-[28px] h-[28px] md:w-8 md:h-8 rounded-full border-2 border-[#00E5FF] overflow-hidden relative cursor-pointer group-hover/profile:scale-105 shrink-0 transition-transform shadow-[0_0_10px_rgba(0,229,255,0.2)]">
            {creator?.avatar_url ? (
                <Image src={creator.avatar_url} alt={creator?.full_name || 'User'} fill className="object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gray-800 text-[10px] text-white font-bold uppercase">
                {(creator?.full_name || 'U').charAt(0)}
              </div>
            )}
          </div>
          <span className="text-[11px] md:text-[14px] font-lexend font-medium text-gray-300 group-hover/profile:text-[#00E5FF] transition-colors truncate">
            {creator?.full_name || 'Unknown User'}
          </span>
          <span className="hidden md:inline-block ml-1 text-[9px] font-bold uppercase tracking-wider text-[#00E5FF]/70 bg-[#00E5FF]/10 px-1.5 py-0.5 rounded shadow-[inset_1px_1px_2px_rgba(0,0,0,0.5)] opacity-0 group-hover/profile:opacity-100 transition-opacity">
            Profile
          </span>
        </Link>
        
        {/* Likes Option */}
        <button 
          onClick={(e) => {
            e.preventDefault()
            toggleLike()
          }}
          disabled={isPending}
          className="flex items-center gap-2 group/like"
        >
          <Heart className={cn("w-[14px] h-[14px] transition-transform", optimisticLiked ? "fill-[#ec4899] text-[#ec4899] scale-110" : "text-[#ec4899] group-hover/like:scale-110 group-hover/like:fill-[#ec4899]/30")} strokeWidth={2.5} />
          <span className="text-[13px] font-medium text-gray-400">{likeCount}</span>
        </button>
      </div>
    </div>
    
    <SubmitProjectModal 
      isOpen={showEditModal} 
      onClose={() => setShowEditModal(false)}
      onSuccess={() => {
        setShowEditModal(false)
        toast.success('Project updated!')
        router.refresh()
      }}
      userId={currentUserId!}
      editData={project}
    />
    </>
  )
}

