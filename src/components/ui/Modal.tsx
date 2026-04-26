'use client'

import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils/cn'
import { X } from 'lucide-react'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  className?: string
  width?: 'sm' | 'md' | 'lg' | 'xl'
}

export function Modal({ isOpen, onClose, title, children, className, width = 'md' }: ModalProps) {
  // Trap scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  // Escape listener
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose])

  if (!isOpen) return null

  // Ensure we mount into raw body purely client-side
  if (typeof window === 'undefined') return null

  const widthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center sm:items-center sm:justify-center items-end pointer-events-auto">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300"
        onClick={onClose}
      />
      
      {/* Modal Dialog */}
      <div 
        className={cn(
          'relative z-10 w-full animate-in slide-in-from-bottom-5 sm:zoom-in-95 fade-in duration-300 sm:mx-4 mb-0 sm:mb-auto',
          widthClasses[width],
          className
        )}
      >
        <div className="shiny-3d-card border-white/5 overflow-hidden shadow-[20px_20px_40px_rgba(0,0,0,0.8),-10px_-10px_30px_rgba(255,255,255,0.02)] rounded-t-[2.5rem] rounded-b-none sm:rounded-[2.5rem]">
          {/* Subtle top-left reflection */}
          <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
          
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-white/[0.02] relative z-10">
            {title && <h3 className="text-lg font-semibold text-white">{title}</h3>}
            <button 
              onClick={onClose}
              className="ml-auto w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors text-white/60 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          
          {/* Content */}
          <div className="px-6 py-6 max-h-[85vh] sm:max-h-[75vh] overflow-y-auto relative z-10">
            {children}
          </div>
          
        </div>
      </div>
    </div>,
    document.body
  )
}

