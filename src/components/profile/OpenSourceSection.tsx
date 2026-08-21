'use client'

import React from 'react'
import { ExternalLink, GitBranch, Github, Code2, Globe } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { ShowMoreText } from '@/components/ui/ShowMoreText'

interface Contribution {
  id: string
  repo_name: string
  repo_url: string
  contribution_type: string
  description: string | null
  contributed_at: string | null
}

interface OpenSourceSectionProps {
  contributions: Contribution[]
  isOwner: boolean
  userId: string
}

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  bug_fix:      { label: 'Bug Fix',      color: '#EF4444' },
  feature:      { label: 'Feature',      color: '#22C55E' },
  documentation:{ label: 'Docs',         color: '#3B82F6' },
  design:       { label: 'Design',       color: '#8B5CF6' },
  tests:        { label: 'Tests',        color: '#F97316' },
  refactor:     { label: 'Refactor',     color: '#14B8A6' },
  other:        { label: 'Other',        color: '#6B7280' },
}

export default function OpenSourceSection({ contributions, isOwner, userId }: OpenSourceSectionProps) {
  if (contributions.length === 0 && !isOwner) return null

  return (
    <section className="profile-section-card shiny-3d-card p-5 sm:p-8 relative overflow-hidden group transition-all duration-500 font-['Manrope'] max-[400px]:!bg-[#1A2028]">
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/10 transition-colors">
              <Github className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-[16px] font-semibold md:font-medium text-white tracking-tight">Open Source</h2>
              <p className="text-[10px] font-bold md:font-medium text-gray-500 uppercase tracking-widest">Public Contributions</p>
            </div>
          </div>
          
          {isOwner && (
            <a
              href="/settings#opensource"
              className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-[11px] font-black text-white uppercase tracking-wider transition-all active:scale-95"
            >
              Add Contribution
            </a>
          )}
        </div>

        {contributions.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-center space-y-4 rounded-3xl bg-white/[0.01] border border-dashed border-white/5">
            <Code2 className="w-10 h-10 text-gray-700" />
            <div className="space-y-1">
              <p className="text-white font-bold">No contributions shared yet</p>
              <p className="text-xs text-gray-500 max-w-[220px]">Showcase your impact on the global developer ecosystem.</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {contributions.map((contrib) => {
              const typeConfig = TYPE_CONFIG[contrib.contribution_type] || TYPE_CONFIG.other
              return (
                <a
                  key={contrib.id}
                  href={contrib.repo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/card block py-5 border-b border-white/5 hover:bg-white/[0.01] transition-colors last:border-0"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2.5 mb-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: typeConfig.color }} />
                        <h3 className="text-[14px] sm:text-[16px] font-semibold md:font-medium text-white group-hover/card:text-white transition-colors truncate">
                          {contrib.repo_name}
                        </h3>
                      </div>

                      {contrib.description && (
                        <div className="mb-3">
                          <ShowMoreText 
                            text={contrib.description} 
                            className="text-[12px] sm:text-[13px] text-gray-400 leading-[1.6] group-hover/card:text-gray-300 transition-colors"
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-5">
                        <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                           {typeConfig.label}
                        </span>
                        {contrib.contributed_at && (
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
                            <Globe className="w-3 h-3" />
                            {new Date(contrib.contributed_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex-shrink-0 flex items-center gap-2 text-gray-500 group-hover/card:text-white transition-colors mt-2 sm:mt-0">
                       <span className="text-[11px] font-medium uppercase tracking-wider">View</span>
                       <ExternalLink className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </a>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}


