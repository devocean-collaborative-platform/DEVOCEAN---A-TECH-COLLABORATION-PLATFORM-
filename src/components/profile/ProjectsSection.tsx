'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Plus, ExternalLink, Github, Eye, Heart } from 'lucide-react'
import { getDomainBySlug } from '@/constants/domains'
import { cn } from '@/lib/utils/cn'
import SubmitProjectModal from '@/components/profession/SubmitProjectModal'

interface Project {
  id: string
  title: string
  description: string
  image_url: string | null
  live_url: string | null
  github_url: string | null
  tech_domain: string
  project_type: string
  view_count: number
  likes_count: number
  creator: {
    id: string
    full_name: string
    avatar_url: string | null
    primary_domain: string | null
  }
}

interface ProjectsSectionProps {
  projects: Project[]
  isOwner: boolean
  currentUserId: string | undefined
}

export default function ProjectsSection({ projects, isOwner, currentUserId }: ProjectsSectionProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [localProjects, setLocalProjects] = useState(projects)

  if (localProjects.length === 0 && !isOwner) return null

  return (
    <section className="shiny-3d-card p-6 group relative overflow-hidden">
      {/* Subtle top-left light source reflection */}
      <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
      
      <div className="relative z-10">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-sm font-semibold text-white/50 uppercase tracking-widest flex items-center gap-2 text-glow">
          <span>🚀</span> Featured Projects
        </h2>
        {isOwner && (
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.5 text-xs font-semibold text-purple-400 border border-purple-500/30 px-4 py-2 rounded-full transition-all bg-purple-500/5 shadow-[0_0_15px_rgba(168,85,247,0.1)] active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" /> Add Project
          </button>
        )}
      </div>

      {localProjects.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-sm border border-dashed border-white/10 rounded-xl bg-black/20">
          No projects shared yet.{' '}
          {isOwner && (
            <button onClick={() => setModalOpen(true)} className="text-purple-400">
              Add your first project
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {localProjects.map((project) => {
            const domain = getDomainBySlug(project.tech_domain)
            const accent = domain?.accentColor || '#3B82F6'

            return (
              <div key={project.id} className="group flex flex-col shiny-3d-card border-none transition-all duration-500">
                {/* Subtle top-left reflection for individual card */}
                <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>

                {/* Thumbnail */}
                <div className="relative h-40 bg-[#1b1b20] overflow-hidden rounded-t-xl z-10">
                  {project.image_url ? (
                    <Image
                      src={project.image_url}
                      alt={project.title}
                      fill
                      className="object-cover transition-transform duration-500 opacity-80"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-3xl"
                      style={{ background: `radial-gradient(circle at center, ${accent}12, transparent)` }}
                    >
                      {domain?.icon || '🔧'}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#121214] to-transparent opacity-60" />

                  {/* Domain tag */}
                  <div
                    className="absolute top-3 left-3 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm border backdrop-blur-md"
                    style={{ color: accent, borderColor: `${accent}40`, backgroundColor: `${accent}15` }}
                  >
                    {domain?.name || project.tech_domain}
                  </div>
                </div>

                <div className="p-4 sm:p-5 flex flex-col flex-1 relative z-10">
                   <h3 className="font-bold text-white text-[15px] sm:text-sm line-clamp-1 mb-1.5 transition-colors">{project.title}</h3>
                  <p className="text-gray-500 text-[12px] sm:text-xs line-clamp-2 leading-relaxed mb-6 flex-1">{project.description}</p>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 text-gray-500 text-[10px] font-medium tracking-wide">
                      <span className="flex items-center gap-1"><Heart className="w-3 h-3 text-gray-600" /> {project.likes_count}</span>
                      <span className="flex items-center gap-1"><Eye className="w-3 h-3 text-gray-600" /> {project.view_count}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {project.github_url && (
                        <a href={project.github_url} target="_blank" rel="noopener noreferrer"
                          className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#1b1b20] border border-white/5 text-gray-400 transition-all shadow-[inset_1px_1px_2px_rgba(255,255,255,0.02),2px_2px_4px_rgba(0,0,0,0.5)]">
                          <Github className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <Link href={`/projects/${project.id}`}>
                        <button className="text-[10px] font-bold uppercase tracking-widest px-4 py-2 rounded-lg border border-white/5 bg-gradient-to-br from-[#1a1a1c] to-[#000000] text-gray-300 transition-all shadow-[inset_1px_1px_2px_rgba(255,255,255,0.05),2px_2px_5px_rgba(0,0,0,0.8)] active:scale-95">
                          Detail
                        </button>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {isOwner && currentUserId && (
        <SubmitProjectModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSuccess={() => {
            setModalOpen(false)
            window.location.reload()
          }}
          userId={currentUserId}
        />
      )}
      </div>
    </section>
  )
}

