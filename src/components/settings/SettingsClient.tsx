"use client"

import { useState, useEffect } from 'react'
import { cn } from '@/lib/utils/cn'
import { User, Share2, Cpu, Briefcase, GitBranch, Bookmark, CreditCard, Bell, Shield, HelpCircle, Palette, ChevronRight, ChevronLeft } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { AnimatedIcon } from '@/components/ui/AnimatedIcon'

import SettingsIdentityForm from '@/components/settings/SettingsIdentityForm'
import SettingsAboutForm from '@/components/settings/SettingsAboutForm'
import SettingsTechForm from '@/components/settings/SettingsTechForm'
import SettingsExperienceForm from '@/components/settings/SettingsExperienceForm'
import SettingsQualificationsForm from '@/components/settings/SettingsQualificationsForm'
import SettingsOpenSourceForm from '@/components/settings/SettingsOpenSourceForm'
import SettingsSocialForm from '@/components/settings/SettingsSocialForm'
import SettingsSavedProfiles from '@/components/settings/SettingsSavedProfiles'
import SettingsBilling from '@/components/settings/SettingsBilling'
import SettingsAppearanceForm from '@/components/settings/SettingsAppearanceForm'
import SettingsNotifications from '@/components/settings/SettingsNotifications'
import SettingsPrivacy from '@/components/settings/SettingsPrivacy'
import SettingsSecurity from '@/components/settings/SettingsSecurity'
import SettingsHelp from '@/components/settings/SettingsHelp'
import SettingsFollowing from '@/components/settings/SettingsFollowing'


const NAV_ITEMS = [
  { id: 'identity',    label: 'Identity',              iconSrc: 'https://cdn.lordicon.com/bhfjfgqz.json' },
  { id: 'role',        label: 'Role & Experience',     iconSrc: 'https://cdn.lordicon.com/tyounuzx.json' },
  { id: 'opensource',  label: 'Open Source',           iconSrc: 'https://cdn.lordicon.com/fqrjldna.json' },
  { id: 'links',       label: 'External Links',        iconSrc: 'https://cdn.lordicon.com/nocovwne.json' },
  { id: 'following',   label: 'Following',             iconSrc: 'https://cdn.lordicon.com/kthelypq.json' },
  { id: 'saved',       label: 'Saved Profiles',        iconSrc: 'https://cdn.lordicon.com/zpxybbhl.json' },
  { id: 'notifications', label: 'Notifications',       iconSrc: 'https://cdn.lordicon.com/lupuorrc.json' },
  { id: 'privacy',     label: 'Privacy',               iconSrc: 'https://cdn.lordicon.com/khheayfj.json' },
  { id: 'billing',     label: 'Billing & Plan',        iconSrc: 'https://cdn.lordicon.com/ofwpzftr.json' },
  { id: 'security',    label: 'Account Security',      iconSrc: 'https://cdn.lordicon.com/wzwygmng.json' },
  { id: 'help',        label: 'Help & Support',        iconSrc: 'https://cdn.lordicon.com/osuxyevn.json' },
]

interface SettingsClientProps {
  profile: any
  techStack: any[]
  skills: any[]
  education: any[]
  certificates: any[]
  experience: any[]
  openSource: any[]
  languages: any[]
  hobbies: any[]
  subscription: any
  userRole?: 'developer' | 'client' | 'admin'
}

export default function SettingsClient({
  profile: initialProfile, techStack, skills, education, certificates, experience, openSource, languages, hobbies, subscription, userRole
}: SettingsClientProps) {
  const [activeSection, setActiveSection] = useState('identity')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [localProfile, setLocalProfile] = useState(initialProfile)

  // Hide following tab for developers — only clients and admins can follow
  const visibleNavItems = NAV_ITEMS.filter(item => {
    if (item.id === 'following' && userRole === 'developer') return false
    return true
  })

  // Sync local profile if prop changes (e.g. on router.refresh())
  useEffect(() => {
    setLocalProfile(initialProfile)
  }, [initialProfile])

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024)
      if (window.innerWidth >= 1024) {
        setIsSidebarOpen(true) // Always open on desktop
      } else {
        setIsSidebarOpen(false) // Hidden by default on mobile
      }
    }
    
    // Initial check
    handleResize()
    
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const handleNavClick = (id: string) => {
    setActiveSection(id)
    if (isMobile) {
      setIsSidebarOpen(false)
    }
  }

  const handleProfileUpdate = (updates: any) => {
    setLocalProfile((prev: any) => ({ ...prev, ...updates }))
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'identity':
        return (
          <div className="space-y-8 pb-20">
            <SettingsIdentityForm profile={localProfile} />
            <SettingsAboutForm profile={localProfile} />
          </div>
        )
      case 'role':
        return (
          <div className="space-y-8">
            <SettingsTechForm techStack={techStack} skills={skills} languages={languages} hobbies={hobbies} userId={localProfile.id} />
            <SettingsExperienceForm experience={experience} userId={localProfile.id} />
            <SettingsQualificationsForm education={education} certificates={certificates} userId={localProfile.id} />
          </div>
        )
      case 'opensource':
        return (
          <SettingsOpenSourceForm 
            contributions={openSource} 
            userId={localProfile.id}
            github_username={localProfile.github_username}
            github_stars={localProfile.github_stars}
            github_contributions={localProfile.github_contributions}
            github_verified={localProfile.github_verified}
            developerPlan={localProfile.developer_plan}
          />
        )
      case 'links':
        return <SettingsSocialForm profile={localProfile} />
      case 'following':
        return <SettingsFollowing clerkId={localProfile.clerk_id} supabaseId={localProfile.id} />
      case 'saved':
        return <SettingsSavedProfiles userId={localProfile.id} />

      case 'notifications':
        return (
          <SettingsNotifications 
            userId={localProfile.id} 
            initialSettings={localProfile} 
            onUpdate={handleProfileUpdate}
          />
        )
      case 'privacy':
        return (
          <SettingsPrivacy 
            userId={localProfile.id} 
            initialSettings={localProfile} 
            onUpdate={handleProfileUpdate}
          />
        )
      case 'billing':
        return <SettingsBilling subscription={subscription} />
      case 'security':
        return <SettingsSecurity userId={localProfile.id} initialSettings={localProfile} />
      case 'help':
        return <SettingsHelp />
      default:
        return null
    }
  }

  return (
    <div className="flex gap-0 xl:gap-8 min-h-[70vh] relative">
      
      {/* Mobile Sidebar Toggle Tab */}
      {isMobile && (
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="fixed left-0 top-1/2 -translate-y-1/2 w-[24px] h-[56px] rounded-r-lg bg-[rgba(0,212,255,0.35)] backdrop-blur-md z-[250] flex items-center justify-center border border-l-0 border-[rgba(0,212,255,0.5)] shadow-[0_0_15px_rgba(0,212,255,0.2)] hover:bg-[rgba(0,212,255,0.45)] transition-colors"
          style={{ zIndex: 250 }}
        >
          {isSidebarOpen ? (
            <ChevronLeft className="w-3.5 h-3.5 text-white" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-white" />
          )}
        </button>
      )}

      {/* Sidebar Overlay (Mobile only) */}
      <AnimatePresence>
        {isMobile && isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 z-[190] bg-black/40"
          />
        )}
      </AnimatePresence>

      {/* Sidebar Nav */}
      <AnimatePresence initial={false}>
        {(isSidebarOpen || !isMobile) && (
          <motion.aside
            initial={isMobile ? { x: -300 } : undefined}
            animate={isMobile ? { x: 0 } : undefined}
            exit={isMobile ? { x: -300 } : undefined}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className={cn(
              "shrink-0 overflow-y-auto",
              isMobile 
                ? "fixed left-0 top-[52px] h-[calc(100vh-52px)] w-[85vw] max-w-[280px] bg-[rgba(10,10,10,0.98)] border-r border-white/[0.08] z-[200] p-4 shadow-2xl" 
                : "w-56 xl:w-[280px] block"
            )}
          >
            <div className={cn(!isMobile && "sticky top-28")}>
              <h2 className="text-xl xl:text-2xl font-bold text-foreground flex items-center gap-2 mb-6 xl:mb-8 font-lexend">
                <div className="w-8 h-8 rounded-lg bg-brand-purple/10 flex items-center justify-center">
                  <User className="w-4 h-4 text-brand-purple" />
                </div>
                Settings
              </h2>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3 px-2">Account Settings</p>
              <nav className="space-y-1">
                {visibleNavItems.map(({ id, label, iconSrc }) => (
                  <button
                    key={id}
                    onClick={() => handleNavClick(id)}
                    className={cn(
                      'w-full flex items-center gap-3 rounded-xl font-medium transition-all text-left group font-mona',
                      // Desktop padding: px-3 py-2.5, Mobile/Tablet padding: py-[14px] px-[20px]
                      isMobile ? 'px-[20px] py-[14px] text-[15px]' : 'px-4 py-3 text-sm',
                      activeSection === id
                        ? 'bg-[var(--card-bg)] border-l-[3px] border-l-brand-purple border-y border-r border-[var(--card-border)] text-foreground shadow-[4px_4px_10px_rgba(0,0,0,0.1)] dark:shadow-[4px_4px_10px_rgba(0,0,0,0.5)]'
                        : 'text-muted-foreground hover:bg-white/5 border-l-[3px] border-transparent border-y border-r border-transparent'
                    )}
                  >
                    <AnimatedIcon src={iconSrc} size={20} colors={activeSection === id ? "primary:#8B5CF6,secondary:#8B5CF6" : "primary:#a0a0a0,secondary:#a0a0a0"} />
                    {label}
                  </button>
                ))}
              </nav>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Form Area */}
      <main 
        className={cn(
          "flex-1 min-w-0 transition-all duration-300",
          (isMobile && isSidebarOpen) ? "blur-[4px] opacity-60 pointer-events-none" : "blur-0 opacity-100"
        )}
      >
        {renderSection()}
      </main>
    </div>
  )
}

