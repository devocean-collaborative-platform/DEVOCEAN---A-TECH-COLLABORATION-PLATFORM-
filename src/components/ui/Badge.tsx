import React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils/cn'

const badgeVariants = cva(
  'inline-flex items-center justify-center rounded-full border font-mona text-xs font-semibold uppercase tracking-wider transition-colors focus:outline-none',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-white/10 text-white hover:bg-white/20',
        primary: 'border-transparent bg-brand-purple/20 text-[#D0B3FF] hover:bg-brand-purple/30',
        cyan: 'border-transparent bg-brand-cyan/20 text-[#A3F0FF] hover:bg-brand-cyan/30',
        outline: 'border-white/20 text-white/80 hover:bg-white/5',
        domain: 'border-transparent bg-[var(--badge-bg)] text-[var(--badge-text)] hover:brightness-125 transition-all',
      },
      size: {
        sm: 'h-5 px-2 text-[10px]',
        md: 'h-6 px-3',
        lg: 'h-8 px-4 text-sm',
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  domainColorHex?: string
}

export function Badge({ className, variant, size, domainColorHex, ...props }: BadgeProps) {
  // Determine if we need to dynamically inject colors
  const style = (variant === 'domain' && domainColorHex) 
    ? { 
        '--badge-bg': `${domainColorHex}20`, // 20% opacity background 
        '--badge-text': domainColorHex
      } as React.CSSProperties
    : {}

  return (
    <div 
      className={cn(badgeVariants({ variant, size }), className)} 
      style={style}
      {...props} 
    />
  )
}

