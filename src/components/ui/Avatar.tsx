import React from 'react'
import Image from 'next/image'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils/cn'

const avatarVariants = cva(
  'relative inline-block rounded-full bg-surface-darker flex items-center justify-center overflow-visible',
  {
    variants: {
      size: {
        sm: 'w-8 h-8',
        md: 'w-10 h-10',
        lg: 'w-14 h-14',
        xl: 'w-20 h-20',
        xxl: 'w-24 h-24', // Used for profile pages
      },
      ring: {
        none: '',
        cyan: 'p-[2px] bg-gradient-to-b from-brand-cyan to-transparent shiny-border-animated',
        purple: 'p-[2px] bg-gradient-to-b from-brand-purple to-transparent shiny-border-animated',
        domain: 'p-[2px] bg-gradient-to-b from-[var(--domain-color,var(--brand-purple))] to-transparent shiny-border-animated',
        glow: 'avatar-glow',
      }
    },
    defaultVariants: {
      size: 'md',
      ring: 'none',
    },
  }
)

interface AvatarProps extends VariantProps<typeof avatarVariants> {
  src?: string | null
  seed?: string | null
  alt?: string
  fallback?: string
  className?: string
  isOnline?: boolean
  domainColorHex?: string
}

export function Avatar({ src, seed, alt = 'Avatar', fallback, size, ring, className, isOnline, domainColorHex }: AvatarProps) {
  // Use provided src or fallback to DiceBear if seed is available
  const effectiveSrc = src || (seed ? `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}` : null)

  // If domain layout is requested and we have a hex, map to a CSS variable to pass to the tailwind custom class
  const dynamicStyle = (ring === 'domain' && domainColorHex) 
    ? { '--domain-color': domainColorHex } as React.CSSProperties 
    : {}

  return (
    <div className={cn(avatarVariants({ size, ring }), className)} style={dynamicStyle}>
      <div className="relative w-full h-full rounded-full overflow-hidden bg-surface-darker flex items-center justify-center font-mona text-xs">
        {effectiveSrc ? (
          <Image
            src={effectiveSrc}
            alt={alt}
            fill
            unoptimized={effectiveSrc.includes('dicebear.com')}
            className="object-cover w-full h-full"
          />
        ) : (
          <span className="text-white/50 font-medium">
            {fallback || alt.charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      {isOnline !== undefined && (
        <div 
          className={cn(
            "absolute bottom-0 right-0 rounded-full border-2 border-black z-10",
            isOnline ? "bg-status-success shadow-[0_0_8px_rgba(34,197,94,0.6)]" : "bg-text-dim",
            size === 'sm' ? "w-2.5 h-2.5" : 
            size === 'md' ? "w-3 h-3" : 
            size === 'lg' ? "w-3.5 h-3.5" : "w-5 h-5"
          )}
        />
      )}
    </div>
  )
}

