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
    <section className="relative py-12 px-2 overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand-cyan/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-brand-purple/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-10 gap-4">
          <div>
            <h2 className="text-2xl font-lexend font-light text-white tracking-tight flex items-center gap-3">
              <span className="p-2 rounded-xl bg-white/5 border border-white/10">🚀</span> 
              Featured <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-brand-cyan to-brand-purple">Projects</span>
            </h2>
            <p className="text-gray-500 text-sm mt-2 font-lexend">Showcasing technical excellence and collaborative impact.</p>
          </div>
          
          {isOwner && (
            <button
              onClick={() => setModalOpen(true)}
              className="group relative flex items-center gap-2 text-sm font-lexend font-medium text-white px-6 py-3 rounded-full overflow-hidden transition-all active:scale-95"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-brand-purple to-brand-cyan opacity-80 group-hover:opacity-100 transition-opacity" />
              <div className="absolute inset-[1px] bg-black rounded-full" />
              <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <Plus className="w-4 h-4 relative z-10" /> 
              <span className="relative z-10">Add Project</span>
            </button>
          )}
        </div>

        {localProjects.length === 0 ? (
          <div className="relative group p-1 rounded-[32px] overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-white/5 to-white/[0.02]" />
            <div className="relative bg-[#0a0a0c]/80 backdrop-blur-xl rounded-[31px] py-20 flex flex-col items-center justify-center border border-white/5">
              <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                <Plus className="w-6 h-6 text-gray-600" />
              </div>
              <p className="text-gray-500 font-lexend">No projects shared yet.</p>
              {isOwner && (
                <button onClick={() => setModalOpen(true)} className="mt-4 text-brand-cyan font-lexend text-sm hover:underline">
                  Start your journey by adding one
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
            {localProjects.map((project) => {
              const domain = getDomainBySlug(project.tech_domain)
              const accent = domain?.accentColor || '#00e5ff'

              return (
                <div 
                  key={project.id} 
                  className="group relative flex flex-col bg-[#161616] rounded-[24px] border border-white/5 overflow-hidden transition-all duration-500 hover:shadow-[0_20px_40px_-10px_rgba(255,255,255,0.05)] hover:-translate-y-2"
                >
                  {/* Thumbnail Section (Top) */}
                  <div className="relative w-full h-52 overflow-hidden">
                    {project.image_url ? (
                      <Image
                        src={project.image_url}
                        alt={project.title}
                        fill
                        className="object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gray-50">
                         <div className="text-4xl filter grayscale group-hover:grayscale-0 transition-all duration-500">{domain?.icon || '🔧'}</div>
                      </div>
                    )}
                    
                    {/* Domain Tag Overlay */}
                    <div className="absolute top-4 left-4 z-20">
                      <div 
                        className="px-3 py-1 rounded-lg text-[10px] font-lexend font-bold uppercase tracking-widest border backdrop-blur-md shadow-sm"
                        style={{ 
                          backgroundColor: `${accent}10`, 
                          color: accent, 
                          borderColor: `${accent}20`
                        }}
                      >
                        {domain?.name || project.tech_domain}
                      </div>
                    </div>
                  </div>

                  {/* Content Section (Bottom) */}
                  <div className="flex-1 p-6 flex flex-col justify-between relative z-10">
                    <div>
                      <h3 className="text-lg font-lexend font-bold text-white group-hover:text-brand-cyan transition-colors duration-300 mb-2">
                        {project.title}
                      </h3>
                      
                      <p className="text-gray-300 font-lexend text-[10px] leading-relaxed line-clamp-3 mb-6">
                        {project.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-5 border-t border-white/10">
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5 text-gray-400">
                          <Heart className="w-4 h-4 text-[#FF0000]" fill="#FF0000" />
                          <span className="text-[10px] font-lexend font-medium text-gray-500">{project.likes_count}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-gray-400">
                          <Eye className="w-4 h-4 text-[#00FF00]" />
                          <span className="text-[10px] font-lexend font-medium text-gray-500">{project.view_count}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {project.github_url && (
                          <a 
                            href={project.github_url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="p-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all shadow-sm"
                          >
                            <Github className="w-4 h-4 fill-white" />
                          </a>
                        )}
                        <Link href={`/projects/${project.id}`} className="group/btn relative inline-flex items-center justify-center px-5 py-2 rounded-xl bg-black border border-white/10 text-white font-lexend font-bold text-[10px] uppercase tracking-widest overflow-hidden transition-all hover:bg-brand-cyan active:scale-95 shadow-lg">
                          Details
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

