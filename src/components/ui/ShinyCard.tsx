import React from 'react'
import { cn } from '@/lib/utils/cn'
import BorderGlow from './BorderGlow'

interface ShinyCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  spotlight?: boolean
  backgroundColor?: string
  withGlow?: boolean
}

export const ShinyCard = React.forwardRef<HTMLDivElement, ShinyCardProps>(
  ({ className, children, spotlight = false, backgroundColor = '#1b1b20', withGlow = false, ...props }, ref) => {
    
    const InnerContent = (
      <>
        {/* Very subtle top-left light source border enhancement */}
        <div className="absolute inset-0 block pointer-events-none rounded-[inherit] border-t border-l border-white/[0.03] z-0"></div>
        
        {/* Optional glowing center spotlight */}
        {spotlight && (
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[80%] rounded-full opacity-5 blur-[100px] bg-brand-purple"></div>
          </div>
        )}
        
        {/* Content container */}
        <div className="relative z-10 w-full h-full flex flex-col">
          {children}
        </div>
      </>
    )

    if (withGlow) {
      return (
        <BorderGlow
          className={className}
          backgroundColor={backgroundColor}
          colors={['#7E2FFF', '#00F0FF', '#7E2FFF']}
          borderRadius={16}
          fillOpacity={0}
        >
          <div
            ref={ref}
            className={cn(
              'relative w-full h-full flex flex-col',
              'transition-all duration-300'
            )}
            {...props}
          >
            {InnerContent}
          </div>
        </BorderGlow>
      )
    }

    return (
      <div
        ref={ref}
        className={cn(
          'relative w-full h-full flex flex-col overflow-hidden',
          'shiny-3d-card',
          'transition-all duration-300',
          className
        )}
        style={{ 
          background: backgroundColor !== 'transparent' && backgroundColor !== 'rgba(5, 5, 5, 1)' ? backgroundColor : undefined,
          ...props.style
        }}
        {...props}
      >
        {InnerContent}
      </div>
    )
  }
)

ShinyCard.displayName = 'ShinyCard'

