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
  Target, Settings2, LogOut, AlertTriangle, ShieldAlert, Github, GitPullRequest,
  Hash, MessageSquareDot, BarChart2, CalendarDays, Link2, FolderOpen,
  CheckSquare, Lightbulb, Code2, GitBranch, Pin, BookOpen, Scale3d,
  UserCircle2, ChevronDown, Building2, UserCheck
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
  const canEditNotes = isOwner || currentUserRole === 'admin'
  const [isNotesOpen, setIsNotesOpen] = useState(false)
  const [notes, setNotes] = useState('')
  const [hasUnreadNotes, setHasUnreadNotes] = useState(false)
  const notesRef = React.useRef('')
  const notesOpenRef = React.useRef(false)
  const [notesChannel, setNotesChannel] = useState<any>(null)
  const notesChannelRef = React.useRef<any>(null)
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
  const [sidebarTheme, setSidebarTheme] = useState<'dark' | 'light'>('dark')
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
    const channel = supabase.channel(`workspace-notes-sync-${workspace.id}`, {
      config: { broadcast: { ack: true } }
    })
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
            if (!notesOpenRef.current && newNotes !== notesRef.current) setHasUnreadNotes(true)
            setNotes(newNotes)
            notesRef.current = newNotes
            localStorage.setItem(`DEVOCEAN-notes-${workspace.id}`, newNotes)
          }
        }
      )
      .on('broadcast', { event: 'notes-update' }, (payload) => {
        if (payload.payload?.notes !== undefined) {
          if (!notesOpenRef.current && payload.payload.notes !== notesRef.current) setHasUnreadNotes(true)
          setNotes(payload.payload.notes)
          notesRef.current = payload.payload.notes
          localStorage.setItem(`DEVOCEAN-notes-${workspace.id}`, payload.payload.notes)
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setNotesChannel(channel)
          notesChannelRef.current = channel
        }
      })
    // store ref immediately so handleNotesChange can broadcast before SUBSCRIBED fires
    notesChannelRef.current = channel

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
    // allow saving even empty string (clearing notes)
    if (!canEditNotes) return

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
  }, [notes, workspace.id, canEditNotes])

  // Initial Notes Fetch
  useEffect(() => {
    async function fetchNotes() {
      try {
        const res = await fetch(`/api/workspaces/${workspace.id}/notes`)
        if (res.ok) {
          const { notes: dbNotes } = await res.json()
          if (dbNotes !== undefined) {
            const savedNotes = localStorage.getItem(`DEVOCEAN-notes-${workspace.id}`)
            if (savedNotes !== null && dbNotes !== savedNotes && !notesOpenRef.current) {
              setHasUnreadNotes(true)
            }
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
    notesRef.current = val
    localStorage.setItem(`DEVOCEAN-notes-${workspace.id}`, val)
    // Broadcast for instant sync — wrapped in try-catch because REST fallback
    // can fail with 401 if the channel isn't fully subscribed yet.
    // The debounced PATCH below handles actual persistence regardless.
    if (notesChannelRef.current || notesChannel) {
      const ch = notesChannelRef.current || notesChannel
      try {
        ch.send({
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
            <h1 suppressHydrationWarning className="font-lexend font-bold text-[16px] lg:text-[18px] text-white tracking-tight whitespace-nowrap">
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
            className="relative h-8 px-3 text-[12px] border border-white/10 text-white/70 hover:text-white transition-all active:scale-95"
            onClick={() => { setIsNotesOpen(true); notesOpenRef.current = true; setHasUnreadNotes(false) }}
          >
            <Settings2 className="w-3.5 h-3.5 mr-1.5" />
            Notes
            {hasUnreadNotes && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-yellow-400 ring-2 ring-[#090909]" aria-label="Updated notes" />}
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
              className={`shrink-0 flex flex-col overflow-y-auto overflow-x-hidden ${isMobileOrTabletSmall ? 'fixed left-0 top-[52px] h-[calc(100vh-52px)] z-[200]' : 'relative'} ${
                sidebarTheme === 'dark' ? 'bg-[#1b1113] border-r border-[#5a343b]/45 shadow-[12px_0_32px_rgba(0,0,0,0.2)]' : 'bg-[#F5F5F5] border-r border-black/[0.08]'
              }`}
            >
              <div className="p-4 flex flex-col gap-4 min-w-[240px] flex-1 [&_button]:text-[14px] [&_a]:text-[14px]">
                
                {/* Header / Workspace Name */}
                <div className="flex flex-col items-start gap-1 px-1 pt-1">
                  <h2 className={`font-lexend font-bold text-[19px] leading-tight tracking-tight ${sidebarTheme === 'dark' ? 'text-[#f4e8e9]' : 'text-gray-900'}`}>
                    {workspace.name}
                  </h2>
                  <span className={`text-[10px] font-lexend uppercase tracking-widest ${sidebarTheme === 'dark' ? 'text-[#7B2FFF]' : 'text-[#7B2FFF]'}`}>
                    {workspace.project_type?.replace(/_/g, ' ') || 'Workspace'}
                  </span>
                </div>

                {/* ── WORKSPACE INFO ── */}
                <details className="group" open>
                  <summary className={`font-lexend font-semibold text-[11px] uppercase tracking-widest px-1 py-1.5 cursor-pointer list-none flex items-center justify-between rounded-md select-none ${sidebarTheme === 'dark' ? 'text-[#888] hover:text-white' : 'text-gray-500 hover:text-gray-800'}`}>
                    <span className="flex items-center gap-2">
                      <Hash className="w-3.5 h-3.5" />
                      Workspace Info
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="mt-1 space-y-0.5 pl-1">
                    {/* Project type row */}
                    <div className={`flex items-center justify-between px-3 py-2.5 rounded-md text-[14px] font-lexend ${sidebarTheme === 'dark' ? 'text-[#d5bfc2]/75' : 'text-gray-500'}`}>
                      <span className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 shrink-0" />
                        <span>Type</span>
                      </span>
                      <span className={`text-[11px] font-bold uppercase tracking-tight ${sidebarTheme === 'dark' ? 'text-amber-400' : 'text-amber-600'}`}>
                        {workspace.project_type?.replace(/_/g, ' ')}
                      </span>
                    </div>
                    {/* Total Members → redirects to team management */}
                    <button 
                      onClick={() => { onTabChange?.('team'); if (isMobileOrTabletSmall) setIsSidebarCollapsed(true) }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-md transition-colors text-[13px] font-lexend ${activeTab === 'team' ? (sidebarTheme === 'dark' ? 'bg-white/[0.07] text-white' : 'bg-black/[0.07] text-black') : (sidebarTheme === 'dark' ? 'text-white/70 hover:bg-white/[0.04] hover:text-white' : 'text-gray-700 hover:bg-black/[0.04]')}`}
                    >
                      <span className="flex items-center gap-2">
                        <Users className="w-4 h-4 shrink-0" />
                        <span>Total Members</span>
                      </span>
                      {/* Up to 5 member avatars */}
                      <div className="flex -space-x-2">
                        {members.slice(0, 5).map((m, i) => (
                          <div key={m.id} className="w-7 h-7 rounded-md border border-[#4b2b30] overflow-hidden shrink-0" style={{ zIndex: 5 - i }}>
                            {m.user?.avatar_url
                              ? <img src={m.user.avatar_url} alt={m.user.full_name || ''} className="w-full h-full object-cover" />
                              : <div className={`w-full h-full flex items-center justify-center text-[8px] font-bold ${sidebarTheme === 'dark' ? 'bg-[#333] text-white' : 'bg-gray-300 text-gray-700'}`}>{m.user?.full_name?.[0] || '?'}</div>
                            }
                          </div>
                        ))}
                        {members.length > 5 && (
                          <div className={`w-7 h-7 rounded-md border border-[#4b2b30] flex items-center justify-center text-[9px] font-bold ${sidebarTheme === 'dark' ? 'bg-[#3a2528] text-white/70' : 'bg-gray-300 text-gray-600'}`}>
                            +{members.length - 5}
                          </div>
                        )}
                      </div>
                    </button>
                    {/* Resources & Legal */}
                    <button 
                      onClick={() => { onTabChange?.('legal'); if (isMobileOrTabletSmall) setIsSidebarCollapsed(true) }}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-md transition-colors text-[13px] font-lexend ${activeTab === 'legal' ? (sidebarTheme === 'dark' ? 'bg-white/[0.07] text-white' : 'bg-black/[0.07] text-black') : (sidebarTheme === 'dark' ? 'text-white/70 hover:bg-white/[0.04] hover:text-white' : 'text-gray-700 hover:bg-black/[0.04]')}`}
                    >
                      <BookOpen className="w-4 h-4 shrink-0" />
                      Resources & Legal
                    </button>
                    {/* Workspace Overview */}
                    <button 
                      onClick={() => { onTabChange?.('dashboard'); if (isMobileOrTabletSmall) setIsSidebarCollapsed(true) }}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-md transition-colors text-[13px] font-lexend ${activeTab === 'dashboard' ? (sidebarTheme === 'dark' ? 'bg-white/[0.07] text-white' : 'bg-black/[0.07] text-black') : (sidebarTheme === 'dark' ? 'text-white/70 hover:bg-white/[0.04] hover:text-white' : 'text-gray-700 hover:bg-black/[0.04]')}`}
                    >
                      <LayoutDashboard className="w-4 h-4 shrink-0" />
                      Workspace Overview
                    </button>
                  </div>
                </details>

                <div className={`h-px w-full ${sidebarTheme === 'dark' ? 'bg-white/[0.07]' : 'bg-black/[0.07]'}`} />

                {/* ── MEETING ── */}
                <details className="group" open>
                  <summary className={`font-lexend font-semibold text-[11px] uppercase tracking-widest px-1 py-1.5 cursor-pointer list-none flex items-center justify-between rounded-md select-none ${sidebarTheme === 'dark' ? 'text-[#888] hover:text-white' : 'text-gray-500 hover:text-gray-800'}`}>
                    <span className="flex items-center gap-2">
                      <Hash className="w-3.5 h-3.5" />
                      Meeting
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="mt-1 space-y-0.5 pl-1">
                    <a href="https://zoom.us/start/videomeeting" target="_blank" rel="noopener noreferrer"
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-md transition-colors text-[13px] font-lexend ${sidebarTheme === 'dark' ? 'text-[#2D8CFF] hover:bg-[#2D8CFF]/10' : 'text-[#2D8CFF] hover:bg-[#2D8CFF]/10'}`}>
                      <Video className="w-4 h-4 shrink-0" />
                      Zoom Meeting
                    </a>
                    <a href="https://meet.google.com/" target="_blank" rel="noopener noreferrer"
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-md transition-colors text-[13px] font-lexend ${sidebarTheme === 'dark' ? 'text-[#34A853] hover:bg-[#34A853]/10' : 'text-[#34A853] hover:bg-[#34A853]/10'}`}>
                      <Video className="w-4 h-4 shrink-0" />
                      Google Meet
                    </a>
                  </div>
                </details>

                <div className={`h-px w-full ${sidebarTheme === 'dark' ? 'bg-white/[0.07]' : 'bg-black/[0.07]'}`} />

                {/* ── COMMUNICATION ── */}
                <details className="group" open>
                  <summary className={`font-lexend font-semibold text-[11px] uppercase tracking-widest px-1 py-1.5 cursor-pointer list-none flex items-center justify-between rounded-md select-none ${sidebarTheme === 'dark' ? 'text-[#888] hover:text-white' : 'text-gray-500 hover:text-gray-800'}`}>
                    <span className="flex items-center gap-2">
                      <Hash className="w-3.5 h-3.5" />
                      Communication
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="mt-1 space-y-0.5 pl-1">
                    {[
                      { id: 'chat', label: 'Messages', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
                      { id: 'threads', label: 'Threads', icon: <MessageSquareDot className="w-4 h-4 shrink-0" /> },
                      { id: 'polls', label: 'Polls', icon: <BarChart2 className="w-4 h-4 shrink-0" /> },
                      { id: 'events', label: 'Events', icon: <CalendarDays className="w-4 h-4 shrink-0" /> },
                      { id: 'links', label: 'Shared Links', icon: <Link2 className="w-4 h-4 shrink-0" /> },
                      { id: 'files', label: 'Team Files', icon: <FolderOpen className="w-4 h-4 shrink-0" /> },
                    ].map(item => (
                      <button key={item.id}
                        onClick={() => { onTabChange?.(item.id as any); if (isMobileOrTabletSmall) setIsSidebarCollapsed(true) }}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded-md transition-colors text-[13px] font-lexend ${
                          activeTab === item.id
                            ? (sidebarTheme === 'dark' ? 'bg-[#7B2FFF]/15 text-[#a78bfa]' : 'bg-[#7B2FFF]/10 text-[#7B2FFF]')
                            : (sidebarTheme === 'dark' ? 'text-white/65 hover:bg-white/[0.04] hover:text-white' : 'text-gray-600 hover:bg-black/[0.04] hover:text-black')
                        }`}
                      >
                        {item.icon}
                        {item.label}
                      </button>
                    ))}
                  </div>
                </details>

                <div className={`h-px w-full ${sidebarTheme === 'dark' ? 'bg-white/[0.07]' : 'bg-black/[0.07]'}`} />

                {/* ── DEVELOPMENT ── green accented */}
                <details className="group" open>
                  <summary className={`font-lexend font-semibold text-[11px] uppercase tracking-widest px-1 py-1.5 cursor-pointer list-none flex items-center justify-between rounded-md select-none text-[#22C55E] hover:text-[#4ade80]`}>
                    <span className="flex items-center gap-2">
                      <Hash className="w-3.5 h-3.5" />
                      Development
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="mt-1 space-y-0.5 pl-1">
                    {[
                      { id: 'tasks', label: 'Tasks', icon: <CheckSquare className="w-4 h-4 shrink-0 text-[#4ade80]" /> },
                      { id: 'suggestions', label: 'Suggestions', icon: <Lightbulb className="w-4 h-4 shrink-0 text-[#facc15]" /> },
                      { id: 'milestones', label: 'Milestones', icon: <Target className="w-4 h-4 shrink-0 text-[#60a5fa]" /> },
                      { id: 'reviews', label: 'Review Code', icon: <Code2 className="w-4 h-4 shrink-0 text-[#4ade80]" /> },
                      { id: 'github', label: 'GitHub Activity', icon: <Github className="w-4 h-4 shrink-0 text-[#4ade80]" /> },
                    ].map(item => (
                      <button key={item.id}
                        onClick={() => { onTabChange?.(item.id as any); if (isMobileOrTabletSmall) setIsSidebarCollapsed(true) }}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded-md transition-colors text-[13px] font-lexend ${
                          activeTab === item.id
                            ? 'bg-[#22C55E]/10 text-[#4ade80]'
                            : (sidebarTheme === 'dark' ? 'text-[#86efac] hover:bg-[#22C55E]/10 hover:text-[#4ade80]' : 'text-[#16a34a] hover:bg-[#22C55E]/10 hover:text-[#15803d]')
                        }`}
                      >
                        {item.icon}
                        {item.label}
                      </button>
                    ))}
                  </div>
                </details>

                <div className={`h-px w-full ${sidebarTheme === 'dark' ? 'bg-white/[0.07]' : 'bg-black/[0.07]'}`} />

                {/* ── TEAM MEMBERS ── */}
                <details className="group" open>
                  <summary className={`font-lexend font-semibold text-[11px] uppercase tracking-widest px-1 py-1.5 cursor-pointer list-none flex items-center justify-between rounded-md select-none ${sidebarTheme === 'dark' ? 'text-[#888] hover:text-white' : 'text-gray-500 hover:text-gray-800'}`}>
                    <span className="flex items-center gap-2">
                      <Hash className="w-3.5 h-3.5" />
                      Team Member
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="mt-1 space-y-0.5 pl-1">
                    {/* Owner */}
                    {members.filter(m => m.role === 'owner').map(m => {
                      const isOnline = onlineUsers.includes(m.user?.clerk_id || '')
                      return (
                        <div key={m.id} className={`flex items-center gap-2.5 px-3 py-2 rounded-md ${sidebarTheme === 'dark' ? 'text-white/80' : 'text-gray-800'}`}>
                          <div className="relative shrink-0">
                            <div className="w-9 h-9 rounded-md overflow-hidden border border-amber-500/40 shadow-sm shadow-amber-500/10">
                              {m.user?.avatar_url
                                ? <img src={m.user.avatar_url} alt={m.user.full_name || ''} className="w-full h-full object-cover" />
                                : <div className="w-full h-full bg-amber-500/20 flex items-center justify-center text-[10px] font-bold text-amber-400">{m.user?.full_name?.[0] || 'O'}</div>
                              }
                            </div>
                            {isOnline && <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#22C55E] rounded-full border-2 border-[#0D0D0D]" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[14px] font-lexend font-semibold truncate">{m.user?.full_name || 'Owner'}</p>
                            <p className="text-[11px] font-jetbrains text-amber-500">OWNER</p>
                          </div>
                          <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        </div>
                      )
                    })}
                    {/* Active members */}
                    {members.filter(m => m.role !== 'owner').map(m => {
                      const isOnline = onlineUsers.includes(m.user?.clerk_id || '')
                      return (
                        <div key={m.id} className={`flex items-center gap-2.5 px-3 py-2 rounded-md transition-colors cursor-pointer ${sidebarTheme === 'dark' ? 'text-white/70 hover:bg-white/[0.04]' : 'text-gray-700 hover:bg-black/[0.04]'}`}>
                          <div className="relative shrink-0">
                            <div className="w-9 h-9 rounded-md overflow-hidden border border-[#5a343b]">
                              {m.user?.avatar_url
                                ? <img src={m.user.avatar_url} alt={m.user.full_name || ''} className="w-full h-full object-cover" />
                                : <div className={`w-full h-full flex items-center justify-center text-[10px] font-bold ${sidebarTheme === 'dark' ? 'bg-[#333] text-white' : 'bg-gray-200 text-gray-600'}`}>{m.user?.full_name?.[0] || '?'}</div>
                              }
                            </div>
                            {isOnline && <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#22C55E] rounded-full border-2 border-[#0D0D0D]" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[14px] font-lexend font-medium truncate">{m.user?.full_name || 'Member'}</p>
                            <p className={`text-[11px] font-jetbrains uppercase ${isOnline ? 'text-[#22C55E]' : (sidebarTheme === 'dark' ? 'text-[#c8a9ae]/50' : 'text-gray-400')}`}>
                              {isOnline ? 'Online' : m.role}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </details>

                <div className={`h-px w-full ${sidebarTheme === 'dark' ? 'bg-white/[0.07]' : 'bg-black/[0.07]'}`} />

                {/* ── PINNED ── */}
                {threads.filter(t => !t.is_resolved).length > 0 && (
                  <details className="group" open>
                    <summary className={`font-lexend font-semibold text-[11px] uppercase tracking-widest px-1 py-1.5 cursor-pointer list-none flex items-center justify-between rounded-md select-none ${sidebarTheme === 'dark' ? 'text-[#888] hover:text-white' : 'text-gray-500 hover:text-gray-800'}`}>
                      <span className="flex items-center gap-2">
                        <Hash className="w-3.5 h-3.5" />
                        Pinned
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="mt-1 space-y-0.5 pl-1">
                      {threads.filter(t => !t.is_resolved).slice(0, 3).map(thread => (
                        <button key={thread.id}
                          onClick={() => { onTabChange?.('threads'); if (isMobileOrTabletSmall) setIsSidebarCollapsed(true) }}
                          className={`w-full flex items-center gap-2 px-3 py-2 rounded-md transition-colors text-[13px] font-lexend text-left truncate ${sidebarTheme === 'dark' ? 'text-white/65 hover:bg-white/[0.04]' : 'text-gray-600 hover:bg-black/[0.04]'}`}
                        >
                          <Pin className="w-3.5 h-3.5 shrink-0 text-[#7B2FFF]" />
                          {thread.title}
                        </button>
                      ))}
                    </div>
                  </details>
                )}

                {/* Pending Leave Requests (Authority only) */}
                {(currentUserRole === 'owner' || currentUserRole === 'admin') && pendingLeaveRequests.length > 0 && (
                  <div className={`pt-2 border-t mt-auto ${sidebarTheme === 'dark' ? 'border-white/[0.06]' : 'border-black/[0.06]'}`}>
                    <button
                      suppressHydrationWarning
                      onClick={() => setIsLeaveRequestsOpen(true)}
                      className={`flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl transition-all group ${sidebarTheme === 'dark' ? 'bg-amber-500/5 border border-amber-500/10 hover:bg-amber-500/10' : 'bg-amber-100 border border-amber-200 hover:bg-amber-200'}`}
                    >
                      <ShieldAlert className={`w-4 h-4 shrink-0 ${sidebarTheme === 'dark' ? 'text-amber-500' : 'text-amber-600'}`} />
                      <span className={`font-lexend text-[13px] font-semibold flex-1 text-left ${sidebarTheme === 'dark' ? 'text-amber-400' : 'text-amber-700'}`}>
                        Leave Requests
                      </span>
                      <span className={`font-jetbrains text-[11px] font-bold px-1.5 py-0.5 rounded-md ${sidebarTheme === 'dark' ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-200 text-amber-700'}`}>
                        {pendingLeaveRequests.length}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* ── SIDEBAR FOOTER / User Profile ── */}
              <div className={`p-3 border-t ${sidebarTheme === 'dark' ? 'border-white/[0.06]' : 'border-black/[0.06]'}`}>
                {/* Leave Requests Button (Owner & Admin) */}
                {(currentUserRole === 'owner' || currentUserRole === 'admin') && (
                  <button 
                    onClick={() => setIsLeaveRequestsOpen(true)}
                    className={`mb-2 flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl border transition-all font-mona text-[13px] font-bold active:scale-[0.98] ${
                      sidebarTheme === 'dark' 
                        ? 'bg-amber-500/10 border-amber-500/20 hover:bg-amber-500/20 text-amber-500/80 hover:text-amber-400' 
                        : 'bg-amber-50 border-amber-200 hover:bg-amber-100 text-amber-600 hover:text-amber-700'
                    }`}
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    Leave Requests
                  </button>
                )}

                {/* Leave Team Button (Everyone except Owner) */}
                {currentUserRole !== 'owner' && (
                  <button 
                    onClick={() => setIsLeaveModalOpen(true)}
                    className={`mb-3 flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl border shadow-[4px_4px_10px_rgba(0,0,0,0.4)] transition-all font-mona text-[13px] font-bold active:scale-[0.98] ${
                      sidebarTheme === 'dark' 
                        ? 'bg-[#1b1b20] border-red-500/10 hover:bg-red-500/5 text-red-500/60 hover:text-red-400' 
                        : 'bg-red-50 border-red-200 hover:bg-red-100 text-red-600 hover:text-red-700'
                    }`}
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    Leave Team
                  </button>
                )}

                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-all ${sidebarTheme === 'dark' ? 'hover:bg-white/[0.05]' : 'hover:bg-black/[0.05]'}`}>
                      <div className="relative shrink-0">
                        <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-[#7B2FFF]/40">
                          {members.find(m => m.user_id === currentUserId)?.user?.avatar_url
                            ? <img src={members.find(m => m.user_id === currentUserId)?.user?.avatar_url!} alt="me" className="w-full h-full object-cover" />
                            : <div className={`w-full h-full flex items-center justify-center text-[12px] font-bold ${sidebarTheme === 'dark' ? 'bg-[#7B2FFF]/20 text-[#a78bfa]' : 'bg-[#7B2FFF]/10 text-[#7B2FFF]'}`}>
                                {members.find(m => m.user_id === currentUserId)?.user?.full_name?.[0] || 'U'}
                              </div>
                          }
                        </div>
                        {/* online dot */}
                        <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#22C55E] rounded-full border-2 border-[#0D0D0D]" />
                      </div>
                      <div className="flex-1 min-w-0 text-left">
                        <p className={`text-[13px] font-lexend font-semibold truncate ${sidebarTheme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                          {members.find(m => m.user_id === currentUserId)?.user?.full_name || 'My Profile'}
                        </p>
                        <p className={`text-[10px] font-lexend capitalize ${sidebarTheme === 'dark' ? 'text-white/40' : 'text-gray-400'}`}>
                          {currentUserRole}
                        </p>
                      </div>
                      <ChevronDown className={`w-3.5 h-3.5 shrink-0 ${sidebarTheme === 'dark' ? 'text-white/30' : 'text-gray-400'}`} />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content 
                      className={`z-[250] rounded-xl p-1.5 shadow-2xl border min-w-[210px] ${sidebarTheme === 'dark' ? 'bg-[#161616] border-white/10 text-white' : 'bg-white border-black/10 text-gray-900'}`}
                      sideOffset={6}
                      align="start"
                    >
                      {/* Profile → user's profile page */}
                      <DropdownMenu.Item 
                        onClick={() => router.push(`/profile`)}
                        className={`px-3 py-2.5 font-lexend text-[13px] cursor-pointer outline-none rounded-lg flex items-center gap-2.5 ${sidebarTheme === 'dark' ? 'hover:bg-white/[0.06] text-white' : 'hover:bg-gray-100 text-gray-800'}`}
                      >
                        <UserCircle2 className="w-4 h-4 shrink-0 text-[#7B2FFF]" />
                        Profile
                      </DropdownMenu.Item>
                      {/* Sidebar Theme */}
                      <DropdownMenu.Item 
                        onClick={(e) => { e.preventDefault(); setSidebarTheme(prev => prev === 'dark' ? 'light' : 'dark') }}
                        className={`px-3 py-2.5 font-lexend text-[13px] cursor-pointer outline-none rounded-lg flex justify-between items-center ${sidebarTheme === 'dark' ? 'hover:bg-white/[0.06] text-white' : 'hover:bg-gray-100 text-gray-800'}`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Settings2 className="w-4 h-4 shrink-0 text-gray-400" />
                          Sidebar Theme
                        </span>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${sidebarTheme === 'dark' ? 'bg-gray-700 text-gray-300' : 'bg-gray-200 text-gray-600'}`}>
                          {sidebarTheme === 'dark' ? 'Dark' : 'Light'}
                        </span>
                      </DropdownMenu.Item>
                      <DropdownMenu.Separator className={`h-px my-1 ${sidebarTheme === 'dark' ? 'bg-white/[0.08]' : 'bg-gray-200'}`} />
                      {currentUserRole !== 'owner' && (
                        <DropdownMenu.Item 
                          onClick={() => setIsLeaveModalOpen(true)}
                          className="px-3 py-2.5 font-lexend text-[13px] text-red-400 cursor-pointer outline-none hover:bg-red-500/10 rounded-lg flex items-center gap-2.5"
                        >
                          <LogOut className="w-4 h-4 shrink-0" />
                          Leave Workspace
                        </DropdownMenu.Item>
                      )}
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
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
              onClick={() => { setIsNotesOpen(false); notesOpenRef.current = false }}
              className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 z-[70] h-full w-full lg:w-[60vw] bg-[#0A0A0A] border-l border-white/[0.08] shadow-2xl flex flex-col pt-[52px] lg:pt-[72px]"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.04]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-brand-purple/20 flex items-center justify-center text-brand-purple">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-lexend font-bold text-[18px] text-white">Workspace Notes</h2>
                    <p className="font-mona text-[11px] text-[#555] uppercase tracking-wider">Syncs Automatically</p>
                    <p className="font-mona text-[10px] text-yellow-500/80">{canEditNotes ? 'Owners and admins can edit · all members can view' : 'View-only notes · owners and admins can edit'}</p>
                  </div>
                </div>
                <button 
                  onClick={() => { setIsNotesOpen(false); notesOpenRef.current = false }}
                  className="p-2 text-white/30 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 p-6">
                <textarea
                  value={notes}
                  onChange={canEditNotes ? handleNotesChange : undefined}
                  readOnly={!canEditNotes}
                  placeholder="Draft your project ideas..."
                  className={`w-full h-full bg-transparent border-none outline-none text-white/80 font-mona text-[15px] resize-none leading-relaxed placeholder-white/10 whitespace-pre-wrap ${!canEditNotes ? 'cursor-default' : ''}`}
                />
              </div>

              <div className="p-6 border-t border-white/[0.04] bg-white/[0.01] flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#22C55E]">
                  <Save className="w-3.5 h-3.5" />
                  <span className="font-jetbrains text-[11px] uppercase">Auto-Saved</span>
                </div>
                {canEditNotes && <ShinyButton
                  className="h-9 px-4 text-[13px]"
                  onClick={() => {
                    localStorage.setItem(`DEVOCEAN-notes-${workspace.id}`, notes)
                    toast.success('Notes preserved successfully.')
                    setIsNotesOpen(false)
                    notesOpenRef.current = false
                  }}
                >
                  Finish Editing
                </ShinyButton>}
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

