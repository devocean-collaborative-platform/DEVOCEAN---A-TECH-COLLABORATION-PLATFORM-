'use client'

import React from 'react'
import Image from 'next/image'
import { GraduationCap, BadgeCheck, Calendar, BookOpen } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface Education {
  id: string
  institution: string
  degree: string | null
  field: string | null
  start_year: number | null
  end_year: number | null
  is_current: boolean
}

interface Certificate {
  id: string
  title: string
  description: string | null
  image_url: string | null
  issuer: string | null
  duration: string | null
  issued_at: string | null
}

interface QualificationsSectionProps {
  education: Education[]
  certificates: Certificate[]
  isOwner: boolean
}

export default function QualificationsSection({ education, certificates, isOwner }: QualificationsSectionProps) {
  if (education.length === 0 && certificates.length === 0 && !isOwner) return null

  return (
    <section className="profile-section-card shiny-3d-card p-5 sm:p-8 group transition-all duration-500 relative overflow-hidden font-['Manrope'] max-[400px]:!bg-[#1A2028]">
      {/* Subtle top-left light source reflection */}
      <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
      
      {/* Decorative Glows */}
      <div className="absolute -top-24 -right-24 w-48 h-48 bg-yellow-500/10 rounded-full blur-[80px] opacity-50 pointer-events-none"></div>
      <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-purple-500/10 rounded-full blur-[80px] opacity-50 pointer-events-none"></div>
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-[12px] sm:text-[16px] font-semibold md:font-medium text-white flex items-center gap-3 tracking-tight">
            <div className="w-2.5 h-2.5 sm:w-4 sm:h-4 rounded-full bg-yellow-500 shadow-[0_0_12px_rgba(234,179,8,0.6)] border border-white/20"></div>
            Qualifications
          </h2>
          {isOwner && (
            <a href="/settings#role" className="text-[11px] font-bold text-yellow-500/80 uppercase tracking-widest transition-colors">
              Edit Qualifications
            </a>
          )}
        </div>

        {education.length === 0 && certificates.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-4 border-2 border-dashed border-white/5 rounded-2xl bg-white/[0.01]">
            <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-gray-600" />
            </div>
            <p className="text-sm text-gray-500 max-w-[200px]">Highlight your academic journey and earned certifications.</p>
          </div>
        ) : (
          <div className="space-y-10 relative">
            {/* Vertical Timeline Line */}
            <div className="absolute left-[15px] sm:left-[19px] top-4 bottom-4 w-px bg-gradient-to-b from-yellow-500/50 via-white/10 to-transparent"></div>

            {/* Combined Education & Logic */}
            <div className="space-y-10">
              {education.map((edu) => (
                <div key={edu.id} className="relative pl-9 sm:pl-12 group/item">
                  {/* Timeline Point */}
                  <div className="absolute left-0 top-1 w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#1b1b20] border border-yellow-500/30 flex items-center justify-center z-10 group-hover/item:border-yellow-500 transition-colors shadow-[4px_4px_10px_rgba(0,0,0,0.8),-2px_-2px_10px_rgba(255,255,255,0.02)]">
                    <GraduationCap className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-yellow-500/80 group-hover/item:text-yellow-500 transition-colors" />
                  </div>
                  
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="font-semibold md:font-medium text-white text-[12px] sm:text-[16px] leading-tight">
                          {edu.degree}{edu.field ? ` in ${edu.field}` : ''}
                        </h3>
                        <span className="inline-flex items-center gap-1 text-[8px] sm:text-[10px] font-black text-[#22c55e] bg-[#22c55e]/10 px-1.5 py-0.5 rounded-md border border-[#22c55e]/20 tracking-tighter">
                          <BadgeCheck className="w-2 h-2 sm:w-3 sm:h-3" /> VERIFIED
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-sm text-gray-400 font-medium">{edu.institution}</p>
                    </div>
                    
                    <div className="flex items-center gap-1.5 text-[10px] sm:text-[12px] font-bold text-gray-500 bg-white/5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full border border-white/5 self-start md:self-center transition-colors group-hover/item:bg-white/10">
                      <Calendar className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 opacity-50" />
                      {edu.start_year} — {edu.is_current ? 'PRESENT' : edu.end_year}
                    </div>
                  </div>
                </div>
              ))}

              {/* Certificates */}
              {certificates.map((cert) => (
                <div key={cert.id} className="relative pl-10 sm:pl-12 group/item">
                  {/* Timeline Point */}
                  <div className="absolute left-0 top-1 w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#1b1b20] border border-blue-500/30 flex items-center justify-center z-10 group-hover/item:border-blue-500 transition-colors shadow-[4px_4px_10px_rgba(0,0,0,0.8),-2px_-2px_10px_rgba(255,255,255,0.02)]">
                    <BadgeCheck className="w-4 h-4 sm:w-5 sm:h-5 text-blue-500/80 group-hover/item:text-blue-500 transition-colors" />
                  </div>

                  <div className="flex flex-col md:flex-row gap-6 p-5 rounded-md bg-[#1b1b20] border border-white/5 group-hover/item:border-white/10 group-hover/item:-translate-y-1 transition-all shadow-[inset_1px_1px_2px_rgba(255,255,255,0.02),6px_6px_12px_rgba(0,0,0,0.5)]">
                    {cert.image_url ? (
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-white/10 shrink-0 shadow-2xl relative transition-transform">
                        <Image src={cert.image_url} alt={cert.title} fill className="object-cover" />
                      </div>
                    ) : (
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center shrink-0">
                        <BadgeCheck className="w-6 h-6 sm:w-8 sm:h-8 text-white/20" />
                      </div>
                    )}
                    
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between gap-4">
                        <h3 className="font-semibold md:font-medium text-white text-[12px] sm:text-[15px] leading-snug">{cert.title}</h3>
                        <span className="text-[9px] sm:text-[10px] font-bold md:font-medium text-blue-400 bg-blue-400/10 px-1.5 py-0.5 rounded-md border border-blue-400/20 tracking-tighter whitespace-nowrap">
                          CERTIFICATE
                        </span>
                      </div>
                      <p className="text-[13px] sm:text-sm text-gray-400 font-medium">{cert.issuer}</p>
                      {cert.issued_at && (
                        <p className="text-[10px] sm:text-[11px] font-bold text-gray-600 uppercase tracking-widest pt-1">
                          Issued {new Date(cert.issued_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}


