'use client'

import dynamic from 'next/dynamic'

const OpinionsFeedView = dynamic(() => import('./OpinionsFeedView'), { 
  ssr: false 
})

export default function OpinionsPage() {
  return <OpinionsFeedView />
}
