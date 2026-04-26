'use client'

import React, { useState, useCallback } from 'react'
import { CollaborationModal, ReceiverUser } from './CollaborationModal'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { Loader2, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils/cn'

export interface CollaborationButtonProps {
  receiver: ReceiverUser
  currentUserId?: string
  className?: string
  variant?: 'solid' | 'outline' | 'icon'
  children?: React.ReactNode
}

export function CollaborationButton({ 
  receiver, 
  currentUserId, 
  className = '', 
  variant = 'solid',
  children,
}: CollaborationButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  
  const [existingWorkspaces, setExistingWorkspaces] = useState<any[]>([])
  const [userProjects, setUserProjects] = useState<any[]>([])
  const [userFullName, setUserFullName] = useState<string>('')

  // Hide button entirely if trying to collaborate with oneself
  if (currentUserId === receiver.id) {
    return null
  }

  const handleOpen = useCallback(async (e: React.MouseEvent) => {
    // CRITICAL: Always prevent default to stop any parent link/form navigation
    e.preventDefault()
    e.stopPropagation()

    if (!currentUserId) {
      toast.error('You must be signed in to collaborate.')
      return
    }

    setIsLoading(true)
    try {
      const res = await fetch('/api/collaboration/context', {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        // No caching — always get fresh context data
        cache: 'no-store',
      })

      if (!res.ok) {
        // API error — still open the modal with empty workspaces 
        // so user can create a new one. Don't block the flow.
        console.warn('[CollaborationButton] Context API returned', res.status, '— opening with defaults')
        setExistingWorkspaces([])
        setUserProjects([])
        setIsOpen(true)
        return
      }

      const data = await res.json()
      setExistingWorkspaces(data.existingWorkspaces || [])
      setUserProjects(data.userProjects || [])
      setUserFullName(data.userFullName || '')
      setIsOpen(true)
    } catch (err: any) {
      // Network failure — still open the modal in "new workspace" mode
      // rather than blocking the user entirely
      console.warn('[CollaborationButton] Context fetch failed, opening with defaults:', err?.message)
      setExistingWorkspaces([])
      setUserProjects([])
      setUserFullName('')
      setIsOpen(true)
    } finally {
      setIsLoading(false)
    }
  }, [currentUserId])

  const handleClose = useCallback(() => {
    setIsOpen(false)
  }, [])

  const renderButtonContent = () => {
    if (isLoading) {
      return <Loader2 className="w-4 h-4 animate-spin" />
    }
    if (children) {
      return children
    }
    if (variant === 'icon') {
      return <Zap className="w-5 h-5 text-[#00E5FF]" />
    }
    return (
      <>
        <Zap className="w-4 h-4" />
        <span>Collaborate</span>
      </>
    )
  }

  return (
    <>
      <ShinyButton
        onClick={handleOpen}
        disabled={isLoading}
        variant={variant === 'solid' ? 'default' : 'ghost'}
        className={cn(
          "transition-all",
          variant === 'solid' && "min-w-[140px]",
          variant === 'outline' && "border border-white/20 bg-white/5 hover:bg-white/10",
          variant === 'icon' && "w-10 h-10 p-0 rounded-full border border-white/10 bg-[#1b1b20] shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] hover:shadow-[0_0_15px_rgba(0,229,255,0.2)] hover:border-cyan-400/30",
          className
        )}
      >
        {renderButtonContent()}
      </ShinyButton>

      {isOpen && (
        <CollaborationModal
          isOpen={isOpen}
          onClose={handleClose}
          receiver={receiver}
          existingWorkspaces={existingWorkspaces}
          userProjects={userProjects}
          userFullName={userFullName}
        />
      )}
    </>
  )
}

