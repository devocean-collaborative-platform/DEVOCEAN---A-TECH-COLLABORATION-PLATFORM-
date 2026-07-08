"use client"

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { 
  ArrowLeft, LayoutDashboard, FolderKanban, 
  Users, Folder, MessageSquare, ShieldCheck, Scale,
  UserMinus, Crown, MessageCircle, Settings, Archive,
  Save, FileText, ClipboardList, Search,
  PanelLeftClose, PanelLeftOpen, X, Video, ExternalLink, ArrowUpRight,
  Target, Settings2, LogOut, AlertTriangle, ShieldAlert, Github, GitPullRequest
} from 'lucide-react'
import { WorkspaceSettingsModal } from '../workspace/WorkspaceSettingsModal'
import { LeaveWorkspaceModal } from './LeaveWorkspaceModal'
import { useTeamStore } from '@/store/useTeamStore'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import type { Workspace, WorkspaceMember, MemberWithUser } from '@/types/workspace.types'
import type { DiscussionThread } from '@/types/message.types'
import { AnimatedIcon } from '@/components/ui/AnimatedIcon'
import LeaveRequestModal from './LeaveRequestModal'

interface WorkspaceLayoutProps {
  workspace: Workspace
  members: MemberWithUser[]
  threads: DiscussionThread[]
  polls: any[]
  events: any[]
  sharedLinks: any[]
  currentUserId: string
  currentUserRole: string
  children: React.ReactNode
  activeTab?: 'dashboard' | 'projects' | 'team' | 'chat' | 'files' | 'legal' | string
  onTabChange?: (tabId: string) => void
  unreadCount?: number
  githubUnreadCount?: number
}

const EMPTY_ARRAY: string[] = []

export function WorkspaceLayout({
  workspace,
  members,
  threads,
  polls,
  events,
  sharedLinks,
  currentUserId,
  currentUserRole,
  children,
  activeTab = 'chat',
  onTabChange,
  unreadCount = 0,
  githubUnreadCount = 0
}: WorkspaceLayoutProps) {
  const router = useRouter()
  const onlineUsers = useTeamStore(state => state.onlineUsers[workspace.id]) || EMPTY_ARRAY
  const isOwner = currentUserRole === 'owner'
  const [isNotesOpen, setIsNotesOpen] = useState(false)
  const [notes, setNotes] = useState('')
  const [notesChannel, setNotesChannel] = useState<any>(null)
  const [supabase] = useState(() => createClient())
  const [sidebarWidth, setSidebarWidth] = useState(280)
  const [isResizing, setIsResizing] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [windowWidth, setWindowWidth] = useState(1280)
  const [isMounted, setIsMounted] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false)
  const [isLeaveRequestsOpen, setIsLeaveRequestsOpen] = useState(false)
  const [pendingLeaveRequests, setPendingLeaveRequests] = useState<any[]>([])
  const [suggestionsCount, setSuggestionsCount] = useState(0)
  const [tasksCount, setTasksCount] = useState(0)
  const totalSuggestionsRef = React.useRef(0)
  const totalTasksRef = React.useRef(0)

  // Load state from local storage
  useEffect(() => {
    setIsMounted(true)
    setWindowWidth(window.innerWidth)
    const handleResize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', handleResize)
    const savedNotes = localStorage.getItem(`DEVOCEAN-notes-${workspace.id}`)
    if (savedNotes) setNotes(savedNotes)

    // Realtime notes channel using Postgres Changes
    const channel = supabase.channel(`workspace-notes-sync-${workspace.id}`)
    channel
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'workspace_notes',
          filter: `workspace_id=eq.${workspace.id}`
        },
        (payload) => {
          // DB column is 'content', not 'notes'
          if (payload.new && (payload.new as any).content !== undefined) {
            const newNotes = (payload.new as any).content
            setNotes(newNotes)
            localStorage.setItem(`DEVOCEAN-notes-${workspace.id}`, newNotes)
          }
        }
      )
      .on('broadcast', { event: 'notes-update' }, (payload) => {
        if (payload.payload?.notes !== undefined) {
          setNotes(payload.payload.notes)
          localStorage.setItem(`DEVOCEAN-notes-${workspace.id}`, payload.payload.notes)
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setNotesChannel(channel)
        }
      })

    const savedWidth = localStorage.getItem(`DEVOCEAN-sidebar-width-${workspace.id}`)
    if (savedWidth) {
      setSidebarWidth(Math.max(240, Math.min(480, parseInt(savedWidth))))
    }

    if (window.innerWidth < 1024) {
      setIsSidebarCollapsed(true)
    } else {
      const savedCollapsed = localStorage.getItem(`DEVOCEAN-sidebar-collapsed-${workspace.id}`)
      if (savedCollapsed === 'true') {
        setIsSidebarCollapsed(true)
      }
    }

    // Fetch counts for tasks and suggestions
    async function fetchCounts() {
      try {
        const [resS, resT] = await Promise.all([
          fetch(`/api/workspaces/${workspace.id}/suggestions`),
          fetch(`/api/workspaces/${workspace.id}/tasks`)
        ])
        if (resS.ok) {
           const d = await resS.json()
           totalSuggestionsRef.current = d.length
           const lastCount = parseInt(localStorage.getItem(`DEVOCEAN-seen-sugg-${workspace.id}`) || '0')
           if (d.length > lastCount) {
             setSuggestionsCount(d.length - lastCount)
           }
        }
        if (resT.ok) {
           const d = await resT.json()
           totalTasksRef.current = d.length
           const lastCount = parseInt(localStorage.getItem(`DEVOCEAN-seen-tasks-${workspace.id}`) || '0')
           if (d.length > lastCount) {
             setTasksCount(d.length - lastCount)
           }
        }
      } catch (err) {}
    }
    fetchCounts()

    return () => {
      window.removeEventListener('resize', handleResize)
      supabase.removeChannel(channel)
    }
  }, [workspace.id, supabase])

  // Persist notes with debounce
  useEffect(() => {
    if (!notes) return

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/workspaces/${workspace.id}/notes`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes })
        })
        if (!res.ok) throw new Error(`Server responded with ${res.status}`)
      } catch (err) {
        console.error('Failed to persist notes:', err)
      }
    }, 1500) // 1.5s debounce

    return () => clearTimeout(timer)
  }, [notes, workspace.id])

  // Initial Notes Fetch
  useEffect(() => {
    async function fetchNotes() {
      try {
        const res = await fetch(`/api/workspaces/${workspace.id}/notes`)
        if (res.ok) {
          const { notes: dbNotes } = await res.json()
          if (dbNotes) {
            setNotes(dbNotes)
            localStorage.setItem(`DEVOCEAN-notes-${workspace.id}`, dbNotes)
          }
        } else {
          // If 401 or other error, fallback to local storage
          const savedNotes = localStorage.getItem(`DEVOCEAN-notes-${workspace.id}`)
          if (savedNotes) setNotes(savedNotes)
          if (res.status === 401) {
            console.warn('[fetchNotes] Unauthorized - using local fallback')
          }
        }
      } catch (err) {
        console.error('Failed to fetch notes:', err)
        const savedNotes = localStorage.getItem(`DEVOCEAN-notes-${workspace.id}`)
        if (savedNotes) setNotes(savedNotes)
      }
    }
    fetchNotes()
  }, [workspace.id])
  
  const fetchLeaveRequests = async () => {
    if (currentUserRole !== 'owner' && currentUserRole !== 'admin') return
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}/leave-request`)
      if (res.ok) {
        const data = await res.json()
        setPendingLeaveRequests(data.requests || [])
      }
    } catch (err) {
      console.error('Failed to fetch leave requests', err)
    }
  }

  useEffect(() => {
    if (currentUserRole === 'owner' || currentUserRole === 'admin') {
      fetchLeaveRequests()
    }
  }, [workspace.id, currentUserRole])

  const handleNotesChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value
    setNotes(val)
    localStorage.setItem(`DEVOCEAN-notes-${workspace.id}`, val)
    // Broadcast for instant sync — wrapped in try-catch because REST fallback
    // can fail with 401 if the channel isn't fully subscribed yet.
    // The debounced PATCH below handles actual persistence regardless.
    if (notesChannel) {
      try {
        notesChannel.send({
          type: 'broadcast',
          event: 'notes-update',
          payload: { notes: val }
        }).catch(() => {
          // Suppress 401 from REST fallback — not critical
        })
      } catch {
        // Suppress sync errors silently
      }
    }
  }

  const isMobileOrTabletSmall = isMounted && windowWidth < 1024
  const isTablet12 = isMounted && windowWidth >= 1024 && windowWidth < 1280
  
  let currentSidebarWidth = sidebarWidth
  if (isMobileOrTabletSmall) {
    currentSidebarWidth = windowWidth < 768 ? windowWidth : 280
  } else if (isTablet12) {
    currentSidebarWidth = 240
  }

  // Resizing logic
  const startResizing = (e: React.MouseEvent) => {
    setIsResizing(true)
    e.preventDefault()
  }

  const stopResizing = () => {
    setIsResizing(false)
    localStorage.setItem(`DEVOCEAN-sidebar-width-${workspace.id}`, sidebarWidth.toString())
  }

  const resize = (e: MouseEvent) => {
    if (isResizing) {
      const newWidth = e.clientX
      if (newWidth >= 240 && newWidth <= 480) {
        setSidebarWidth(newWidth)
      }
    }
  }

  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', resize)
      window.addEventListener('mouseup', stopResizing)
    } else {
      window.removeEventListener('mousemove', resize)
      window.removeEventListener('mouseup', stopResizing)
    }
    return () => {
      window.removeEventListener('mousemove', resize)
      window.removeEventListener('mouseup', stopResizing)
    }
  }, [isResizing, sidebarWidth])

  return (
    <div className="flex flex-col h-screen bg-[#050505]">


      {/* ── WORKSPACE HEADER ── */}
      <header 
        suppressHydrationWarning
        className="fixed top-0 left-0 right-0 z-50 h-[52px] lg:h-[72px] shrink-0 border-b border-white/[0.04] bg-[#0A0A0A]/80 backdrop-blur-xl flex items-center justify-between px-3 lg:px-6"
      >
        <div className="flex items-center gap-3 lg:gap-6">
          <Link 
            href="/active-team"
            className="group flex items-center gap-2 text-white/40 hover:text-white transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </div>
            <span className="font-mona text-[13px] hidden sm:inline">All Teams</span>
          </Link>

          {!isMobileOrTabletSmall && (
            <button
              suppressHydrationWarning
              onClick={() => {
                const newState = !isSidebarCollapsed
                setIsSidebarCollapsed(newState)
                localStorage.setItem(`DEVOCEAN-sidebar-collapsed-${workspace.id}`, newState.toString())
              }}
              className="p-2 text-[#FF4D4D] hover:text-[#FF1A1A] hover:bg-white/5 rounded-lg transition-all active:scale-90"
              title={isSidebarCollapsed ? "Show Sidebar" : "Hide Sidebar"}
            >
              {isSidebarCollapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
            </button>
          )}

          <div className="hidden lg:block h-8 w-px bg-white/10 mx-2" />

          <div className="flex items-baseline gap-3 pr-2 lg:pr-4">
            <h1 suppressHydrationWarning className="font-lexend font-bold text-[16px] lg:text-[18px] text-white tracking-tight truncate max-w-[150px] lg:max-w-[200px]">
              {workspace.name}
            </h1>
          </div>


        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex bg-white/[0.03] border border-white/[0.06] rounded-[20px] px-3 py-1 items-center gap-2 font-mona text-[11px] text-white/40">
            <span>{workspace.tech_domain}</span>
            <span className="text-white/10">·</span>
            <span className="text-[#00D4FF]">
              {currentUserRole.charAt(0).toUpperCase() + currentUserRole.slice(1)}
            </span>
          </div>

          <ShinyButton 
            variant="ghost" 
            className="h-8 px-3 text-[12px] border border-white/10 text-white/70 hover:text-white transition-all active:scale-95"
            onClick={() => setIsNotesOpen(true)}
          >
            <ClipboardList className="w-3.5 h-3.5 mr-1.5" />
            Notes
          </ShinyButton>

          <button 
            className="w-10 h-8 flex items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/70 hover:text-white hover:bg-white/10 transition-all active:scale-95"
            onClick={() => setIsSettingsOpen(true)}
            title="Workspace Settings"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ── SPLIT LAYOUT ── */}
      <div className={`flex flex-1 min-h-0 pt-[52px] lg:pt-[72px] relative ${isResizing ? 'cursor-col-resize select-none' : ''}`}>
        
        {/* Mobile Sidebar Toggle Button - Always visible on mobile */}
        {isMobileOrTabletSmall && (
          <button
            suppressHydrationWarning
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            style={{ 
              left: !isSidebarCollapsed ? (windowWidth < 768 ? 'calc(100vw - 24px)' : `${currentSidebarWidth - 24}px`) : '0',
            }}
            className={`fixed top-[50%] -translate-y-1/2 w-[24px] h-[56px] bg-[#1A1A1A] hover:bg-[#222] backdrop-blur-md z-[210] flex items-center justify-center cursor-pointer transition-all ${!isSidebarCollapsed ? 'rounded-l-lg shadow-[-4px_0_12px_rgba(0,0,0,0.5)] border-l border-white/10' : 'rounded-r-lg shadow-[4px_0_12px_rgba(0,0,0,0.5)] border-r border-white/10'}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d={!isSidebarCollapsed ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"}/>
            </svg>
          </button>
        )}

        {/* Mobile Backdrop */}
        {isMobileOrTabletSmall && !isSidebarCollapsed && (
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[190]" 
            onClick={() => setIsSidebarCollapsed(true)} 
          />
        )}

        {/* Left Panel */}
        <AnimatePresence initial={false}>
          {(!isSidebarCollapsed) && (
            <motion.aside 
              initial={{ x: isMobileOrTabletSmall ? -280 : 0, width: isMobileOrTabletSmall ? currentSidebarWidth : 0, opacity: isMobileOrTabletSmall ? 1 : 0 }}
              animate={{ x: 0, width: currentSidebarWidth, opacity: 1 }}
              exit={{ x: isMobileOrTabletSmall ? -280 : 0, width: isMobileOrTabletSmall ? currentSidebarWidth : 0, opacity: isMobileOrTabletSmall ? 1 : 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className={`shrink-0 flex flex-col border-r border-white/[0.06] overflow-y-auto overflow-x-hidden ${isMobileOrTabletSmall ? 'fixed left-0 top-[52px] h-[calc(100vh-52px)] z-[200]' : 'relative'}`} 
              style={{ background: '#0D0D0D' }}
            >
              <div className="p-5 flex flex-col gap-6 min-w-[240px]">
                
                {/* Header / Type */}
                <div className="flex flex-col items-start gap-1">
                  <h2 className="font-lexend font-bold text-[18px] text-white leading-tight tracking-tight whitespace-nowrap">
                    {workspace.name}
                  </h2>
                  <Badge variant="outline" className="bg-[#7B2FFF]/10 border-[#7B2FFF]/30 text-[#7B2FFF] font-lexend text-[9px] px-2 py-0.5 rounded uppercase tracking-wider">
                    PRO MEMBER
                  </Badge>
                </div>

                {/* Workspace Info */}
                <div className="space-y-4 text-left">
                  <h3 className="font-lexend font-bold text-[10px] text-[#555] uppercase tracking-wider text-left pl-1">Workspace Info</h3>
                  <div className="bg-[#111] border border-white/[0.04] rounded-xl overflow-hidden divide-y divide-white/[0.04] shadow-2xl">
                    <div className="flex items-center justify-between px-3.5 py-3 transition-colors hover:bg-white/[0.02]">
                      <span className="font-lexend text-[12px] text-white/40">Project Type</span>
                      <div className="flex items-center gap-2 bg-[#0A0A0A] px-2.5 py-1.5 rounded-lg border border-white/[0.06] shadow-inner">
                        <div className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] shadow-[0_0_8px_#F59E0B80]" />
                        <span className="font-lexend text-[10px] text-white uppercase tracking-tighter">
                          {workspace.project_type.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-3.5 py-3 transition-colors hover:bg-white/[0.02]">
                      <span className="font-lexend text-[12px] text-white/40">Total Members</span>
                      <div className="bg-[#0A0A0A] px-2.5 py-1.5 rounded-lg border border-white/[0.06] shadow-inner">
                        <span className="font-lexend text-[10px] text-white uppercase tracking-tighter">
                          {members.length} Members
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Meetings */}
                <div className="space-y-4 text-left">
                  <h3 className="font-lexend font-bold text-[10px] text-[#555] uppercase tracking-wider text-left pl-1">Communication Hub</h3>
                  <div className="flex flex-col gap-3">
                    <a 
                      href="https://meet.google.com/" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="group relative flex items-center justify-between p-4 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02] border border-white/[0.08] rounded-2xl transition-all duration-300 hover:border-[#34A853]/40 hover:bg-[#34A853]/5 hover:translate-y-[-2px] hover:shadow-[0_8px_30px_rgb(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.05)] overflow-hidden active:scale-95 shadow-xl"
                    >
                      {/* Shiny Overlay */}
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none bg-[linear-gradient(120deg,transparent_30%,rgba(52,168,83,0.1)_45%,transparent_60%)] -translate-x-full animate-[shimmer_2s_infinite]" />
                      
                      <div className="flex items-center gap-4 relative z-10">
                        <div className="w-10 h-10 rounded-xl bg-[#34A853]/15 flex items-center justify-center text-[#34A853] border border-[#34A853]/20 shadow-inner group-hover:scale-110 transition-transform">
                          <Video className="w-5 h-5" />
                        </div>
                        <span className="font-lexend text-[11px] font-bold text-white/80 group-hover:text-white transition-colors tracking-tight">Meet Workspace</span>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-white/20 group-hover:text-[#34A853] group-hover:translate-x-1 group-hover:-translate-y-1 transition-all relative z-10" />
                    </a>

                    <a 
                      href="https://zoom.us/start/videomeeting" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="group relative flex items-center justify-between p-4 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02] border border-white/[0.08] rounded-2xl transition-all duration-300 hover:border-[#2D8CFF]/40 hover:bg-[#2D8CFF]/5 hover:translate-y-[-2px] hover:shadow-[0_8px_30px_rgb(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.05)] overflow-hidden active:scale-95 shadow-xl"
                    >
                      {/* Shiny Overlay */}
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none bg-[linear-gradient(120deg,transparent_30%,rgba(45,140,255,0.1)_45%,transparent_60%)] -translate-x-full animate-[shimmer_2s_infinite]" />

                      <div className="flex items-center gap-4 relative z-10">
                        <div className="w-10 h-10 rounded-xl bg-[#2D8CFF]/15 flex items-center justify-center text-[#2D8CFF] border border-[#2D8CFF]/20 shadow-inner group-hover:scale-110 transition-transform">
                          <Video className="w-5 h-5" />
                        </div>
                        <span className="font-lexend text-[11px] font-bold text-white/80 group-hover:text-white transition-colors tracking-tight">Zoom Meeting</span>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-white/20 group-hover:text-[#2D8CFF] group-hover:translate-x-1 group-hover:-translate-y-1 transition-all relative z-10" />
                    </a>
                  </div>
                </div>

                {/* General Tabs */}
                <div className="text-left">
                  <h3 className="font-lexend font-bold text-[10px] text-[#555] uppercase mb-3 text-left pl-1">General</h3>
                  <nav className="space-y-1">
                    {[
                      { id: 'dashboard', iconSrc: 'https://cdn.lordicon.com/tyounuzx.json', label: 'Overview' },
                      { id: 'files', iconSrc: 'https://cdn.lordicon.com/nocovwne.json', label: 'Team Files' },
                      { id: 'team', iconSrc: 'https://cdn.lordicon.com/bhfjfgqz.json', label: 'Team' },
                      { id: 'chat', iconSrc: 'https://cdn.lordicon.com/kthelypq.json', label: 'Encrypted Chat' },
                      { id: 'reviews', icon: <GitPullRequest className="w-[22px] h-[22px] text-[#22C55E]" />, label: 'Review Code', labelColor: 'text-[#22C55E]' },
                      { id: 'suggestions', iconSrc: 'https://cdn.lordicon.com/wmlleaaf.json', label: 'Suggestion Box', labelColor: 'text-yellow-400', count: suggestionsCount },
                      { id: 'github', icon: <Github className="w-[22px] h-[22px] text-[#4ade80]" />, label: 'GitHub Activity', labelColor: 'text-[#4ade80]' },
                      { id: 'tasks', iconSrc: 'https://cdn.lordicon.com/aklfruoc.json', label: 'Task Board', labelColor: 'text-blue-400', count: tasksCount },
                      { id: 'legal', iconSrc: 'https://cdn.lordicon.com/zpxybbhl.json', label: 'Resources & Legal' }
                    ].map(item => (
                      <button
                        suppressHydrationWarning
                        key={item.id}
                        onClick={() => {
                          onTabChange?.(item.id as any)
                          if (item.id === 'suggestions') {
                            setSuggestionsCount(0)
                            localStorage.setItem(`DEVOCEAN-seen-sugg-${workspace.id}`, totalSuggestionsRef.current.toString())
                          }
                          if (item.id === 'tasks') {
                            setTasksCount(0)
                            localStorage.setItem(`DEVOCEAN-seen-tasks-${workspace.id}`, totalTasksRef.current.toString())
                          }
                          if (isMobileOrTabletSmall) {
                            setIsSidebarCollapsed(true)
                          }
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                          activeTab === item.id 
                            ? 'bg-white/[0.06] text-white' 
                            : 'text-white hover:bg-white/[0.02]'
                        }`}
                      >
                        {item.icon ? item.icon : <AnimatedIcon src={item.iconSrc!} size={22} colors={activeTab === item.id ? "primary:#ffffff,secondary:#00e5ff" : "primary:#a0a0a0,secondary:#a0a0a0"} />}
                        <span className={`font-lexend text-[12px] flex-1 text-left ${item.labelColor || ''}`}>{item.label}</span>
                        {item.id === 'chat' && unreadCount > 0 && (
                          <span className="h-4 px-1.5 min-w-[16px] rounded-full bg-brand-cyan text-black text-[9px] font-bold font-jetbrains flex items-center justify-center animate-pulse">
                            {unreadCount}
                          </span>
                        )}
                        {item.id === 'github' && githubUnreadCount > 0 && (
                          <span className="h-4 px-1.5 min-w-[16px] rounded-full bg-[#4ade80] text-black text-[9px] font-bold font-jetbrains flex items-center justify-center animate-pulse shadow-[0_0_10px_rgba(74,222,128,0.5)]">
                            {githubUnreadCount}
                          </span>
                        )}
                        {(item as any).count !== undefined && (item as any).count > 0 && (
                          <span className="h-4 px-1.5 min-w-[16px] rounded-full bg-white/10 text-white/60 text-[9px] font-bold font-jetbrains flex items-center justify-center">
                            {(item as any).count}
                          </span>
                        )}
                      </button>
                    ))}

                  </nav>
                </div>

                {/* Workspace Owner Section (Left Aligned) */}
                <div className="text-left">
                  <h3 className="font-lexend font-bold text-[10px] text-[#555] uppercase mb-3 text-left pl-1">Workspace Owner</h3>
                  {members.find(m => m.role === 'owner') && (() => {
                    const owner = members.find(m => m.role === 'owner')
                    const isOnline = onlineUsers.includes(owner?.user?.id || '')
                    return (
                    <div className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/[0.06] rounded-xl">
                      <div className="relative">
                        <Avatar
                          src={owner?.user?.avatar_url}
                          fallback={owner?.user?.full_name?.[0] || 'O'}
                          className="w-10 h-10 border border-white/10"
                        />
                        {isOnline && (
                          <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-[#22C55E] rounded-full border-2 border-[#0D0D0D] z-10" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-lexend font-bold text-white truncate flex items-center gap-1.5">
                          {owner?.user?.full_name || 'Project Owner'}
                          {isOnline && (
                            <span className="text-[9px] text-[#22C55E] uppercase tracking-wider font-bold">Online</span>
                          )}
                        </p>
                        <p className="text-[11px] font-mona text-white/40 truncate">
                          {owner?.project_role || 'Workspace Owner'}
                        </p>
                      </div>
                    </div>
                  )})()}
                </div>

                {/* Active Team */}
                <div className="text-left">
                  <h3 className="font-lexend font-bold text-[10px] text-[#555] uppercase mb-3 text-left pl-1">Active Team ({members.filter(m => m.role.toLowerCase() !== 'owner').length})</h3>
                  <div className="space-y-3">
                    {members.filter(m => m.role.toLowerCase() !== 'owner').map(member => {
                      const isOnline = onlineUsers.includes(member.user?.id || '')
                      return (
                      <div 
                        key={member.id} 
                        onClick={() => {
                          if (isMobileOrTabletSmall) setIsSidebarCollapsed(true)
                          // Future: could navigate to direct message or profile
                        }}
                        className="group relative flex items-center gap-3 p-1 -mx-1 rounded-md hover:bg-white/[0.02] transition-colors cursor-pointer"
                      >
                        <div className="relative">
                          <Avatar
                            src={member.user?.avatar_url}
                            fallback={member.user?.full_name?.[0] || '?'}
                            className="w-10 h-10 border border-white/10"
                          />
                          {isOnline && (
                            <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-[#22C55E] rounded-full border-2 border-[#0D0D0D] z-10" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-lexend font-bold text-white truncate flex items-center gap-1.5">
                            {member.user?.full_name || 'Member'}
                            {isOnline && (
                              <span className="text-[9px] text-[#22C55E] uppercase tracking-wider font-bold">Online</span>
                            )}
                          </p>
                          <p className="text-[11px] font-mona text-white/40 truncate">
                            {member.project_role || (member.role === 'admin' ? 'Admin' : 'Member')}
                          </p>
                        </div>
                      </div>
                    )})}
                  </div>
                </div>

                {/* Pinned Threads */}
                <div className="text-left">
                  <h3 className="font-lexend font-bold text-[10px] text-[#555] uppercase mb-3 text-left pl-1">Pinned Threads</h3>
                  <div className="space-y-2">
                    {threads.filter(t => !t.is_resolved).slice(0, 3).map(thread => (
                      <div 
                        key={thread.id} 
                        onClick={() => {
                          onTabChange?.('chat')
                          if (isMobileOrTabletSmall) setIsSidebarCollapsed(true)
                        }}
                        className="flex items-start gap-3 p-2 -mx-2 rounded-md hover:bg-white/[0.02] transition-colors cursor-pointer"
                      >
                        <div className="w-6 h-6 rounded-full bg-brand-purple/20 text-brand-purple flex items-center justify-center shrink-0 mt-0.5">
                          <span className="font-lexend text-[10px] font-bold">#</span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-lexend text-[13px] text-white/90 leading-tight mb-1 line-clamp-2">
                            {thread.title}
                          </p>
                          <p className="font-lexend text-[11px] text-[#A0A0A0]">
                            {thread.reply_count} replies
                          </p>
                        </div>
                      </div>
                    ))}
                    {threads.length === 0 && (
                      <p className="font-lexend text-[13px] text-[#555] italic px-2">No pinned threads</p>
                    )}
                  </div>
                </div>

                {/* Pending Leave Requests (Authority only) */}
                {(currentUserRole === 'owner' || currentUserRole === 'admin') && (
                  <div className="pt-4 border-t border-white/[0.04] mt-auto">
                    <button
                      suppressHydrationWarning
                      onClick={() => setIsLeaveRequestsOpen(true)}
                      className="flex items-center gap-3 w-full px-4 py-3 rounded-xl bg-amber-500/5 border border-amber-500/10 hover:bg-amber-500/10 transition-all group relative"
                    >
                      <div className="relative">
                        <ShieldAlert className="w-4 h-4 text-amber-500/60 group-hover:text-amber-500 transition-colors" />
                        {pendingLeaveRequests.length > 0 && (
                          <span className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-amber-500 rounded-full border-2 border-[#0D0D0D] animate-pulse" />
                        )}
                      </div>
                      <span className="font-mona text-[13px] font-bold text-amber-500/60 group-hover:text-amber-500 flex-1 text-left">
                        Leave Requests
                      </span>
                      {pendingLeaveRequests.length > 0 && (
                        <span className="font-jetbrains text-[10px] font-bold text-amber-500/40">
                          {pendingLeaveRequests.length}
                        </span>
                      )}
                    </button>
                  </div>
                )}

                {/* Sidebar Footer / Leave Button */}
                {currentUserRole !== 'owner' && (
                  <div className={`pt-4 ${!(currentUserRole === 'owner' || currentUserRole === 'admin') ? 'border-t border-white/[0.04]' : ''} mt-auto`}>
                    <button
                      suppressHydrationWarning
                      onClick={() => setIsLeaveModalOpen(true)}
                      className="flex items-center gap-2 w-full px-4 py-3 rounded-xl bg-brand-red/5 border border-brand-red/10 hover:bg-brand-red/10 transition-all font-mona text-[13px] font-bold text-brand-red/60 hover:text-brand-red group"
                    >
                      <LogOut className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                      {currentUserRole === 'admin' ? "Leave Admin Role" : "Leave Team"}
                    </button>
                  </div>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Resize Handle */}
        {!isSidebarCollapsed && !isMobileOrTabletSmall && !isTablet12 && (
          <div
            onMouseDown={startResizing}
            className={`group flex items-center justify-center w-1 hover:w-1.5 transition-all cursor-col-resize relative z-20 ${
              isResizing ? 'bg-brand-cyan/40 w-1.5' : 'bg-transparent hover:bg-brand-cyan/20'
            }`}
          >
            <div className={`w-px h-full transition-colors ${
              isResizing ? 'bg-brand-cyan' : 'bg-transparent group-hover:bg-brand-cyan/40'
            }`} />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-8 flex flex-col gap-1 items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="w-0.5 h-0.5 rounded-full bg-brand-cyan" />
              <div className="w-0.5 h-0.5 rounded-full bg-brand-cyan" />
              <div className="w-0.5 h-0.5 rounded-full bg-brand-cyan" />
            </div>
          </div>
        )}

        {/* Right Content Area */}
        <main className="flex-1 flex flex-col min-w-0 p-[2px]" style={{ background: '#000000' }}>
          <div className="flex-1 rounded-[12px] overflow-hidden border border-white/[0.04] bg-[#0A0A0A] relative flex flex-col">
            {children}
          </div>
        </main>

      </div>

      {/* ── NOTES OVERLAY ── */}
      <AnimatePresence>
        {isNotesOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsNotesOpen(false)}
              className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 z-[70] h-full w-full max-w-[400px] bg-[#0A0A0A] border-l border-white/[0.08] shadow-2xl flex flex-col pt-[52px] lg:pt-[72px]"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.04]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-brand-purple/20 flex items-center justify-center text-brand-purple">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-lexend font-bold text-[18px] text-white">Workspace Notes</h2>
                    <p className="font-mona text-[11px] text-[#555] uppercase tracking-wider">Syncs Automatically</p>
                    <p className="font-mona text-[10px] text-yellow-500/80">All members can see the notes</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsNotesOpen(false)}
                  className="p-2 text-white/30 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 p-6">
                <textarea
                  value={notes}
                  onChange={handleNotesChange}
                  placeholder="Draft your project ideas..."
                  className="w-full h-full bg-transparent border-none outline-none text-white/80 font-mona text-[15px] resize-none leading-relaxed placeholder-white/10"
                />
              </div>

              <div className="p-6 border-t border-white/[0.04] bg-white/[0.01] flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#22C55E]">
                  <Save className="w-3.5 h-3.5" />
                  <span className="font-jetbrains text-[11px] uppercase">Auto-Saved</span>
                </div>
                <ShinyButton 
                  className="h-9 px-4 text-[13px]"
                  onClick={() => {
                    localStorage.setItem(`DEVOCEAN-notes-${workspace.id}`, notes)
                    toast.success('Notes preserved successfully.')
                    setIsNotesOpen(false)
                  }}
                >
                  Finish Editing
                </ShinyButton>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── MODALS ── */}
      <WorkspaceSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        workspace={workspace}
        myRole={currentUserRole as any}
      />

      <LeaveWorkspaceModal
        isOpen={isLeaveModalOpen}
        onClose={() => setIsLeaveModalOpen(false)}
        workspaceId={workspace.id}
        workspaceName={workspace.name}
        currentUserRole={currentUserRole}
      />

      <LeaveRequestModal
        isOpen={isLeaveRequestsOpen}
        onClose={() => {
          setIsLeaveRequestsOpen(false)
          fetchLeaveRequests()
        }}
        workspaceId={workspace.id}
        workspaceName={workspace.name}
        myRole={currentUserRole as any}
        pendingRequests={pendingLeaveRequests}
        activeMembers={members.map(m => ({
          id: m.id,
          user_id: m.user?.id || '',
          full_name: m.user?.full_name || 'Member',
          avatar_url: m.user?.avatar_url || null,
          role: m.role as any
        }))}
      />
    </div>
  )
}

