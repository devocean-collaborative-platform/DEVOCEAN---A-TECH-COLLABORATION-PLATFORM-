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
  image_urls?: string[] | string | null
  link_urls?: string[] | string | null
  link_titles?: string[] | string | null
  opinion_hashtags: { hashtag: string }[]
}

interface OpinionsPreviewProps {
  opinions: Opinion[]
  userId: string
  isOwner: boolean
}

// Helper to safely parse stringified JSON arrays if needed
const parseArray = (data: any): string[] => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
      return [data];
    } catch (e) {
      // If it's a single URL/string not in JSON format
      if (data.trim() !== '') return [data];
      return [];
    }
  }
  return [];
};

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
    <div className="relative w-full">
      <div className="relative z-10">
      <div className="flex items-center justify-between mb-8 px-4">
        <h2 className="text-[10px] font-bold text-white uppercase tracking-[0.3em] flex items-center gap-3">
          <div className="w-1.5 h-1.5 rounded-full bg-purple-500 shadow-[0_0_10px_rgba(163,82,255,0.8)]" />
          My Opinions
        </h2>
        <Link href="/opinions" className="flex items-center gap-2 text-[10px] text-purple-400 font-black uppercase tracking-widest hover:text-purple-300 transition-colors">
          View More <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
      
      {opinions.length === 0 ? (
        <div className="text-center py-20 bg-white/[0.02] rounded-3xl border border-white/[0.05] text-gray-500 text-xs font-medium uppercase tracking-widest">
          No opinions shared yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {opinions.map((opinion) => {
            const images = parseArray(opinion.image_urls);
            const links = parseArray(opinion.link_urls);
            const linkTitles = parseArray(opinion.link_titles);

            return (
              <div 
                key={opinion.id} 
                className="group p-6 rounded-[24px] bg-[#0a0a0a] border border-white/[0.05] shadow-[0_20px_50px_rgba(0,0,0,0.3)] transition-all relative overflow-hidden flex flex-col"
              >
                {/* Subtle accent glow */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/5 blur-[100px] -mr-32 -mt-32 rounded-full pointer-events-none" />
                
                {opinion.title && (
                  <h3 className="text-xs font-black text-white mb-4 tracking-tight leading-tight">
                    {opinion.title}
                  </h3>
                )}
                
                <div className="relative flex-1">
                  <p className={cn(
                    "text-gray-400 text-[10px] md:text-[11px] leading-relaxed mb-4 whitespace-pre-wrap break-words font-medium",
                    mounted && !expandedOpinions.has(opinion.id) && opinion.body.length > 220 && "line-clamp-4"
                  )}>
                    {opinion.body}
                  </p>
                  
                  {mounted && opinion.body.length > 220 && (
                    <button
                      type="button"
                      onClick={(e) => toggleExpand(opinion.id, e)}
                      className="text-[10px] font-black text-purple-400 mb-6 tracking-[0.2em] uppercase hover:text-purple-300 transition-colors relative z-20"
                      suppressHydrationWarning
                    >
                      {expandedOpinions.has(opinion.id) ? 'Collapse Content' : 'Read Full Opinion'}
                    </button>
                  )}
                </div>

                {/* Images */}
                {images.length > 0 && (
                  <div 
                    className="mb-6 -mx-6 rounded-none overflow-hidden border-y border-white/5 bg-[#111] cursor-zoom-in relative z-20 group/img"
                    onClick={(e) => handleImageClick(images[0], e)}
                  >
                    <img 
                      src={images[0]} 
                      alt="Opinion Image" 
                      className="w-full h-auto object-contain transition-transform duration-700 group-hover/img:scale-105 rounded-none"
                      onError={(e) => {
                        // Fallback if image fails to load (e.g. invalid URL)
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover/img:opacity-100 transition-opacity pointer-events-none" />
                  </div>
                )}

                {/* Links */}
                {links.length > 0 && (
                  <div className="flex flex-col gap-3 mb-6 relative z-20">
                    {links.map((url, idx) => {
                      const title = linkTitles[idx] || url
                      return (
                        <a 
                          key={url} 
                          href={url.startsWith('http') ? url : `https://${url}`}
                          target="_blank" 
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/[0.05] hover:bg-white/[0.08] hover:border-white/10 transition-all w-full group/link"
                        >
                          <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20 shrink-0">
                            <LinkIcon className="w-3.5 h-3.5 text-blue-400" />
                          </div>
                          <span className="text-xs font-bold text-gray-300 group-hover/link:text-white transition-colors truncate flex-1">
                            {title}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-gray-600 group-hover/link:text-white transition-all transform group-hover/link:translate-x-1 shrink-0" />
                        </a>
                      )
                    })}
                  </div>
                )}

                <div className="pt-4 mt-auto border-t border-white/[0.05] flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <button className="flex items-center gap-2 text-gray-500 hover:text-red-400 transition-colors group/stat">
                      <Heart className="w-4 h-4 group-hover/stat:fill-red-400/20" /> 
                      <span className="text-[11px] font-black uppercase tracking-widest">{opinion.like_count}</span>
                    </button>
                    <button className="flex items-center gap-2 text-gray-500 hover:text-blue-400 transition-colors group/stat">
                      <MessageCircle className="w-4 h-4 group-hover/stat:fill-blue-400/20" /> 
                      <span className="text-[11px] font-black uppercase tracking-widest">{opinion.comment_count}</span>
                    </button>
                  </div>
                  <span className="text-[10px] font-bold text-gray-600 uppercase tracking-widest">
                    {mounted && formatDistanceToNow(new Date(opinion.created_at), { addSuffix: true })}
                  </span>
                </div>
              </div>
            )
          })}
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
    </div>
  )
}

