'use client'

import React from 'react'
import { Briefcase, Building2, Calendar, Layout } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface Experience {
  id: string
  company: string
  role: string
  start_date: string
  end_date: string | null
  is_current: boolean
  description: string | null
  tech_stack?: string[] | null
}

interface ExperienceSectionProps {
  experience: Experience[]
  isOwner: boolean
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

export default function ExperienceSection({ experience, isOwner }: ExperienceSectionProps) {
  if (experience.length === 0 && !isOwner) return null

  return (
    <section className="shiny-3d-card p-5 sm:p-8 group transition-all duration-500 relative overflow-hidden font-lexend">
      
      {/* Background Decorative Element */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-green-500/5 rounded-full blur-[100px] -mr-32 -mt-32 pointer-events-none"></div>

      <div className="relative z-10">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-[12px] sm:text-[16px] font-semibold md:font-medium text-foreground flex items-center gap-3 tracking-tight">
            <div className="w-2.5 h-2.5 sm:w-4 sm:h-4 rounded-full bg-green-500 shadow-[0_0_12px_rgba(34,197,94,0.3)] dark:shadow-[0_0_12px_rgba(34,197,94,0.6)] border border-[var(--card-border)]"></div>
            Professional Experience
          </h2>
          {isOwner && (
            <a href="/settings#role" className="text-[11px] font-bold text-green-500/80 uppercase tracking-widest transition-colors">
              Update History
            </a>
          )}
        </div>

        {experience.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-4 border-2 border-dashed border-white/5 rounded-2xl bg-white/[0.01]">
            <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
              <Briefcase className="w-6 h-6 text-gray-600" />
            </div>
            <p className="text-sm text-gray-500 max-w-[200px]">Detail your career path and key contributions.</p>
          </div>
        ) : (
          <div className="space-y-6 relative">
            {/* Timeline Line */}
            <div className="absolute left-[18px] sm:left-[23px] top-6 bottom-6 w-px bg-gradient-to-b from-green-500/50 via-white/10 to-transparent pointer-events-none"></div>

            {experience.map((exp, index) => (
              <React.Fragment key={exp.id}>
                <div className="relative pl-11 sm:pl-14 group/item">
                  {/* Timeline Node */}
                  <div className={cn(
                    "absolute left-0 top-0 w-8 h-8 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl border transition-all duration-300 flex items-center justify-center z-10",
                    exp.is_current 
                      ? "bg-[var(--card-bg)] border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.1)]" 
                      : "bg-[var(--card-bg)] border-[var(--card-border)] group-hover/item:border-green-500/50 shadow-[4px_4px_10px_rgba(0,0,0,0.05)] dark:shadow-[4px_4px_10px_rgba(0,0,0,0.8)]"
                  )}>
                    <Building2 className={cn(
                      "w-4 h-4 sm:w-6 sm:h-6 transition-colors",
                      exp.is_current ? "text-green-500" : "text-muted-foreground group-hover/item:text-green-500/70"
                    )} />
                  </div>

                  <div className={cn(
                    "p-4 sm:p-5 rounded-md transition-all duration-300 relative overflow-hidden bg-transparent border-none",
                    exp.is_current 
                      ? "shadow-none" 
                      : "shadow-none"
                  )}>
                    {exp.is_current && (
                      <div className="absolute top-0 right-0 p-4">
                        <span className="text-[9px] font-black tracking-[0.2em] text-green-500 bg-green-500/10 px-2.5 py-1 rounded-full border border-green-500/20 uppercase">
                          Active Now
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col gap-1 mb-4">
                      <h3 className="text-foreground font-semibold md:font-medium text-[12px] sm:text-lg tracking-tight group-hover/item:text-green-500 transition-colors">
                        {exp.role}
                      </h3>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                        <span className="text-[11px] sm:text-[13px] font-bold text-muted-foreground">{exp.company}</span>
                        <div className="hidden sm:block w-1 h-1 rounded-full bg-[var(--card-border)]"></div>
                        <div className="flex items-center gap-1.5 text-[9px] sm:text-[11px] font-bold text-muted-foreground/60 uppercase tracking-widest">
                          <Calendar className="w-2.5 h-2.5 opacity-40" />
                          {formatDate(exp.start_date)} — {exp.is_current ? 'Present' : exp.end_date ? formatDate(exp.end_date) : ''}
                        </div>
                      </div>
                    </div>

                    {exp.description && (
                      <div className="space-y-3">
                        {exp.description.split('\n').filter(Boolean).map((line, i) => (
                          <div key={i} className="flex items-start gap-3">
                            <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-green-500/40 shrink-0 group-hover/item:bg-green-500 transition-colors"></div>
                            <p className="text-muted-foreground text-[11px] sm:text-sm leading-[1.6] sm:leading-relaxed group-hover/item:text-foreground transition-all duration-300">
                              {line}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {exp.tech_stack && exp.tech_stack.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {exp.tech_stack.map(tech => (
                          <span key={tech} className="px-2.5 py-1 rounded bg-white/5 text-[10px] sm:text-[11px] text-gray-300 font-semibold uppercase tracking-wider">
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                {index < experience.length - 1 && <div className="h-px w-full bg-gray-500/20 my-4 ml-11 sm:ml-14" />}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}


