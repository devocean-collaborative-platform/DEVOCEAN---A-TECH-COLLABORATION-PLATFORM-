'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils/cn'
import { motion, AnimatePresence } from 'framer-motion'
import QualificationsSection from './QualificationsSection'
import ExperienceSection from './ExperienceSection'
import OpenSourceSection from './OpenSourceSection'
import ReviewsSection from './ReviewsSection'
import OpinionsPreview from './OpinionsPreview'
import ProjectsSection from './ProjectsSection'
import WorkspacesSection from './WorkspacesSection'

interface Props {
  userId: string
  isOwner: boolean
  currentUserId: string | undefined
  profile: any
  education: any[]
  certificates: any[]
  experience: any[]
  openSource: any[]
  projects: any[]
  reviews: any[]
  opinions: any[]
  workspaces?: any[]
  hobbies?: any[]
  initialTab: string
}

export default function ProfileContentSwitcher({
  userId,
  isOwner,
  currentUserId,
  profile,
  education,
  certificates,
  experience,
  openSource,
  projects,
  reviews,
  opinions,
  workspaces = [],
  hobbies = [],
  initialTab
}: Props) {
  const [currentTab, setCurrentTab] = useState(initialTab)

  const tabs = [
    { id: 'overview', label: 'Overview', color: 'bg-brand-cyan shadow-[0_0_15px_rgba(0,229,255,0.5)]' },
    { id: 'opinions', label: 'Opinions', color: 'bg-brand-purple shadow-[0_0_15px_rgba(163,82,255,0.5)]', count: opinions?.length || 0 },
    { id: 'projects', label: 'Projects', color: 'bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]', count: projects?.length || 0 },
    { id: 'workspaces', label: 'Workspaces', color: 'bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)]', count: workspaces?.length || 0 }
  ]

  return (
    <>
      {/* ── Tabs Navigation Switcher — Horizontally Scrollable ── */}
      <div className="mt-4 mb-8 w-full">
        {/* Scroll wrapper: scrollable on mobile, centered on desktop */}
        <div className="pb-1">
          <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-2 px-4 sm:px-6 py-2.5 rounded-[24px] bg-[#0a0a0a] border border-white/[0.05] shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-xl relative w-full sm:w-max mx-auto">
            {tabs.map((tab) => (
              <button 
                key={tab.id}
                onClick={() => {
                  setCurrentTab(tab.id)
                  // Optionally update URL without reload
                  window.history.replaceState(null, '', `?tab=${tab.id}`)
                }}
                className={cn(
                  "relative px-3 sm:px-4 py-1.5 group transition-all duration-300 whitespace-nowrap shrink-0",
                  currentTab === tab.id ? "text-white" : "text-gray-500 hover:text-gray-300"
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-lexend font-medium tracking-widest uppercase">
                    {tab.label}
                  </span>
                  {tab.count !== undefined && (
                    <span className={cn(
                      "text-[10px] font-black px-1.5 py-0.5 rounded-md transition-all duration-300",
                      currentTab === tab.id ? "bg-white/10 text-white" : "bg-white/5 text-gray-700"
                    )}>
                      {tab.count}
                    </span>
                  )}
                </div>
                
                {/* Underline Indicator */}
                {currentTab === tab.id && (
                  <motion.div 
                    layoutId="activeTabUnderline"
                    className={cn("absolute -bottom-1 left-0 right-0 h-[2px] rounded-full", tab.color)}
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {currentTab === 'overview' && (
              <div className="space-y-3">
                {/* About */}
                {profile.about && (
                  <section className="shiny-3d-card p-5 lg:p-6 group relative overflow-hidden">
                    <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
                    <div className="relative z-10">
                      <h2 className="text-[16px] font-medium text-white mb-5 flex items-center gap-3 tracking-wide">
                        <div className="w-4 h-4 rounded-full bg-[#a352ff] shadow-[0_0_12px_rgba(163,82,255,0.6)] border border-white/20"></div>
                        About
                      </h2>
                      <div className="text-gray-300/90 leading-[1.7] whitespace-pre-line text-[13px] md:text-[15px] font-medium" style={{ fontFamily: 'Manrope, sans-serif' }}>
                        {profile.about.length > 250 ? (
                          <div x-data="{ expanded: false }">
                            <p className="line-clamp-4" id={`about-${profile.id}`}>{profile.about}</p>
                            <button 
                              onClick={(e) => {
                                const el = document.getElementById(`about-${profile.id}`);
                                if(el) {
                                  el.classList.toggle('line-clamp-4');
                                  e.currentTarget.innerText = el.classList.contains('line-clamp-4') ? 'MORE' : 'LESS';
                                }
                              }}
                              className="text-emerald-400 font-bold mt-2 hover:underline text-xs tracking-widest uppercase"
                            >
                              MORE
                            </button>
                          </div>
                        ) : (
                          <p>{profile.about}</p>
                        )}
                      </div>
                    </div>
                  </section>
                )}

                {/* Hobbies / Extra Talents */}
                {hobbies.length > 0 && (
                  <section className="shiny-3d-card p-5 lg:p-6 group relative overflow-hidden font-lexend">
                    <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
                    <div className="relative z-10">
                      <h2 className="text-[16px] font-medium text-white mb-5 flex items-center gap-3 tracking-wide">
                        <div className="w-4 h-4 rounded-full bg-[#f43f5e] shadow-[0_0_12px_rgba(244,63,94,0.6)] border border-white/20"></div>
                        Beyond Code
                      </h2>
                      <div className="flex flex-col gap-4">
                        {hobbies.map((hobby, index) => (
                          <React.Fragment key={hobby.id}>
                            <div className="py-2">
                              <h3 className="text-sm font-medium text-gray-200">{hobby.title}</h3>
                              {hobby.description && (
                                <p className="text-[13px] text-gray-400 mt-1.5 leading-relaxed">{hobby.description}</p>
                              )}
                              {hobby.link_url && (
                                <a href={hobby.link_url} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-[12px] text-emerald-400 hover:text-emerald-300 transition-colors font-medium">
                                  {hobby.link_url}
                                </a>
                              )}
                            </div>
                            {index < hobbies.length - 1 && <div className="h-px w-full bg-gray-500/30" />}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </section>
                )}

                <QualificationsSection education={education} certificates={certificates} isOwner={isOwner} />
                
                <ExperienceSection experience={experience} isOwner={isOwner} />
                
                <OpenSourceSection contributions={openSource} isOwner={isOwner} userId={userId} />

                <div className="hidden lg:block">
                  <ReviewsSection
                    reviews={reviews}
                    profile={profile}
                    currentUserId={currentUserId}
                  />
                </div>
              </div>
            )}

            {currentTab === 'opinions' && (
              <OpinionsPreview opinions={opinions} userId={userId} isOwner={isOwner} />
            )}

            {currentTab === 'projects' && (
              <ProjectsSection
                projects={projects}
                isOwner={isOwner}
                currentUserId={currentUserId}
              />
            )}

            {currentTab === 'workspaces' && (
              <WorkspacesSection
                workspaces={workspaces}
                isOwner={isOwner}
                currentUserId={currentUserId}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </>
  )
}
