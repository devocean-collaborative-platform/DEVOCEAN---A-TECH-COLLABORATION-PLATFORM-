'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Heart, MessageCircle, ArrowRight, LinkIcon, X } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils/cn'

interface Opinion {
  id: string
  title: string | null
  body: string
  like_count: number
  comment_count: number
  created_at: string
  image_urls?: string[] | null
  link_urls?: string[] | null
  link_titles?: string[] | null
  opinion_hashtags: { hashtag: string }[]
}

interface OpinionsPreviewProps {
  opinions: Opinion[]
  userId: string
  isOwner: boolean
}

export default function OpinionsPreview({ opinions, userId, isOwner }: OpinionsPreviewProps) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [expandedOpinions, setExpandedOpinions] = useState<Set<string>>(new Set())
  const [previewImage, setPreviewImage] = useState<string | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (opinions.length === 0 && !isOwner) return null

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const newExpanded = new Set(expandedOpinions)
    if (newExpanded.has(id)) {
      newExpanded.delete(id)
    } else {
      newExpanded.add(id)
    }
    setExpandedOpinions(newExpanded)
  }

  const handleImageClick = (url: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setPreviewImage(url)
  }

  const handleCardClick = (id: string) => {
    router.push(`/opinions/${id}`)
  }

  return (
    <section className="shiny-3d-card p-8 group relative overflow-hidden">
      {/* Subtle top-left light source reflection */}
      <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
      
      <div className="relative z-10">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
          <span>💬</span> My Opinions
        </h2>
        <Link href="/opinions" className="flex items-center gap-1 text-xs text-purple-400 font-medium transition-colors">
          View More <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {opinions.length === 0 ? (
        <div className="text-center py-8 text-gray-500 text-sm">
          No opinions shared yet.
        </div>
      ) : (
        <div className="space-y-4">
          {opinions.map((opinion) => (
            <div 
              key={opinion.id} 
              onClick={() => handleCardClick(opinion.id)}
              className="group p-5 rounded-2xl mb-4 shiny-3d-card border-none cursor-pointer transition-all relative overflow-hidden shadow-[inset_1px_1px_2px_rgba(255,255,255,0.02),4px_4px_8px_rgba(0,0,0,0.5)]"
            >
              {/* Subtle top-left light source reflection for child card */}
              <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
              {opinion.title && (
                <h3 className="font-semibold text-white text-sm mb-2 transition-colors">
                  {opinion.title}
                </h3>
              )}
              <div className="relative">
                <p className={cn(
                  "text-muted-foreground text-sm leading-relaxed mb-3 whitespace-pre-wrap break-words",
                  mounted && !expandedOpinions.has(opinion.id) && opinion.body.length > 220 && "line-clamp-4"
                )}>
                  {opinion.body}
                </p>
                
                {mounted && opinion.body.length > 220 && (
                  <button
                    type="button"
                    onClick={(e) => toggleExpand(opinion.id, e)}
                    className="text-xs font-bold text-purple-400 mb-4 tracking-wide uppercase relative z-20"
                    suppressHydrationWarning
                  >
                    {expandedOpinions.has(opinion.id) ? 'Collapse' : 'See more'}
                  </button>
                )}
              </div>

              {/* Images */}
              {opinion.image_urls && opinion.image_urls.length > 0 && (
                <div 
                  className="mb-4 rounded-xl overflow-hidden border border-[var(--card-border)] bg-[var(--sidebar-bg)] cursor-zoom-in relative z-20"
                  onClick={(e) => handleImageClick(opinion.image_urls![0], e)}
                >
                  <img 
                    src={opinion.image_urls[0]} 
                    alt="Opinion Image" 
                    className="w-full h-auto max-h-[300px] object-cover transition-transform duration-500"
                  />
                </div>
              )}

              {/* Links */}
              {opinion.link_urls && opinion.link_urls.length > 0 && (
                <div className="flex flex-col gap-2 mb-4 relative z-20">
                  {opinion.link_urls.map((url, idx) => {
                    const title = opinion.link_titles?.[idx] || url
                    return (
                      <a 
                        key={url} 
                        href={url.startsWith('http') ? url : `https://${url}`}
                        target="_blank" 
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-2 p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20 transition-colors w-full group/link"
                      >
                        <LinkIcon className="w-3.5 h-3.5 text-blue-400 group-hover/link:text-blue-300" />
                        <span className="text-xs font-semibold text-blue-300 group-hover/link:text-blue-200 truncate flex-1">
                          {title}
                        </span>
                      </a>
                    )
                  })}
                </div>
              )}

              {/* Hashtags */}
              {opinion.opinion_hashtags && opinion.opinion_hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {opinion.opinion_hashtags.slice(0, 4).map(({ hashtag }) => (
                    <span key={hashtag} className="text-xs text-purple-400/70 font-medium">
                      #{hashtag}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-4 text-gray-500 text-xs">
                <span className="flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5" /> {opinion.like_count}
                </span>
                <span className="flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" /> {opinion.comment_count}
                </span>
                <span className="ml-auto">
                  {mounted && formatDistanceToNow(new Date(opinion.created_at), { addSuffix: true })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
      </div>

      {/* Lightbox Modal */}
      {previewImage && (
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 md:p-8 animate-in fade-in duration-300"
          onClick={() => setPreviewImage(null)}
        >
          <button 
            className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white transition-colors border border-white/10"
            onClick={() => setPreviewImage(null)}
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="relative max-w-5xl w-full h-full flex items-center justify-center">
            <img 
              src={previewImage} 
              alt="Preview" 
              className="max-w-full max-h-full object-contain rounded-xl shadow-2xl shadow-purple-500/10 border border-white/5 animate-in zoom-in-95 duration-300"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </section>
  )
}

