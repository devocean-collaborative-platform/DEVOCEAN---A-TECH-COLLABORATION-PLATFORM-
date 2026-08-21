'use client'

import React, { useState } from 'react'

interface ShowMoreTextProps {
  text: string
  maxLength?: number
  className?: string
  buttonClassName?: string
}

export function ShowMoreText({ 
  text, 
  maxLength = 150, 
  className = "", 
  buttonClassName = "text-gray-400 text-[12px] font-medium mt-1 hover:text-gray-300 transition-colors" // Light gray color as requested
}: ShowMoreTextProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!text) return null

  if (text.length <= maxLength) {
    return <p className={className}>{text}</p>
  }

  return (
    <div className={className}>
      <p style={{ whiteSpace: 'pre-wrap' }} className="inline">
        {isExpanded ? text : `${text.slice(0, maxLength)}...`}
      </p>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className={buttonClassName}
        style={{ marginLeft: '4px' }}
      >
        {isExpanded ? 'less' : 'more'}
      </button>
    </div>
  )
}
