'use client'

import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { motion, AnimatePresence } from 'framer-motion'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const TooltipProvider = TooltipPrimitive.Provider
const Tooltip = TooltipPrimitive.Root
const TooltipTrigger = TooltipPrimitive.Trigger

export function AdminTooltip({
  children,
  content,
  side = 'right',
  align = 'center',
  className,
}: {
  children: React.ReactNode
  content: React.ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  className?: string
}) {
  const [open, setOpen] = React.useState(false)

  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <span className="block w-full">
            {children}
          </span>
        </TooltipTrigger>
        <AnimatePresence>
          {open && (
            <TooltipPrimitive.Portal forceMount>
              <TooltipPrimitive.Content
                side={side}
                align={align}
                sideOffset={12}
                className={cn(
                  'z-[9999] pointer-events-none select-none',
                  'px-3 py-2 rounded-xl border border-white/10 shadow-2xl overflow-hidden backdrop-blur-xl',
                  'bg-black/80 font-lexend text-[13px] font-medium text-white/95 whitespace-nowrap',
                  className
                )}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, x: side === 'right' ? -10 : side === 'left' ? 10 : 0, y: side === 'top' ? 10 : side === 'bottom' ? -10 : 0 }}
                  animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.1 } }}
                  transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                >
                  {content}
                  <TooltipPrimitive.Arrow className="fill-black/80" width={10} height={5} />
                </motion.div>
              </TooltipPrimitive.Content>
            </TooltipPrimitive.Portal>
          )}
        </AnimatePresence>
      </Tooltip>
    </TooltipProvider>
  )
}

