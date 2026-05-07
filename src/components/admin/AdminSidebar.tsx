'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { AdminTooltip } from './AdminTooltip'
import {
  LayoutDashboard,
  Star,
  FolderGit2,
  MessageSquareQuote,
  Users,
  Building2,
  Activity,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ScrollText,
  LifeBuoy,
  ShieldCheck
} from 'lucide-react'

// ─────────────────────────────────────────────────────────────────────────────
// Admin Sidebar Configuration
// ─────────────────────────────────────────────────────────────────────────────

const ADMIN_NAVIGATION = [
  { label: 'Dashboard',    href: '/admin',              icon: LayoutDashboard },
  { label: 'Reviews',      href: '/admin/reviews',      icon: Star },
  { label: 'Projects',     href: '/admin/projects',     icon: FolderGit2 },
  { label: 'Opinions',     href: '/admin/opinions',     icon: MessageSquareQuote },
  { label: 'Users',        href: '/admin/users',        icon: Users },
  { label: 'Teams',        href: '/admin/workspaces',   icon: Building2 },
  { label: 'Feedback',     href: '/admin/feedback',     icon: LifeBuoy },
  { label: 'Verifications', href: '/admin/verifications', icon: ShieldCheck },
  { label: 'Engagement',   href: '/admin/engagement',   icon: Activity },
  { label: 'Activity Log', href: '/admin/activity-log', icon: ScrollText },
]

const LS_KEY = 'DEVOCEAN_admin_sidebar_collapsed'

// ─────────────────────────────────────────────────────────────────────────────
// AdminSidebar
// ─────────────────────────────────────────────────────────────────────────────

export function AdminSidebar() {
  const pathname = usePathname()

  // Persist collapse state in localStorage so it survives navigation
  const [collapsed, setCollapsed] = useState<boolean>(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem(LS_KEY)
    if (saved !== null) setCollapsed(saved === 'true')
    setMounted(true)
  }, [])

  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem(LS_KEY, String(next))
  }

  // Avoid layout shift on SSR
  if (!mounted) return <div className="w-[240px] flex-shrink-0 h-screen" />

  return (
    <aside
      style={{ width: collapsed ? '72px' : '240px' }}
      className="
        relative flex-shrink-0 h-screen sticky top-0
        bg-[#0A0A0A] border-r border-white/[0.05]
        flex flex-col pt-8 pb-4
        transition-[width] duration-300 ease-in-out
        overflow-hidden
      "
    >
      {/* ── Top Toggle Bar (Ultra Visible) ─────────────────────────────── */}
      <div className="px-4 py-2 flex justify-end border-b border-white/[0.03]">
        <AdminTooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right"><button
            onClick={toggle}
            className="
              flex items-center justify-center
              w-8 h-8 rounded-full
              bg-red-500/10 hover:bg-red-500/20
              border border-red-500/30 hover:border-red-500/50
              transition-all duration-200 cursor-pointer group
            "
          >
            {collapsed 
              ? <ChevronRight className="w-4 h-4 text-red-500 brightness-125" /> 
              : <ChevronLeft  className="w-4 h-4 text-red-500 brightness-125" />
            }
          </button></AdminTooltip>
      </div>

      {/* ── Brand Header ─────────────────────────────────────────────────── */}
      <div className="px-4 mt-6 mb-8 flex items-center gap-3 overflow-hidden">
        {/* Actual Logo Image */}
        <div className="flex-shrink-0 w-9 h-9 relative rounded-lg overflow-hidden shadow-[0_0_15px_rgba(123,47,255,0.3)]">
          <Image 
            src="/logo-original.png" 
            alt="DEVOCEAN Logo" 
            fill 
            className="object-contain" 
            priority
          />
        </div>

        {/* Text — fades out when collapsed */}
        <div
          className="flex flex-col flex-1 overflow-hidden transition-all duration-300"
          style={{ opacity: collapsed ? 0 : 1, width: collapsed ? 0 : 'auto' }}
        >
          <span className="font-lexend font-bold text-[17px] tracking-tight text-white/90 whitespace-nowrap">
            DEVOCEAN
          </span>
          <span className="font-mono text-[#7B2FFF] text-[11px] uppercase font-bold tracking-[0.15em] whitespace-nowrap">
            Admin Panel
          </span>
        </div>
      </div>

      {/* ── Navigation ───────────────────────────────────────────────────── */}
      <nav className="flex-1 px-2 flex flex-col gap-1 overflow-y-auto overflow-x-hidden">
        {ADMIN_NAVIGATION.map((item) => {
          const isActive = pathname === item.href

          return (
            <AdminTooltip 
              key={item.href} 
              content={item.label} 
              side="right" 
              className={!collapsed ? 'hidden' : ''}
            ><Link
                href={item.href}
                className={`
                  relative flex items-center gap-3 rounded-xl
                  transition-all duration-200 group
                  ${collapsed ? 'justify-center px-0 py-3' : 'px-3 py-2.5'}
                  ${isActive
                    ? 'bg-[#7B2FFF] text-white shadow-[0_4px_15px_rgba(123,47,255,0.3)]'
                    : 'text-[#A0A0A0] hover:bg-white/[0.05] hover:text-white'
                  }
                `}
              >
                <item.icon
                  className={`
                    w-[18px] h-[18px] flex-shrink-0 transition-colors
                    ${isActive ? 'text-white' : 'text-[#888] group-hover:text-white'}
                  `}
                />

                {/* Label — slides away when collapsed */}
                <span
                  className="font-lexend text-[13.5px] font-medium whitespace-nowrap overflow-hidden transition-all duration-300"
                  style={{ opacity: collapsed ? 0 : 1, maxWidth: collapsed ? 0 : 200 }}
                >
                  {item.label}
                </span>

                {/* Active indicator pill for collapsed state */}
                {isActive && collapsed && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-[#7B2FFF] rounded-r-full" />
                )}
              </Link></AdminTooltip>
          )
        })}
      </nav>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <div className="px-2 mt-4 border-t border-white/[0.05] pt-4 flex flex-col gap-1">
        {/* Return to platform */}
        <AdminTooltip content="Return to Platform" side="right" className={!collapsed ? 'hidden' : ''}><Link
            href="/"
            className={`
              flex items-center gap-3 rounded-xl
              text-[#888] hover:text-white hover:bg-white/[0.05]
              transition-all duration-200 group
              ${collapsed ? 'justify-center px-0 py-3' : 'px-3 py-2.5'}
            `}
          >
            <ArrowLeft className="w-[18px] h-[18px] flex-shrink-0 group-hover:text-white transition-colors" />
            <span
              className="font-lexend text-[13px] whitespace-nowrap overflow-hidden transition-all duration-300"
              style={{ opacity: collapsed ? 0 : 1, maxWidth: collapsed ? 0 : 200 }}
            >
              Return to Platform
            </span>
          </Link></AdminTooltip>
      </div>
    </aside>
  )
}

