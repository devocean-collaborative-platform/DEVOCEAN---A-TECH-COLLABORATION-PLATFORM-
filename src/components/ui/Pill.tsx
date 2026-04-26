import React from 'react'
import { cn } from '@/lib/utils/cn'

export interface PillProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string
  isActive?: boolean
  onClick?: () => void
  icon?: string | React.ReactNode
}

export function Pill({ label, isActive, icon, onClick, className, ...props }: PillProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all duration-300 cursor-pointer select-none',
        isActive 
          ? 'bg-white text-black border-transparent shadow-[0_0_15px_rgba(255,255,255,0.4)]' 
          : 'bg-surface-darker text-white/70 border-white/10 hover:bg-white/5 hover:text-white hover:border-white/20',
        className
      )}
      {...props}
    >
      {icon && <span className="text-base">{icon}</span>}
      <span>{label}</span>
    </div>
  )
}

