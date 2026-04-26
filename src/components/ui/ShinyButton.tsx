import React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils/cn'

const shinyButtonVariants = cva(
  'relative inline-flex items-center justify-center font-mona font-medium overflow-hidden transition-all duration-300 transform active:scale-95 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: [
          'bg-[linear-gradient(145deg,#2c2c2e,#0a0a0c,#1c1c1e)]',
          'text-white font-bold tracking-wider',
          'border border-white/10',
          'shadow-[8px_8px_16px_rgba(0,0,0,0.6),-4px_-4px_12px_rgba(255,255,255,0.02),inset_0_1px_2px_rgba(255,255,255,0.1),inset_0_-2px_4px_rgba(0,0,0,0.8)]',
          'hover:-translate-y-1 hover:scale-[1.02]',
          'hover:shadow-[12px_12px_24px_rgba(0,0,0,0.7),-6px_-6px_20px_rgba(255,255,255,0.04),inset_0_1px_2px_rgba(255,255,255,0.15),inset_0_-2px_4px_rgba(0,0,0,1),0_0_20px_rgba(255,255,255,0.05)]',
          'active:translate-y-0.5 active:scale-[0.98]',
          'active:shadow-[inset_6px_6px_12px_rgba(0,0,0,0.8),inset_-2px_-2px_8px_rgba(255,255,255,0.02)]',
        ],
        primary: [
          'bg-[linear-gradient(145deg,#8C46FF,#6010E5,#4A00B8)]', // Using domain-genai styling
          'text-white',
          'border border-brand-purple/50',
          'shadow-[inset_0_1px_rgba(255,255,255,0.3),0_4px_6px_-1px_rgba(0,0,0,0.5),0_2px_4px_-1px_rgba(123,47,255,0.4),inset_0_-1px_1px_rgba(0,0,0,1)]',
          'hover:-translate-y-[2px]',
          'hover:shadow-[inset_0_1px_rgba(255,255,255,0.4),0_10px_15px_-3px_rgba(123,47,255,0.5),0_4px_6px_-2px_rgba(123,47,255,0.4),inset_0_-1px_1px_rgba(0,0,0,1),0_0_20px_rgba(123,47,255,0.8)]',
          'active:translate-y-0',
          'active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.5),0_0_0_rgba(123,47,255,0.5)]',
        ],
        cyan: [
          'bg-[linear-gradient(145deg,#00E5FF,#00BBDD,#0088AA)]',
          'text-black font-bold',
          'border border-brand-cyan/50',
          'shadow-[inset_0_1px_rgba(255,255,255,0.6),0_4px_6px_-1px_rgba(0,0,0,0.5),0_2px_4px_-1px_rgba(0,212,255,0.3),inset_0_-1px_1px_rgba(0,0,0,0.5)]',
          'hover:-translate-y-[2px]',
          'hover:shadow-[inset_0_1px_rgba(255,255,255,0.8),0_10px_15px_-3px_rgba(0,212,255,0.5),0_4px_6px_-2px_rgba(0,212,255,0.4),inset_0_-1px_1px_rgba(0,0,0,0.5),0_0_20px_rgba(0,212,255,0.8)]',
          'active:translate-y-0',
          'active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.3),0_0_0_rgba(0,212,255,0.5)]',
        ],
        danger: [
          'bg-[linear-gradient(145deg,#FF5555,#CC0000,#990000)]',
          'text-white',
          'border border-brand-red/50',
          'shadow-[inset_0_1px_rgba(255,255,255,0.3),0_4px_6px_-1px_rgba(0,0,0,0.5),0_2px_4px_-1px_rgba(239,68,68,0.4),inset_0_-1px_1px_rgba(0,0,0,1)]',
          'hover:-translate-y-[2px]',
          'hover:shadow-[inset_0_1px_rgba(255,255,255,0.4),0_10px_15px_-3px_rgba(239,68,68,0.5),0_4px_6px_-2px_rgba(239,68,68,0.4),inset_0_-1px_1px_rgba(0,0,0,1),0_0_20px_rgba(239,68,68,0.8)]',
          'active:translate-y-0',
          'active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.5),0_0_0_rgba(239,68,68,0.5)]',
        ],
        success: [
          'bg-[linear-gradient(145deg,#22c55e,#16a34a,#15803d)]',
          'text-white',
          'border border-green-500/50',
          'shadow-[inset_0_1px_rgba(255,255,255,0.3),0_4px_6px_-1px_rgba(0,0,0,0.5),0_2px_4px_-1px_rgba(34,197,94,0.4),inset_0_-1px_1px_rgba(0,0,0,1)]',
          'hover:-translate-y-[2px]',
          'hover:shadow-[inset_0_1px_rgba(255,255,255,0.4),0_10px_15px_-3px_rgba(34,197,94,0.5),0_4px_6px_-2px_rgba(34,197,94,0.4),inset_0_-1px_1px_rgba(0,0,0,1),0_0_20px_rgba(34,197,94,0.8)]',
          'active:translate-y-0',
          'active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.5),0_0_0_rgba(34,197,94,0.5)]',
        ],
        ghost: [
          'bg-transparent',
          'text-white/80',
          'hover:text-white',
          'hover:bg-white/5',
          'hover:-translate-y-[1px]',
        ],
      },
      size: {
        default: 'h-10 px-4 py-2 text-sm rounded-md',
        sm: 'h-8 px-4 text-xs rounded-[16px]',
        md: 'h-10 px-6 text-sm rounded-[20px]',
        lg: 'h-12 px-8 text-base rounded-[24px]',
        xl: 'h-14 px-10 text-lg rounded-[28px]',
        icon: 'h-10 w-10 min-w-10 rounded-full',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
)

export interface ShinyButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof shinyButtonVariants> {
  asChild?: boolean
}

const ShinyButton = React.forwardRef<HTMLButtonElement, ShinyButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    return (
      <button
        type={props.type || 'button'}
        className={cn(shinyButtonVariants({ variant, size, className }))}
        ref={ref}
        suppressHydrationWarning
        {...props}
      >
        {/* Subtle top reflection overlay specific to Shiny aesthetic */}
        {variant !== 'ghost' && (
          <span className="absolute inset-0 block rounded-inherit pointer-events-none bg-[linear-gradient(180deg,rgba(255,255,255,0.1)_0%,rgba(255,255,255,0)_100%)] opacity-50 z-0"></span>
        )}
        <span className="relative z-10 flex items-center justify-center gap-2">
          {props.children}
        </span>
      </button>
    )
  }
)

ShinyButton.displayName = 'ShinyButton'

export { ShinyButton, shinyButtonVariants }

