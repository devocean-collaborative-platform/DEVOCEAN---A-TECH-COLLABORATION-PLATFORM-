'use client'

import React from 'react'

interface StorageIndicatorProps {
  usedBytes: number
  limitBytes?: number
}

function formatBytes(bytes: number) {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export default function StorageIndicator({ usedBytes, limitBytes = 5368709120 }: StorageIndicatorProps) {
  const percentage = limitBytes > 0 ? (usedBytes / limitBytes) * 100 : 0
  const clampedPercentage = Math.min(Math.max(percentage, 0), 100)

  let fillColor = 'bg-green-500'
  if (clampedPercentage > 70 && clampedPercentage <= 90) {
    fillColor = 'bg-amber-500'
  } else if (clampedPercentage > 90) {
    fillColor = 'bg-red-500'
  }

  const isFull = clampedPercentage >= 100

  return (
    <div className="flex flex-col gap-1.5 w-full px-4 py-2 mt-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] text-white/70 tracking-tight">
          {formatBytes(usedBytes)} / {formatBytes(limitBytes)} used
        </span>
        {isFull && (
          <span className="font-mono text-[10px] text-red-400 uppercase tracking-wider font-semibold">
            Full
          </span>
        )}
      </div>
      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
        <div 
          className={`h-full ${fillColor} transition-all duration-500 ease-out rounded-full`}
          style={{ width: `${clampedPercentage}%` }}
        />
      </div>
    </div>
  )
}
