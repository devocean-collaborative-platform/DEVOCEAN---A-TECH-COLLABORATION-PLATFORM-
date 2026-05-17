'use client'

import React from 'react'
import Link from 'next/link'
import { Briefcase, ExternalLink, Activity, CheckCircle2, Lock } from 'lucide-react'
import { getDomainBySlug } from '@/constants/domains'
import { cn } from '@/lib/utils/cn'

interface Workspace {
  id: string
  name: string
  tech_domain: string
  workspace_status: string
}

interface WorkspacesSectionProps {
  workspaces: Workspace[]
  isOwner: boolean
  currentUserId?: string
}

export default function WorkspacesSection({ workspaces, isOwner, currentUserId }: WorkspacesSectionProps) {
  if (workspaces.length === 0) {
    return (
      <section className="relative py-12 px-2 overflow-hidden">
        <div className="relative group p-1 rounded-[32px] overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-white/5 to-white/[0.02]" />
          <div className="relative bg-[#0a0a0c]/80 backdrop-blur-xl rounded-[31px] py-20 flex flex-col items-center justify-center border border-white/5">
            <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-[#00e5ff]">
              <Briefcase className="w-6 h-6" />
            </div>
            <p className="text-gray-500 font-lexend">No workspaces joined yet.</p>
          </div>
        </div>
      </section>
    )
  }

  // For non-owners, "Go to Workspace" takes them to their own workspace hub.
  // For owners, it deep-links to the specific workspace.
  const getWorkspaceHref = (wsId: string) => {
    if (isOwner) return `/active-team/${wsId}`
    // Visitor is taken to their own workspace hub — the server guards access anyway.
    return `/active-team`
  }

  return (
    <section className="relative py-12 px-2 overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-brand-purple/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-10 gap-4">
          <div>
            <h2 className="text-2xl font-lexend font-light text-white tracking-tight flex items-center gap-3">
              <span className="p-2 rounded-xl bg-white/5 border border-white/10">💼</span> 
              Team <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-brand-purple">Workspaces</span>
            </h2>
            <p className="text-gray-500 text-sm mt-2 font-lexend">
              {isOwner
                ? 'A timeline of collaborative project engineering and system development.'
                : 'Teams this developer is currently collaborating in.'}
            </p>
          </div>

          {/* Non-owner badge */}
          {!isOwner && currentUserId && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-lexend font-bold uppercase tracking-widest">
              <Lock className="w-3 h-3" />
              View Only
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {workspaces.map((ws) => {
            const domain = getDomainBySlug(ws.tech_domain)
            const accent = domain?.accentColor || '#3B82F6'
            const isActive = ws.workspace_status === 'active'

            return (
              <div 
                key={ws.id}
                className="group relative rounded-3xl bg-[#0d0d11]/60 border border-white/5 p-6 backdrop-blur-xl transition-all duration-300 hover:border-white/10 hover:shadow-[0_20px_50px_rgba(0,0,0,0.5)] hover:-translate-y-1 flex flex-col justify-between"
              >
                {/* Neon glow effect on hover */}
                <div 
                  className="absolute -inset-px rounded-3xl bg-gradient-to-r opacity-0 transition-opacity duration-300 group-hover:opacity-10 pointer-events-none"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${accent}, transparent)`
                  }}
                />

                <div className="flex items-start gap-4">
                  {/* Domain Badge/Icon */}
                  <div 
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-bold shrink-0 shadow-lg border border-white/5 relative"
                    style={{ 
                      backgroundColor: `${accent}12`, 
                      color: accent,
                      boxShadow: `0 0 20px ${accent}10`
                    }}
                  >
                    {domain?.icon || '🔧'}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1.5">
                      <span 
                        className="px-2 py-0.5 rounded text-[9px] font-lexend font-black uppercase tracking-wider border"
                        style={{ 
                          backgroundColor: `${accent}10`, 
                          color: accent, 
                          borderColor: `${accent}20`
                        }}
                      >
                        {domain?.name || ws.tech_domain}
                      </span>

                      {/* Status pill */}
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-lexend font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <Activity className="w-2.5 h-2.5 animate-pulse" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-lexend font-black uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          Completed
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-lexend font-bold text-white group-hover:text-brand-cyan transition-colors truncate">
                      {ws.name}
                    </h3>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between">
                  <span className="text-[10px] text-gray-500 font-medium font-lexend tracking-widest uppercase">
                    {isActive ? 'Ongoing collaboration' : 'Completed contract'}
                  </span>

                  {isOwner ? (
                    /* Owner: deep-link to their specific workspace */
                    <Link 
                      href={`/active-team/${ws.id}`}
                      className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#00e5ff] hover:text-white transition-colors group/link"
                    >
                      Go To Workspace
                      <ExternalLink className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
                    </Link>
                  ) : currentUserId ? (
                    /* Authenticated non-owner: go to their own workspace hub */
                    <Link 
                      href="/active-team"
                      className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white transition-colors group/link"
                      title="Open your own workspace hub"
                    >
                      My Workspace
                      <ExternalLink className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
                    </Link>
                  ) : (
                    /* Unauthenticated visitor: prompt sign in */
                    <Link 
                      href="/sign-in"
                      className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gray-600 hover:text-gray-400 transition-colors"
                    >
                      Sign in
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
