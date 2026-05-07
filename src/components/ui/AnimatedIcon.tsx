'use client'

import React, { useEffect, useRef } from 'react'

interface AnimatedIconProps {
  src: string
  trigger?: 'hover' | 'loop' | 'click' | 'morph' | 'in' | 'out' | 'hover-morph' | 'loop-reflection'
  colors?: string
  size?: number
  className?: string
  delay?: number
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'lord-icon': any
    }
  }
}

export const AnimatedIcon = ({
  src,
  trigger = 'hover',
  colors = 'primary:#ffffff,secondary:#00e5ff',
  size = 32,
  className = '',
  delay = 0
}: AnimatedIconProps) => {
  const iconRef = useRef<any>(null)

  return (
    <div className={className} style={{ width: size, height: size }}>
      <lord-icon
        ref={iconRef}
        src={src}
        trigger={trigger}
        colors={colors}
        delay={delay}
        style={{ width: size, height: size }}
      />
    </div>
  )
}
