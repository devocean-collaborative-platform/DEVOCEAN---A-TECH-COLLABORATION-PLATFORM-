'use client'

import React from 'react'

interface WorkspaceBlockedOverlayProps {
  isBlocked: boolean
  children: React.ReactNode
  hideCompletely?: boolean
}

export default function WorkspaceBlockedOverlay({ 
  isBlocked, 
  children, 
  hideCompletely = false 
}: WorkspaceBlockedOverlayProps) {
  if (!isBlocked) return <>{children}</>
  
  if (hideCompletely) return null

  return (
    <div className="opacity-40 pointer-events-none cursor-not-allowed relative w-full h-full">
       <div className="absolute inset-0 pointer-events-auto cursor-not-allowed z-50" title="Workspace suspended" />
       {children}
    </div>
  )
}
