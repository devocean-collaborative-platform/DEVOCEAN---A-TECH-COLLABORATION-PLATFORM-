'use client'

import React from 'react'

interface MilestoneProgressRingProps {
  value: number       // 0-100
  size?: number       // px
  strokeWidth?: number
  color?: string
  trackColor?: string
  label?: string
  subLabel?: string
  className?: string
}

export function MilestoneProgressRing({
  value,
  size = 80,
  strokeWidth = 6,
  color = '#7B2FFF',
  trackColor = 'rgba(255,255,255,0.06)',
  label,
  subLabel,
  className = '',
}: MilestoneProgressRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (value / 100) * circumference

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        {/* Progress */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      {/* Center label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {label !== undefined && (
          <span className="font-lexend font-bold text-white leading-none" style={{ fontSize: size * 0.22 }}>
            {label}
          </span>
        )}
        {subLabel && (
          <span className="font-mona text-white/40 leading-none mt-0.5" style={{ fontSize: size * 0.13 }}>
            {subLabel}
          </span>
        )}
      </div>
    </div>
  )
}
