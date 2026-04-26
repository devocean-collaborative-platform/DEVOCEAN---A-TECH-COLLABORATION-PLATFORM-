"use client"

import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell } from 'lucide-react'
import { NotificationPanel, type EnrichedNotification } from './NotificationPanel'

interface NotificationBellProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  notifications: any[]
}

export function NotificationBell({ notifications = [] }: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false)
  const bellRef = useRef<HTMLDivElement>(null)
  
  const unreadCount = notifications.filter(n => !n.is_read).length

  // Track previous unread count to trigger animation
  const prevUnreadCount = useRef(unreadCount)
  const [bump, setBump] = useState(false)

  useEffect(() => {
    if (unreadCount > prevUnreadCount.current) {
      setBump(true)
      setTimeout(() => setBump(false), 300)
    }
    prevUnreadCount.current = unreadCount
  }, [unreadCount])

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className="relative" ref={bellRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="relative flex items-center justify-center p-2 rounded-full hover:bg-white/5 transition-colors group"
      >
        <Bell className="w-4.5 h-4.5 text-[#A0A0A0] group-hover:text-white transition-colors" />
        
        {unreadCount > 0 && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: bump ? 1.2 : 1 }}
            transition={{ 
              type: 'spring', 
              stiffness: 500, 
              damping: bump ? 10 : 20,
              mass: 1
            }}
            className="absolute -top-0.5 -right-0.5 box-content min-w-[18px] min-h-[18px] h-[18px] rounded-full bg-[#7B2FFF] border-2 border-[#000000] flex items-center justify-center px-1 shadow-lg"
          >
            <span className="font-lexend font-bold text-[11px] text-white leading-none mt-[1px]">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          </motion.div>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <NotificationPanel 
            notifications={notifications} 
            onClose={() => setIsOpen(false)} 
          />
        )}
      </AnimatePresence>
    </div>
  )
}

