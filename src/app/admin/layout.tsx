import React from 'react'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/admin/requireAdmin'
import { AdminSidebar } from '@/components/admin/AdminSidebar'

export const metadata = {
  title: 'DEVOCEAN Admin',
  description: 'DEVOCEAN Platform Administration',
}

// ─────────────────────────────────────────────────────────────────────────────
// Admin Root Layout
// ─────────────────────────────────────────────────────────────────────────────

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // 1. Silent boundary guard
  // requireAdmin() throws AdminAccessError if fail auth/roles. 
  // We catch it and throw a Next.js NEXT_REDIRECT silently.
  const adminProfile = await requireAdmin().catch(() => null)
  
  if (!adminProfile) {
    redirect('/')
  }

  // 2. Admin shell architecture — completely separate from standard (main)
  return (
    <div className="flex w-full min-h-screen bg-[#050505] text-white overflow-hidden font-lexend">
      <AdminSidebar />
      <main className="flex-1 flex flex-col min-h-screen overflow-x-hidden relative transition-all duration-300">
        <div className="flex-1 w-full p-8 relative z-10">
          {children}
        </div>
      </main>
    </div>
  )
}

